"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BookOpenCheck,
  Briefcase,
  ExternalLink,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Newspaper,
  ShieldAlert,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/lib/actions/auth";
import { Sheet } from "@/components/layout/Sheet";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import type { Pending } from "@/lib/admin/dashboard";

type Item = { href: string; label: string; icon: LucideIcon; badge?: (pending: Pending) => number };

const sum = (...values: (number | null)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0);

const groups: { label: string; items: Item[] }[] = [
  { label: "Pilotage", items: [{ href: "/admin", label: "Tableau de bord", icon: LayoutDashboard }] },
  {
    label: "Modération",
    items: [
      { href: "/admin/relecture", label: "Relecture", icon: BookOpenCheck, badge: (p) => sum(p.review) },
      { href: "/admin/reseau", label: "Signalements et réseau", icon: ShieldAlert, badge: (p) => sum(p.reports, p.schools, p.groups) },
      { href: "/admin/communaute", label: "Commentaires", icon: MessagesSquare },
      { href: "/admin/talents", label: "Talents", icon: Briefcase, badge: (p) => sum(p.talentReports, p.disputes, p.authorizations) },
    ],
  },
  {
    label: "Contenu",
    items: [
      { href: "/admin/blog", label: "Articles", icon: Newspaper },
      { href: "/admin/studio", label: "Studio", icon: Sparkles },
      { href: "/admin/media", label: "Médiathèque", icon: Images },
      { href: "/admin/realisations", label: "Réalisations", icon: Trophy },
    ],
  },
];

function isActive(href: string, pathname: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Links({ pending, pathname }: { pending: Pending; pathname: string }) {
  return (
    <div className="grid gap-4">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="admin-group">{group.label}</p>
          <ul className="grid gap-0.5">
            {group.items.map((item) => {
              const active = isActive(item.href, pathname);
              const badge = item.badge?.(pending) ?? 0;
              return (
                <li key={item.href}>
                  <Link href={item.href} className="admin-link" aria-current={active ? "page" : undefined}>
                    <item.icon size={19} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {badge > 0 ? (
                      <span className="admin-badge" aria-label={`${badge} à traiter`}>
                        {badge > 99 ? "99+" : badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <div className="flex items-center gap-1 border-t border-line pt-3">
      <Link href="/" className="admin-link min-w-0 flex-1">
        <ExternalLink size={19} strokeWidth={1.8} aria-hidden="true" />
        Voir le site
      </Link>
      <ThemeToggle />
      <form action={logout}>
        <button type="submit" className="icon-button text-danger" aria-label="Se déconnecter" title="Se déconnecter">
          <LogOut size={19} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5 text-ink">
      <span className="brand-tile">TY</span>
      <span className="leading-tight">
        <span className="block font-bold">TY Space</span>
        <span className="block text-xs text-muted">Administration</span>
      </span>
    </Link>
  );
}

// The phone's bottom bar: the places visited most, then the whole menu.
const dock = ["/admin", "/admin/relecture", "/admin/reseau", "/admin/studio"];
const shortLabels: Record<string, string> = { "/admin": "Tableau", "/admin/reseau": "Réseau" };

// Admin menu: a rail on computers; on phones a bottom bar and a sheet with every section.
// Badges count what waits for a decision.
export function AdminNav({ pending }: { pending: Pending }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const total = groups.flatMap((group) => group.items).reduce((all, item) => all + (item.badge?.(pending) ?? 0), 0);

  return (
    <>
      <aside className="admin-rail" aria-label="Administration">
        <div className="px-2 pb-5 pt-5">
          <Brand />
        </div>
        <nav aria-label="Sections" className="flex-1">
          <Links pending={pending} pathname={pathname} />
        </nav>
        <div className="pb-3 pt-5">
          <Footer />
        </div>
      </aside>

      <header className="admin-bar">
        <Brand />
        <Link href="/" className="icon-button" aria-label="Voir le site">
          <ExternalLink size={20} aria-hidden="true" />
        </Link>
      </header>
      <nav className="admin-dock" aria-label="Administration">
        <ul>
          {dock.map((href) => {
            const item = groups.flatMap((group) => group.items).find((entry) => entry.href === href)!;
            const active = isActive(href, pathname);
            const badge = item.badge?.(pending) ?? 0;
            return (
              <li key={href}>
                <Link href={href} className="admin-dock-link" aria-current={active ? "page" : undefined}>
                  <item.icon size={21} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                  <span>{shortLabels[href] ?? item.label}</span>
                  {badge > 0 ? <span className="admin-dot" aria-label={`${badge} à traiter`} /> : null}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" className="admin-dock-link" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
              <Menu size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>Menu</span>
              {total > 0 ? <span className="admin-dot" aria-hidden="true" /> : null}
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} label="Administration">
        <div onClick={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}>
          <Links pending={pending} pathname={pathname} />
          <div className="mt-6">
            <Footer />
          </div>
        </div>
      </Sheet>
    </>
  );
}
