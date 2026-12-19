"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { Turnstile, turnstileSiteKey } from "@/components/social/Turnstile";
import { PasswordField } from "@/components/social/PasswordField";
import { leakedMessage, passwordLeaked, passwordProblem } from "@/lib/auth/password";
import { ageBands, isAgeBand } from "@/lib/network/constants";
import { browserClient } from "@/lib/supabase/browser";
import { safeNext } from "@/lib/social/content";

function authMessage(error: AuthError, fallback: string) {
  const code = error.code ?? "";
  if (code === "captcha_failed") return "La vérification anti-robot a échoué. Réessayez.";
  if (code === "email_not_confirmed") return "Confirmez d'abord votre adresse avec le lien reçu par e-mail.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Trop de demandes. Réessayez dans quelques minutes.";
  if (code === "weak_password") return "Ce mot de passe est trop faible. Choisissez-en un plus long ou moins courant.";
  return fallback;
}

export function AuthForm({ mode, next }: { mode: "login" | "signup" | "forgot"; next: string }) {
  const router = useRouter();
  const destination = safeNext(next);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [pending, setPending] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaRound, setCaptchaRound] = useState(0);
  const onCaptcha = useCallback((token: string) => setCaptchaToken(token), []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = browserClient();
    if (!supabase) {
      setError("La connexion n'est pas disponible.");
      return;
    }
    if (turnstileSiteKey && !captchaToken) {
      setError("Patientez pendant la vérification anti-robot, puis réessayez.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const token = captchaToken || undefined;
    setPending(true);
    setError("");
    setInfo("");
    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/compte/mot-de-passe")}`,
          captchaToken: token,
        });
        if (resetError) setError(authMessage(resetError, "L'e-mail de réinitialisation n'a pas pu être envoyé."));
        else setInfo("Si ce compte existe, un e-mail de réinitialisation a été envoyé.");
        return;
      }

      if (mode === "signup") {
        const displayName = String(form.get("displayName") ?? "").trim().slice(0, 40);
        const ageBand = String(form.get("ageBand") ?? "");
        if (!displayName) return setError("Indiquez un nom.");
        if (!isAgeBand(ageBand)) return setError("Choisissez une tranche d'âge.");
        const problem = passwordProblem(password, [displayName, email]);
        if (problem) return setError(problem);
        if (await passwordLeaked(password)) return setError(leakedMessage);
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${destination}`,
            data: { display_name: displayName, age_band: ageBand },
            captchaToken: token,
          },
        });
        if (signUpError) return setError(authMessage(signUpError, "Le compte n'a pas pu être créé."));
        if (!data.session) {
          // Same message whether or not the address already has an account, so the form does not reveal who is registered.
          setInfo("Vérifiez votre boîte e-mail : un lien de confirmation vient d'être envoyé si cette adresse n'a pas déjà de compte. Le compte s'ouvre après la confirmation.");
          return;
        }
        router.push(destination);
        router.refresh();
        return;
      }

      const { error: signError } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: token } });
      if (signError) return setError(authMessage(signError, "E-mail ou mot de passe incorrect."));
      router.push(destination);
      router.refresh();
    } finally {
      setPending(false);
      setCaptchaRound((round) => round + 1);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 border-[3px] border-[#12263f] bg-white p-6">
      {mode === "signup" ? (
        <label className="grid gap-2 text-sm font-semibold">
          Nom affiché
          <input name="displayName" required maxLength={40} className="field" autoComplete="nickname" />
        </label>
      ) : null}
      {mode === "signup" ? (
        <label className="grid gap-2 text-sm font-semibold">
          Tranche d&apos;âge
          <select name="ageBand" required className="field" defaultValue="">
            <option value="" disabled>
              Choisissez votre tranche d&apos;âge
            </option>
            {ageBands.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="grid gap-2 text-sm font-semibold">
        E-mail
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      {mode === "forgot" ? null : <PasswordField label="Mot de passe" isNew={mode === "signup"} />}
      {error ? <p role="alert" className="border border-danger/30 bg-[#fff1f4] px-3 py-2 text-sm text-danger">{error}</p> : null}
      {info ? <p role="status" className="border border-line bg-[#f7fbff] px-3 py-2 text-sm text-ink">{info}</p> : null}
      <Turnstile onToken={onCaptcha} resetKey={captchaRound} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Patientez…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer le compte" : "Envoyer le lien"}
      </button>
    </form>
  );
}
