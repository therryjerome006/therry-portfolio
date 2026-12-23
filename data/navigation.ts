import { Bell, Clapperboard, Compass, Home, Newspaper, Search, Sparkles, UsersRound, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

// Side rail (computer). Order: what people do most first.
export const appNav: NavItem[] = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/regarder", label: "Regarder", icon: Clapperboard },
  { href: "/decouvrir", label: "Découvrir", icon: Compass },
  { href: "/articles", label: "Articles", icon: Newspaper },
  { href: "/communautes", label: "Communautés", icon: UsersRound },
  { href: "/talents", label: "Talents", icon: Sparkles },
  { href: "/recherche", label: "Recherche", icon: Search },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

// Bottom bar (phone): Accueil, Regarder, Créer, Articles, Profil. Découvrir is in the top bar.
export const mobileNav = {
  start: [appNav[0], appNav[1]],
  end: [appNav[3]],
};

// Pages of the site's developer, kept apart from the network.
export const developerNav = [
  { href: "/developpeur", label: "À propos" },
  { href: "/developpeur#competences", label: "Compétences" },
  { href: "/developpeur#projets", label: "Projets" },
  { href: "/realisations", label: "Réalisations" },
  { href: "/blog", label: "Ses articles" },
  { href: "/media", label: "Media" },
  { href: "/developpeur#parcours", label: "Parcours" },
  { href: "/developpeur#contact", label: "Contact" },
] as const;

export function isActive(href: string, pathname: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/p/");
  return pathname === href || pathname.startsWith(`${href}/`);
}
