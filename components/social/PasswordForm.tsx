"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/components/social/PasswordField";
import { leakedMessage, passwordLeaked, passwordProblem } from "@/lib/auth/password";
import { browserClient } from "@/lib/supabase/browser";

export function PasswordForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = browserClient();
    if (!supabase) {
      setError("La connexion n'est pas disponible.");
      return;
    }
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setPending(true);
    setError("");
    try {
      const { data } = await supabase.auth.getUser();
      const problem = passwordProblem(password, [data.user?.email ?? "", String(data.user?.user_metadata?.display_name ?? "")]);
      if (problem) return setError(problem);
      if (await passwordLeaked(password)) return setError(leakedMessage);
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        if (updateError.code === "same_password") setError("Choisissez un mot de passe différent de l'ancien.");
        else if (updateError.code === "weak_password") setError("Ce mot de passe est trop faible. Choisissez-en un plus long.");
        else setError("Le mot de passe n'a pas pu être changé. Déconnectez-vous, puis utilisez « Mot de passe oublié ».");
        return;
      }
      // Anyone who had the old password is signed out on their devices.
      await supabase.auth.signOut({ scope: "others" });
      router.push("/profil");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 border-[3px] border-[#12263f] bg-white p-6">
      <PasswordField label="Nouveau mot de passe" isNew />
      <p className="text-xs leading-5 text-muted">Vos autres appareils seront déconnectés.</p>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
