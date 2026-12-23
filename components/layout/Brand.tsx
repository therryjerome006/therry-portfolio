import Link from "next/link";

// The TY Space mark: a cobalt tile with the initials, then the name.
export function Brand({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  return (
    <Link href="/" className="brand" onClick={onNavigate} aria-label="TY Space, accueil">
      <span className="brand-tile" aria-hidden="true">
        TY
      </span>
      {compact ? null : <span className="brand-name">TY Space</span>}
    </Link>
  );
}
