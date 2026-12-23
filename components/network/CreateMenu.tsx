"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ImageIcon, Newspaper, PenLine, Plus, Video, X } from "lucide-react";

const items = [
  { href: "/publier?type=text", label: "Twit", hint: "Un texte court", icon: PenLine },
  { href: "/publier?type=photo", label: "Photo", hint: "Jusqu'à 10 Mo", icon: ImageIcon },
  { href: "/publier?type=video", label: "Vidéo", hint: "Jusqu'à 5 minutes", icon: Video },
  { href: "/articles/ecrire", label: "Article", hint: "Mise en page, images", icon: Newspaper },
];

// bar: round button in the phone's bottom bar. rail: wide button in the computer's rail.
export function CreateMenu({ variant = "bar" }: { variant?: "bar" | "rail" }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // A short window leaves no room under the rail's button: lift the menu until it fits on screen.
  useLayoutEffect(() => {
    const box = menu.current;
    if (!open || !box || variant !== "rail") return;
    box.style.marginTop = "";
    const overflow = box.getBoundingClientRect().bottom - (window.innerHeight - 12);
    if (overflow > 0) box.style.marginTop = `-${overflow}px`;
  }, [open, variant]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={variant === "rail" ? "create-button is-rail" : "create-button"}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={open ? "Fermer la création" : "Créer"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={22} /> : <Plus size={22} strokeWidth={2.4} />}
        {variant === "rail" ? <span className="rail-label">Créer</span> : null}
      </button>
      {open ? (
        <div ref={menu} className={`create-menu ${variant === "rail" ? "is-rail" : "is-bar"}`} role="menu" aria-label="Créer">
          {items.map((item) => (
            <Link key={item.href} href={item.href} role="menuitem" className="create-item" onClick={() => setOpen(false)}>
              <span className="create-icon">
                <item.icon size={18} />
              </span>
              <span>
                <span className="block font-semibold">{item.label}</span>
                <span className="block text-xs text-muted">{item.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
