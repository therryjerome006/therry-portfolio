"use client";

import { useEffect } from "react";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error("admin", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-2xl font-bold text-ink">Cette page d&apos;administration n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Si vous veniez d&apos;enregistrer un contenu, vérifiez dans la bibliothèque qu&apos;il a bien été pris en compte avant de recommencer.
        Si le problème continue, reconnectez le compte administrateur.
      </p>
      {error.digest ? <p className="mt-3 font-mono text-xs text-muted">Référence : {error.digest}</p> : null}
      <button type="button" className="btn btn-primary mt-6" onClick={() => retry()}>
        Réessayer
      </button>
    </main>
  );
}
