"""Build-time model preparation: no listing data, no image access."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from huggingface_hub import snapshot_download
from transformers import CLIPModel, CLIPProcessor

# Immutable, official upstream revision. It publishes PyTorch weights only;
# convert with restricted tensor-only loading in an isolated build, never at runtime.
REVISION = "3d74acf9a28c67741b2f4f2ea7635f0aaf6f0268"
os.environ["TORCH_FORCE_WEIGHTS_ONLY_LOAD"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
with TemporaryDirectory() as source:
    snapshot_download(
        repo_id="openai/clip-vit-base-patch32",
        revision=REVISION,
        local_dir=source,
        allow_patterns=["*.json", "pytorch_model.bin", "vocab.json", "merges.txt"],
    )
    model = CLIPModel.from_pretrained(source, local_files_only=True, use_safetensors=False, weights_only=True)
    processor = CLIPProcessor.from_pretrained(source, local_files_only=True)
    model.save_pretrained("/models/clip", safe_serialization=True)
    processor.save_pretrained("/models/clip")
if not Path("/models/clip/model.safetensors").is_file() or list(Path("/models/clip").glob("*.bin")):
    raise SystemExit("Expected only safetensors model weights")
