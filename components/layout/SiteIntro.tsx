"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";

const OPEN_MS = 2600;
const STORAGE_KEY = "ty-opened";

const description = "TY Space est un réseau social pour publier des twits, des photos, des vidéos courtes et des articles.";

export function SiteIntro() {
  const [visible, setVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);

  function hideAfter(duration: number) {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* Le navigateur peut refuser le stockage. L'écran se ferme quand même. */
      }
    }, duration);
  }

  useEffect(() => {
    let opened = false;
    try {
      opened = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      opened = false;
    }
    // Only the first visit of a session shows the splash; moving between pages never does.
    hideAfter(opened ? 0 : OPEN_MS);

    return () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function leave() {
      setVisible(false);
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* Le stockage n'est pas indispensable pour fermer l'écran. */
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") leave();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="intro" role="status" aria-live="polite" aria-label="TY Space">
      <div className="grid justify-items-center px-6 text-center">
        <span className="brand-tile is-large" aria-hidden="true">TY</span>
        <p className="mt-5 text-3xl font-bold tracking-tight">TY Space</p>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted">{description}</p>
        <p className="mt-6 text-sm font-semibold">Développé par {profile.name}</p>
      </div>
      <div className="intro-bar" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
