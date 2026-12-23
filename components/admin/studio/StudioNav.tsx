"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin/studio", label: "Vue d'ensemble" },
  { href: "/admin/studio/profils", label: "Profils" },
  { href: "/admin/studio/nouveau", label: "Nouvelle publication" },
  { href: "/admin/studio/generer", label: "Génération IA" },
  { href: "/admin/studio/brouillons", label: "Brouillons" },
  { href: "/admin/studio/programmes", label: "Programmées" },
  { href: "/admin/studio/calendrier", label: "Calendrier" },
  { href: "/admin/studio/bibliotheque", label: "Bibliothèque" },
  { href: "/admin/studio/historique", label: "Historique" },
];

export function StudioNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1.5 overflow-x-auto pb-2" aria-label="Studio de contenu" style={{ scrollbarWidth: "none" }}>
      {links.map((link) => {
        const active = link.href === "/admin/studio" ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link key={link.href} href={link.href} className="section-tab" aria-current={active ? "page" : undefined}>
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
