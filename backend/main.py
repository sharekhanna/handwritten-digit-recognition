from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError
import tensorflow as tf
import numpy as np
import io
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "handwritten_digit_model.keras"

app = FastAPI(title="Handwritten Digit Recognition API")

# Exact frontend origins allowed to call this API (no trailing slash).
# Override on Railway with ALLOWED_ORIGINS="https://a.com,https://b.com".
DEFAULT_ORIGINS = [
    "http://localhost:3000",
    "https://robust-enjoyment-production-8df0cc5b.up.railway.app",
]
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", ",".join(DEFAULT_ORIGINS)).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

if not MODEL_PATH.exists():
    raise RuntimeError(f"Model file not found: {MODEL_PATH}")

model = tf.keras.models.load_model(MODEL_PATH)


@app.get("/")
def home():
    return {"message": "Handwritten Digit Recognition API is running"}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload an image file.")

    image_data = await file.read()
    if not image_data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(image_data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be 5 MB or smaller.")

    try:
        image = Image.open(io.BytesIO(image_data)).convert("L")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid image.")

    # Basic starter preprocessing. This is not a full handwriting-cropping pipeline.
    image = ImageOps.exif_transpose(image)
    image = image.resize((28, 28))

    # MNIST commonly uses bright digits on a dark background.
    # Invert typical dark-ink-on-white-paper photographs.
    if np.asarray(image).mean() > 127:
        image = ImageOps.invert(image)

    image_array = np.asarray(image).astype("float32") / 255.0
    model_input = np.expand_dims(image_array, axis=0)

    scores = model.predict(model_input, verbose=0)[0]
    predicted_digit = int(np.argmax(scores))
    confidence = float(np.max(scores))

    return {
        "predicted_digit": predicted_digit,
        "confidence": round(confidence * 100, 2)
    }
