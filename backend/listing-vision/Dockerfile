FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
# Resolve the CPU wheel from the same exact manifest pin used by pip below.
RUN test "$(grep -c '^torch==' requirements.txt)" -eq 1 \
    && torch_spec="$(grep '^torch==' requirements.txt)" \
    && pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "$torch_spec" \
    && pip install --no-cache-dir -r requirements.txt \
    && pip check
# Fetch the pinned official weights during build only; runtime loads safetensors.
COPY prepare_model.py .
RUN python prepare_model.py
ENV OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 LISTING_VISION_MODEL_DIR=/models/clip PYTHONDONTWRITEBYTECODE=1
COPY app.py .
# Safetensors may be created with owner-only permissions; the unprivileged
# service must be able to read the root-owned model without ever modifying it.
RUN useradd --create-home --uid 10001 appuser \
    && chown -R root:root /models/clip \
    && find /models/clip -type d -exec chmod 0555 {} + \
    && find /models/clip -type f -exec chmod 0444 {} +
USER appuser
# Fail the image build if the actual runtime user cannot safely open the weights.
RUN test "$(id -u)" = 10001 \
    && test ! -w /models/clip \
    && test ! -w /models/clip/model.safetensors \
    && python -c 'from pathlib import Path; f = Path("/models/clip/model.safetensors").open("rb"); assert len(f.read(8)) == 8; f.close()'
EXPOSE 10000
CMD ["python", "app.py"]
