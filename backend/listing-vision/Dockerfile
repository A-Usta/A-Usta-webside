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
RUN useradd --create-home --uid 10001 appuser && chmod -R a-w /models/clip
USER appuser
EXPOSE 10000
CMD ["python", "app.py"]
