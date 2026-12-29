"""Build-time weights only: no listing data, no image access."""
import os
import re
from huggingface_hub import snapshot_download

revision = os.environ.get("LISTING_VISION_MODEL_REVISION", "")
if not re.fullmatch(r"[0-9a-f]{40}", revision):
    raise SystemExit("Specify a reviewed immutable model revision")
snapshot_download(
    repo_id="openai/clip-vit-base-patch32",
    revision=revision,
    local_dir="/models/clip",
    allow_patterns=["*.json", "model.safetensors", "vocab.json", "merges.txt"],
)
if not os.path.isfile("/models/clip/model.safetensors"):
    raise SystemExit("Required safetensors weights absent")
