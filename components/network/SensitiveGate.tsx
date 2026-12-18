"use client";

import { useState, type ReactNode } from "react";

// Sensitive posts only reach adults (RLS keeps them from minors and visitors). The gate
// still lets an adult choose before reading.
export function SensitiveGate({ children, label = "Contenu sensible" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return (
    <div className="sensitive-gate">
      <p className="text-sm font-bold text-ink">{label}</p>
      <p className="mt-1 text-xs leading-5 text-muted">
        Ce contenu aborde un sujet réservé aux 18 ans et plus, comme la sexualité ou la violence.
      </p>
      <button type="button" className="btn btn-line mt-3" onClick={() => setOpen(true)}>
        Afficher le contenu
      </button>
    </div>
  );
}
