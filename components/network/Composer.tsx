"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPost } from "@/lib/actions/network";
import { AudienceFields } from "@/components/network/AudienceFields";
import { SensitiveField } from "@/components/network/SensitiveField";
import { sendFormFile, UploadError } from "@/lib/client/upload";
import type { AgeBand } from "@/lib/network/constants";

const kinds = [
  { id: "text", label: "Twit" },
  { id: "photo", label: "Photo" },
  { id: "video", label: "Vidéo" },
] as const;

export function Composer({
  initialKind,
  communities,
  memberships,
  choices,
  defaults,
}: {
  initialKind: "text" | "photo" | "video";
  communities: { id: string; name: string }[];
  memberships: { communityId: string; schoolId: string; schoolName: string }[];
  choices: AgeBand[];
  defaults: AgeBand[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState(initialKind);
  const [communityId, setCommunityId] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState("");
  const [pending, start] = useTransition();
  const membership = memberships.find((item) => item.communityId === communityId);

  return (
    <form
      className="grid gap-4 border border-line bg-white p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set("kind", kind);
        setError("");
        start(async () => {
          const login = `/connexion?next=${encodeURIComponent(`/publier?type=${kind}`)}`;
          try {
            if (kind !== "text") await sendFormFile(form, "file", kind, setStep);
            setStep("Publication…");
            const result = await createPost(form);
            if (result.auth) router.push(login);
            else if (result.error) setError(result.error);
            else if (result.id) router.push(result.pending ? `/p/${result.id}?relecture=1` : `/p/${result.id}`);
          } catch (failure) {
            if (failure instanceof UploadError && failure.auth) router.push(login);
            else setError(failure instanceof Error && failure.message ? failure.message : "La publication a échoué. Réessayez.");
          } finally {
            setStep("");
          }
        });
      }}
    >
      <div className="flex gap-2" role="tablist" aria-label="Type de publication">
        {kinds.map((item) => (
          <button key={item.id} type="button" className={`h-10 px-3 text-sm font-semibold ${kind === item.id ? "bg-accent text-white" : "border border-line text-ink"}`} onClick={() => setKind(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <label className="grid gap-2 text-sm font-semibold">
        {kind === "text" ? "Twit" : "Texte d'accompagnement"}
        <textarea name="body" required={kind === "text"} maxLength={500} rows={4} className="field" placeholder={kind === "text" ? "Quoi de neuf ?" : "Facultatif"} />
      </label>
      {kind !== "text" ? (
        <label className="grid gap-2 text-sm font-semibold">
          {kind === "photo" ? "Photo, 10 Mo maximum" : "Vidéo, 5 minutes maximum"}
          <input name="file" type="file" required accept={kind === "photo" ? "image/jpeg,image/png,image/webp" : "video/mp4,video/quicktime,video/webm,video/*"} className="text-sm" />
        </label>
      ) : null}
      {communities.length > 0 ? (
        <label className="grid gap-2 text-sm font-semibold">
          Communauté
          <select name="community" className="field" value={communityId} onChange={(event) => setCommunityId(event.target.value)}>
            <option value="">Aucune</option>
            {communities.map((community) => (
              <option key={community.id} value={community.id}>
                {community.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {membership ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="schoolBadge" value={membership.schoolId} className="mt-1" />
          <span>
            Publier sous l&apos;insigne de {membership.schoolName}
            <span className="mt-1 block text-xs leading-5 text-muted">Ce n&apos;est pas obligatoire. Vous pouvez publier dans la communauté sans groupe.</span>
          </span>
        </label>
      ) : null}
      <AudienceFields choices={choices} defaults={defaults} />
      <SensitiveField />
      {kind === "video" ? <p className="text-xs leading-5 text-muted">Une vidéo de plus de 50 Mo est compressée dans votre navigateur avant l&apos;envoi. Gardez la page ouverte.</p> : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? step || "Publication…" : "Publier"}
        </button>
        <Link href="/" className="text-sm font-semibold text-muted">
          Annuler
        </Link>
      </div>
    </form>
  );
}
