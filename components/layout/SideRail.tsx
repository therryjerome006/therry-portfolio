"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { MoreMenu } from "@/components/layout/MoreMenu";
import { CreateMenu } from "@/components/network/CreateMenu";
import { appNav, isActive } from "@/data/navigation";

// Computer: a rail on the left. Icons only on mid-size screens, icons and words on wide ones.
export function SideRail({ night = false }: { night?: boolean }) {
  const pathname = usePathname();
  return (
    <aside className={`side-rail${night ? " is-night" : ""}`} aria-label="Navigation">
      <div className="px-3 pb-6 pt-5">
        <Brand />
      </div>
      <nav aria-label="Principale">
        <ul className="grid gap-1">
          {appNav.map((item) => {
            const active = isActive(item.href, pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} className="rail-link" aria-current={active ? "page" : undefined}>
                  <item.icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                  <span className="rail-label">{item.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link href="/profil" className="rail-link" aria-current={isActive("/profil", pathname) ? "page" : undefined}>
              <UserRound size={22} strokeWidth={isActive("/profil", pathname) ? 2.4 : 1.8} />
              <span className="rail-label">Profil</span>
            </Link>
          </li>
        </ul>
      </nav>
      <div className="mt-5 px-2">
        <CreateMenu variant="rail" />
      </div>
      <div className="mt-auto pb-4">
        <MoreMenu placement="rail" />
      </div>
    </aside>
  );
}
