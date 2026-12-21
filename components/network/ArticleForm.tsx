"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArticleWriter } from "@/components/admin/editor/ArticleWriter";
import { articleCategories, maxArticleLength, type AgeBand } from "@/lib/network/constants";
import { createArticle } from "@/lib/actions/network";
import { AudienceFields } from "@/components/network/AudienceFields";
import { CoverField } from "@/components/network/CoverField";
import { SensitiveField } from "@/components/network/SensitiveField";
import { sendFormFile, uploadFile, UploadError } from "@/lib/client/upload";

const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? ""}/storage/v1/object/public/article-images/`;

export function ArticleForm({ choices, defaults }: { choices: AgeBand[]; defaults: AgeBand[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const [step, setStep] = useState("");
  const [pending, start] = useTransition();

  return (
    <form
      className="grid grid-cols-1 gap-4 border border-line bg-white p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (!body) return setError("Écrivez le texte de l'article.");
        if (body.length > maxArticleLength) return setError("L'article est trop long. Raccourcissez-le avant de le publier.");
        const form = new FormData(event.currentTarget);
        form.set("body", body);
        setError("");
        start(async () => {
          try {
            await sendFormFile(form, "cover", "cover", setStep);
            setStep("Publication…");
            const result = await createArticle(form);
            if (result.auth) router.push("/connexion?next=/articles/ecrire");
            else if (result.error) setError(result.error);
            else if (result.id) router.push(result.pending ? `/articles/${result.id}?relecture=1` : `/articles/${result.id}`);
          } catch (failure) {
            if (failure instanceof UploadError && failure.auth) router.push("/connexion?next=/articles/ecrire");
            else setError(failure instanceof Error && failure.message ? failure.message : "La publication a échoué. Réessayez.");
          } finally {
            setStep("");
          }
        });
      }}
    >
      <CoverField disabled={pending} />
      <label className="grid gap-2 text-sm font-semibold">
        Titre
        <input name="title" required minLength={3} maxLength={120} className="field" />
      </label>
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <span className="text-sm font-semibold">Texte</span>
        <ArticleWriter
          initial=""
          onChange={setBody}
          literal
          placeholder="Écrivez votre article ici. Le bouton Image ajoute une photo dans le texte."
          onImage={async (file, progress) => (await uploadFile(file, "cover", progress)).url}
          allowImage={(src) => src.startsWith(storagePrefix)}
        />
        <p className={`text-xs ${body.length > maxArticleLength ? "text-danger" : "text-muted"}`}>
          {body.length.toLocaleString("fr-FR")} / {maxArticleLength.toLocaleString("fr-FR")} caractères, mise en forme comprise
        </p>
      </div>
      <label className="grid gap-2 text-sm font-semibold">
        Catégorie
        <select name="category" className="field" defaultValue={articleCategories[0]}>
          {articleCategories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Tags, séparés par des virgules
        <input name="tags" maxLength={80} className="field" />
      </label>
      <AudienceFields choices={choices} defaults={defaults} />
      <SensitiveField />
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <button type="submit" className="btn btn-primary w-fit" disabled={pending}>
        {pending ? step || "Publication…" : "Publier l'article"}
      </button>
    </form>
  );
}
