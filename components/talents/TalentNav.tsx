import Link from "next/link";

const links = [
  ["/talents/moi", "Profil"],
  ["/talents/moi/vitrine", "Vitrine et visibilité"],
  ["/talents/moi/realisations", "Réalisations"],
  ["/talents/moi/services", "Mes services"],
  ["/talents/moi/candidatures", "Candidatures"],
  ["/talents/moi/projets", "Missions"],
  ["/talents/moi/reglages", "Paramètres"],
  ["/talents/aide", "Aide"],
] as const;

function active(path: string, href: string) {
  if (href === "/talents/moi") return path === href;
  if (href === "/talents/moi/realisations") return path === href || path.startsWith("/talents/moi/portfolio");
  return path === href || path.startsWith(`${href}/`);
}

export function TalentNav({ path }: { path: string }) {
  return (
    <nav className="market-subnav" aria-label="Mon espace">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={active(path, href) ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
