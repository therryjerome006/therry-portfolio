"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { minPasswordLength, passwordHint } from "@/lib/auth/password";

// With isNew, shows the rules of a new password. An existing password is never checked
// against them: accounts created under older rules must still sign in.
export function PasswordField({ label, isNew = false }: { label: string; isNew?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2 text-sm">
      <label htmlFor="password" className="font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={isNew ? minPasswordLength : undefined}
          autoComplete={isNew ? "new-password" : "current-password"}
          aria-describedby={isNew ? "password-hint" : undefined}
          className="field w-full pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted"
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {isNew ? (
        <p id="password-hint" className="text-xs leading-5 text-muted">
          {passwordHint}
        </p>
      ) : null}
    </div>
  );
}
