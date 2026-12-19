export function SensitiveField() {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name="sensitive" className="mt-1" />
      <span>
        Contenu sensible
        <span className="mt-1 block text-xs leading-5 text-muted">
          Cochez si le texte aborde la sexualité, la violence ou un sujet difficile. Il sera réservé aux 18 ans et plus, derrière un
          avertissement. Un texte de ce type écrit par un membre de moins de 18 ans est relu par l&apos;équipe avant publication.
        </span>
      </span>
    </label>
  );
}
