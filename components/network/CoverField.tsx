"use client";

import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const types = ["image/jpeg", "image/png", "image/webp"];

// The cover of an article, shown at the size readers will see it. The input stays in the
// form under the name "cover", so the form sends it like any other file.
export function CoverField({ disabled }: { disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(file: File | undefined) {
    // Cancelling the file picker empties the input: the preview must follow it.
    if (!file) return clear();
    if (!types.includes(file.type)) {
      clear();
      setError("Choisissez une image JPEG, PNG ou WebP.");
      return;
    }
    setError("");
    setPreview(URL.createObjectURL(file));
  }

  function clear() {
    if (input.current) input.current.value = "";
    setPreview("");
    setError("");
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      <span className="text-sm font-semibold">Page de couverture</span>
      <input
        ref={input}
        name="cover"
        type="file"
        accept={types.join(",")}
        aria-label="Image de couverture"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => choose(event.target.files?.[0])}
      />
      {preview ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Aperçu de la couverture" className="aspect-[16/9] w-full border border-line object-cover" />
          <div className="absolute right-3 bottom-3 flex flex-wrap gap-2">
            <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-3 text-sm font-semibold text-ink shadow">
              <RefreshCw size={16} aria-hidden="true" />
              Changer
            </button>
            <button type="button" disabled={disabled} onClick={clear} className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-3 text-sm font-semibold text-danger shadow">
              <Trash2 size={16} aria-hidden="true" />
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="grid aspect-[16/9] max-h-72 w-full place-content-center justify-items-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed border-line bg-surface px-4 text-center hover:border-accent"
        >
          <ImagePlus size={28} className="text-accent" aria-hidden="true" />
          <span className="font-semibold">Ajouter une image de couverture</span>
          <span className="text-xs text-muted">JPEG, PNG ou WebP, de préférence en largeur</span>
        </button>
      )}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
