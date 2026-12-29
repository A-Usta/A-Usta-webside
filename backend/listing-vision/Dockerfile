FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu 'torch>=2.6,<3' && pip install --no-cache-dir -r requirements.txt
# Fetch model weights during build only. Require an explicitly reviewed immutable revision.
ARG LISTING_VISION_MODEL_REVISION
COPY prepare_model.py .
RUN python prepare_model.py
ENV HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 LISTING_VISION_MODEL_DIR=/models/clip PYTHONDONTWRITEBYTECODE=1
COPY app.py .
RUN useradd --create-home --uid 10001 appuser && chmod -R a-w /models/clip
USER appuser
EXPOSE 10000
CMD ["python", "app.py"]
