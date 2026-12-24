"use client";

import { useState, useTransition, type ReactNode } from "react";

/** A one-button form for small actions (move, set as cover, remove). The error, if any, shows under it. */
export function MiniAction({
  action,
  fields,
  label,
  children,
  confirm,
  className = "mini-action",
  disabled = false,
}: {
  action: (formData: FormData) => Promise<{ error?: string; auth?: boolean } | void>;
  fields: Record<string, string>;
  label: string;
  children: ReactNode;
  confirm?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="mini-action-wrap">
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        disabled={pending || disabled}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          const data = new FormData();
          for (const [key, value] of Object.entries(fields)) data.set(key, value);
          setError("");
          start(async () => {
            const result = await action(data);
            if (result?.auth) setError("Connectez-vous pour continuer.");
            else if (result?.error) setError(result.error);
          });
        }}
      >
        {children}
      </button>
      {error ? <span className="mini-action-error" role="alert">{error}</span> : null}
    </span>
  );
}
