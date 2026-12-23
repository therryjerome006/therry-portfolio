"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer/Footer";
import { SideRail } from "@/components/layout/SideRail";
import { Navbar } from "@/components/navbar/Navbar";
import { BottomNav } from "@/components/network/BottomNav";

// The developer's own pages keep a footer; the network reads like an app, without one.
const developerPages = ["/developpeur", "/realisations", "/blog", "/media", "/cv", "/projects"];

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const admin = pathname.startsWith("/admin");
  const market = pathname.startsWith("/talents");
  // Full-screen videos: no top bar, night colours on the bars that stay.
  const watching = pathname.startsWith("/regarder");
  const developer = developerPages.some((page) => pathname === page || pathname.startsWith(`${page}/`));

  if (admin) return <main id="contenu">{children}</main>;

  // The talents market keeps its own header; on a phone it shares the app's bottom bar.
  if (market) {
    return (
      <>
        <main id="contenu" className="market-root">
          {children}
        </main>
        <BottomNav />
      </>
    );
  }

  return (
    <div className={`app-shell${watching ? " is-watching" : ""}`}>
      <SideRail night={watching} />
      <div className="app-main">
        {watching ? null : <Navbar />}
        <main id="contenu" className={watching ? undefined : `pb-24 lg:pb-10${developer ? " dev-pages" : ""}`}>
          {children}
        </main>
        {developer ? <Footer /> : null}
      </div>
      <BottomNav night={watching} />
    </div>
  );
}
