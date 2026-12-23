"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const noop = () => () => {};

// A panel that rises from the bottom of a phone, or opens in the middle of a computer
// screen. It closes on Escape, a tap outside, or a swipe down on its handle.
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; delta: number } | null>(null);
  // The latest onClose, so a parent's new function on each render does not reopen the effect.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  // The portal needs document.body, which exists only once the page runs in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    // The panel itself takes focus: a screen reader announces its name, and no button lights up.
    panel.current?.focus({ preventScroll: true });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab" || !panel.current) return;
      // Keep the keyboard inside the panel while it is open.
      const items = [...panel.current.querySelectorAll<HTMLElement>("a, button, select, textarea, input")].filter((item) => !item.hasAttribute("disabled"));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="sheet-layer">
      <div className="sheet-backdrop" aria-hidden="true" onClick={onClose} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div
          className="sheet-handle"
          aria-hidden="true"
          onPointerDown={(event) => {
            drag.current = { start: event.clientY, delta: 0 };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current || !panel.current) return;
            drag.current.delta = Math.max(0, event.clientY - drag.current.start);
            panel.current.style.transform = `translateY(${drag.current.delta}px)`;
          }}
          onPointerUp={() => {
            const moved = drag.current?.delta ?? 0;
            drag.current = null;
            if (panel.current) panel.current.style.transform = "";
            if (moved > 80) onClose();
          }}
          onPointerCancel={() => {
            drag.current = null;
            if (panel.current) panel.current.style.transform = "";
          }}
        >
          <span />
        </div>
        <p className="sheet-title">{label}</p>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
