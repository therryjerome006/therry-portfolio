"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Sheet } from "@/components/layout/Sheet";
import { AccountLink } from "@/components/social/AccountLink";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { appNav, developerNav } from "@/data/navigation";

// The places a phone's bars have no room for.
const phoneOnly = ["/communautes", "/talents", "/recherche", "/notifications"];

// "Plus": the places that do not fit in the bars, the theme and the developer's pages.
// top: the phone's top bar, opening a sheet. rail: the computer's rail, opening a menu beside it.
export function MoreMenu({ placement }: { placement: "top" | "rail" }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The phone's sheet handles its own closing.
    if (!open || placement === "top") return;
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
  }, [open, placement]);

  const close = () => window.setTimeout(() => setOpen(false), 0);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={placement === "rail" ? "rail-link w-full" : "icon-button"}
        aria-expanded={open}
        aria-controls="more-menu"
        aria-label={open ? "Fermer le menu" : "Plus"}
        onClick={() => setOpen((value) => !value)}
      >
        {open && placement === "rail" ? <X size={22} /> : <Menu size={22} />}
        {placement === "rail" ? <span className="rail-label">Plus</span> : null}
      </button>
      {placement === "top" ? (
        <Sheet open={open} onClose={() => setOpen(false)} label="Plus">
          <div id="more-menu" className="more-sheet">
            <ul className="more-tiles">
              {appNav
                .filter((item) => phoneOnly.includes(item.href))
                .map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="more-tile" onClick={close}>
                      <span className="create-icon">
                        <item.icon size={20} />
                      </span>
                      {item.label}
                    </Link>
                  </li>
                ))}
            </ul>
            <div className="more-group">
              <div className="more-row">
                <span>Apparence</span>
                <ThemeToggle />
              </div>
              <div className="more-row">
                <span>Compte</span>
                <AccountLink className="font-semibold text-accent" />
              </div>
            </div>
            <p className="more-heading">Le développeur</p>
            <ul className="more-chips">
              {developerNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="chip" onClick={close}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Sheet>
      ) : open ? (
        <div id="more-menu" className="more-menu is-rail">
          <div className="more-row">
            <span>Apparence</span>
            <ThemeToggle />
          </div>
          <div className="more-row">
            <span>Compte</span>
            <AccountLink className="font-semibold text-accent" />
          </div>
          <p className="more-heading">Le développeur</p>
          <ul className="grid gap-0.5">
            {developerNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="more-link is-quiet" onClick={close}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
