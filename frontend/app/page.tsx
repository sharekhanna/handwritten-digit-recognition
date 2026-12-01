"use client";

import { useEffect, useState } from "react";

type Prediction = {
  predicted_digit: number;
  confidence: number;
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      setError("Please choose an image file.");
      setFile(null);
      setPreview("");
      setResult(null);
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      setError("Please choose an image smaller than 5 MB.");
      setFile(null);
      setPreview("");
      setResult(null);
      return;
    }

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setResult(null);
    setError("");
  }

  async function recognizeDigit() {
if (!file) {
      setError("Choose an image before starting recognition.");
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) {
      setError("The API address is not configured.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${apiUrl}/predict`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Recognition request failed.");
      }

      const data: Prediction = await response.json();
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to recognize the digit: ${err.message}`
          : "Unable to recognize the digit. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <section className="mx-auto max-w-xl rounded-2xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold text-slate-900">
          AI Handwritten Digit Recognition
        </h1>

        <p className="mt-3 text-slate-600">
          Upload an image containing one handwritten digit from 0 to 9.
        </p>

        <p className="mt-2 text-xs text-slate-500">
          API URL: {process.env.NEXT_PUBLIC_API_URL ?? "(not set)"}
        </p>

        <label className="mt-6 block font-medium" htmlFor="digit-image">
          Choose an image
        </label>
        <input
          id="digit-image"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          className="mt-2 block w-full rounded border p-3"
        />
{preview && (
          <div className="mt-5">
            <p className="mb-2 font-medium">Image preview</p>
            <img
              src={preview}
              alt="Uploaded handwritten digit"
              className="h-48 w-48 rounded border bg-white object-contain"
            />
          </div>
        )}

        <button
          type="button"
          onClick={recognizeDigit}
          disabled={!file || loading}
          className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-3
                     font-semibold text-white disabled:cursor-not-allowed
                     disabled:opacity-50"
        >
          {loading ? "Recognizing..." : "Recognize Digit"}
        </button>

        {error && (
          <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}

        {result && (
          <section aria-live="polite" className="mt-6 rounded-xl bg-green-50 p-5">
            <h2 className="text-xl font-bold text-green-900">
              Recognition result
            </h2>
            <p className="mt-3 text-6xl font-bold text-green-900">
              {result.predicted_digit}
            </p>
            <p className="mt-3 text-green-900">
              Model confidence: {result.confidence.toFixed(2)}%
            </p>
            <p className="mt-2 text-sm text-green-800">
              Confidence is the model's score for its selected class; it is
              not a guarantee that the prediction is correct.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}
