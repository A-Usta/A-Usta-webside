FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu 'torch==2.10.0' && pip install --no-cache-dir -r requirements.txt
# Fetch the pinned official weights during build only; runtime loads safetensors.
COPY prepare_model.py .
RUN python prepare_model.py
ENV OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 LISTING_VISION_MODEL_DIR=/models/clip PYTHONDONTWRITEBYTECODE=1
COPY app.py .
RUN useradd --create-home --uid 10001 appuser && chmod -R a-w /models/clip
USER appuser
EXPOSE 10000
CMD ["python", "app.py"]
