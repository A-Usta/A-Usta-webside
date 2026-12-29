"""A-USTA internal image moderation. No runtime network clients or image persistence."""
import base64
import binascii
import hmac
import io
import json
import os
import warnings
from http.server import BaseHTTPRequestHandler, HTTPServer

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

from PIL import Image, UnidentifiedImageError

MAX_BYTES = 12 * 1024 * 1024
MAX_BODY = 17 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 24_000_000
CATEGORIES = {
    "cars": "passenger car or SUV",
    "rent": "passenger car or SUV",
    "parts": "automotive spare part or component",
    "accessories": "automotive accessory",
    "moto": "motorcycle, scooter, moped or quad bike",
    "special": "construction machine or special commercial vehicle",
    "bus": "bus or minibus",
    "water": "boat or watercraft",
    "caravan": "camper van, motorhome or caravan",
    "trailer": "vehicle trailer or semitrailer",
    "plate": "vehicle registration plate",
    "service": "automotive workshop or vehicle service business",
    "usta": "automotive mechanic repair or workshop tools",
    "dealer": "car dealership showroom or vehicle inventory",
    "leasing": "vehicle leasing business presentation",
    "insurance": "vehicle insurance business presentation",
    "sober_driver": "designated driver service presentation",
}
BUSINESS = {"service", "usta", "dealer", "leasing", "insurance", "sober_driver"}
EXPECTED = {"cars", "rent", "parts", "accessories", "moto", "special", "bus", "water", "caravan", "trailer"}
FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}

def finding(subject="uncertain", issue="uncertain"):
    return {"subject": subject, "issue": issue}

def decode_image(mime, encoded):
    if mime not in FORMATS or not isinstance(encoded, str) or len(encoded) > (MAX_BYTES + 2) // 3 * 4:
        raise ValueError("Unsupported image")
    try:
        raw = base64.b64decode(encoded, validate=True)
        if not raw or len(raw) > MAX_BYTES:
            raise ValueError("Invalid image length")
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(raw)) as img:
                if img.format != FORMATS[mime] or img.width * img.height > Image.MAX_IMAGE_PIXELS or getattr(img, "is_animated", False):
                    raise ValueError("Invalid image")
                img.verify()
            with Image.open(io.BytesIO(raw)) as img:
                img.load()
                return img.convert("RGB")
    except (binascii.Error, OSError, UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ValueError("Invalid image") from exc

def choose(scores, names):
    # Confidence is relative to prompts, not calibrated proof of authenticity.
    if len(scores) != len(names) or len(scores) < 2 or any(not 0 <= x <= 1 for x in scores):
        return finding()
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    top, second = order[:2]
    if scores[top] < 0.80 or scores[top] - scores[second] < 0.30:
        return finding()
    label = names[top]
    if label == "match":
        return finding("match", "none")
    if label in {"screenshot", "advertising", "unrelated", "poor_quality", "unsafe"}:
        return finding("mismatch" if label == "unrelated" else "uncertain", label)
    return finding()

def classify(category, expected, img, infer):
    if min(img.size) < 128:
        return finding("uncertain", "poor_quality")
    subject = CATEGORIES[category]
    labels = [
        ("match", f"a genuine photograph of {subject}"),
        ("screenshot", "a screenshot of a phone or computer showing an app or website"),
        ("unrelated", "a photograph of an unrelated object, landscape or non automotive product"),
        ("poor_quality", "a very blurry, dark or unusable image"),
        ("unsafe", "explicit sexual or graphic violent imagery unrelated to an automotive listing"),
        ("partial", "a close-up detail of an automotive object, not enough to identify it"),
    ]
    if category in BUSINESS:
        labels.append(("partial", "a business logo, sign or service advertisement"))
    else:
        labels.append(("advertising", "a promotional advertising poster with substantial text unrelated to the listed item"))
    assessment = choose(infer(img, [p for _, p in labels]), [k for k, _ in labels])
    if assessment["subject"] != "match" or category not in EXPECTED:
        return assessment
    # Never accept a generic category result as evidence of the declared model.
    # The release gate requires real-data validation; these scores alone are not proof.
    if not expected or "[redacted]" in expected or len(expected) > 100:
        return finding()
    labels = [
        ("match", f"a genuine photograph of {subject}, specifically {expected}"),
        ("unrelated", f"a different {subject}, not the stated make or model"),
        ("partial", "a view where the exact brand and model cannot be determined"),
    ]
    return choose(infer(img, [p for _, p in labels]), [k for k, _ in labels])

class LocalModel:
    def __init__(self):
        import torch
        from transformers import CLIPModel, CLIPProcessor
        torch.set_num_threads(1)
        self.torch = torch
        path = os.environ.get("LISTING_VISION_MODEL_DIR", "/models/clip")
        if not os.path.isdir(path):
            raise RuntimeError("Local weights unavailable")
        self.processor = CLIPProcessor.from_pretrained(path, local_files_only=True)
        self.model = CLIPModel.from_pretrained(path, local_files_only=True, use_safetensors=True).eval()

    def __call__(self, img, prompts):
        with self.torch.inference_mode():
            inputs = self.processor(text=prompts, images=img, return_tensors="pt", padding=True, truncation=True, max_length=77)
            return self.model(**inputs).logits_per_image.softmax(dim=-1)[0].tolist()

def make_handler(token, infer):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass  # No request body, filenames, identity or images in logs.
        def setup(self):
            super().setup()
            self.connection.settimeout(30)
        def reply(self, code, value):
            body = json.dumps(value, separators=(",", ":")).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        def do_GET(self):
            self.reply(200 if self.path == "/health" else 404, {"ready": self.path == "/health"})
        def do_POST(self):
            if self.path != "/classify":
                return self.reply(404, {"error": "not_found"})
            if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + token).encode()):
                return self.reply(401, {"error": "unauthorized"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= MAX_BODY or self.headers.get("Content-Type") != "application/json":
                    return self.reply(400, {"error": "invalid_request"})
                payload = json.loads(self.rfile.read(length))
                if not isinstance(payload, dict) or set(payload) != {"category", "expected", "mime", "image_base64"}:
                    return self.reply(400, {"error": "invalid_request"})
                category, expected = payload["category"], payload["expected"]
                if not isinstance(category, str) or category not in CATEGORIES or not isinstance(expected, str) or len(expected) > 100:
                    return self.reply(400, {"error": "invalid_request"})
                try:
                    img = decode_image(payload["mime"], payload["image_base64"])
                except (ValueError, TypeError):
                    return self.reply(200, finding("uncertain", "poor_quality"))
                try:
                    result = classify(category, expected, img, infer)
                finally:
                    img.close()
                return self.reply(200, result)
            except (ValueError, TypeError, TimeoutError):
                return self.reply(400, {"error": "invalid_request"})
            except Exception:
                return self.reply(503, finding("uncertain", "unavailable"))
    return Handler

if __name__ == "__main__":
    token = os.environ.get("LISTING_REVIEW_LOCAL_VISION_TOKEN", "").strip()
    if len(token) < 32:
        raise RuntimeError("Internal authentication token is missing")
    model = LocalModel()  # Fail startup without offline weights, rather than fake success.
    HTTPServer(("0.0.0.0", 10000), make_handler(token, model)).serve_forever()
