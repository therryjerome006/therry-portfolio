"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";
import { CreateMenu } from "@/components/network/CreateMenu";
import { isActive, mobileNav, type NavItem } from "@/data/navigation";

// Phone: Accueil, Regarder, Créer, Articles, Profil.
export function BottomNav({ night = false }: { night?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={`bottom-nav lg:hidden${night ? " is-night" : ""}`} aria-label="Application">
      <ul>
        {mobileNav.start.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href, pathname)} />
        ))}
        <li className="grid place-items-center">
          <CreateMenu variant="bar" />
        </li>
        {mobileNav.end.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href, pathname)} />
        ))}
        <NavLink item={{ href: "/profil", label: "Profil", icon: UserRound }} active={isActive("/profil", pathname)} />
      </ul>
    </nav>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link href={item.href} className="bottom-link" aria-current={active ? "page" : undefined}>
        <Icon size={23} strokeWidth={active ? 2.4 : 1.8} />
        <span>{item.label}</span>
      </Link>
    </li>
  );
}
