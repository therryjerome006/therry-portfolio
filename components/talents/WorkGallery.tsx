"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";

type Image = { id: string; alt: string };

function src(id: string) {
  return `/api/talents/fichier?id=${id}&type=portfolio`;
}

/** The images of one work: a large first image, the others as thumbnails; any of them opens full screen. */
export function WorkGallery({ images, title }: { images: Image[]; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  const show = useCallback((next: number) => {
    setIndex((next + images.length) % images.length);
  }, [images.length]);

  function open(at: number) {
    setIndex(at);
    dialog.current?.showModal();
  }

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    function keys(event: KeyboardEvent) {
      if (event.key === "ArrowRight") show(index + 1);
      if (event.key === "ArrowLeft") show(index - 1);
    }
    node.addEventListener("keydown", keys);
    return () => node.removeEventListener("keydown", keys);
  }, [index, show]);

  if (images.length === 0) return null;
  const current = images[index] ?? images[0];
  const label = (image: Image, at: number) => image.alt || `${title}, image ${at + 1}`;

  return (
    <div className="wg">
      <button type="button" className="wg-main" onClick={() => open(0)} aria-label={`Agrandir : ${label(images[0], 0)}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src(images[0].id)} alt={label(images[0], 0)} />
        <span className="wg-expand" aria-hidden="true"><Expand size={16} /></span>
      </button>
      {images.length > 1 ? (
        <ul className="wg-thumbs">
          {images.slice(1).map((image, at) => (
            <li key={image.id}>
              <button type="button" onClick={() => open(at + 1)} aria-label={`Agrandir : ${label(image, at + 1)}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(image.id)} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <dialog
        ref={dialog}
        className="wg-box"
        aria-label={`Images de ${title}`}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="wg-stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(current.id)} alt={label(current, index)} />
        </div>
        <p className="wg-count">{index + 1} / {images.length}</p>
        <button type="button" className="wg-close" onClick={() => dialog.current?.close()} aria-label="Fermer"><X size={22} /></button>
        {images.length > 1 ? (
          <>
            <button type="button" className="wg-nav is-prev" onClick={() => show(index - 1)} aria-label="Image précédente"><ChevronLeft size={26} /></button>
            <button type="button" className="wg-nav is-next" onClick={() => show(index + 1)} aria-label="Image suivante"><ChevronRight size={26} /></button>
          </>
        ) : null}
      </dialog>
    </div>
  );
}
