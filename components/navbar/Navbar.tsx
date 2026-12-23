"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Compass } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { MoreMenu } from "@/components/layout/MoreMenu";

// Phone and tablet: a slim bar on top. The computer uses the side rail instead.
// It slides away while the reader scrolls down and comes back as soon as they scroll up.
// Once the page's own title has scrolled off, the bar shows it in place of the brand.
export function Navbar() {
  const pathname = usePathname();
  const [title, setTitle] = useState<{ path: string; text: string } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let frame = 0;
    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        // A small dead zone, so a shaky thumb does not make the bar flicker.
        if (y < 64 || y < last - 6) delete root.dataset.chrome;
        else if (y > last + 6) root.dataset.chrome = "hidden";
        if (Math.abs(y - last) > 6 || y < 64) last = y;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      delete root.dataset.chrome;
    };
  }, []);

  useEffect(() => {
    const heading = document.querySelector<HTMLElement>("#contenu h1");
    if (!heading) return;
    const text = heading.textContent?.trim() ?? "";
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Out of view above the bar, not below the fold.
        const gone = !!entry && !entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2;
        setTitle(gone ? { path: pathname, text } : null);
      },
      { rootMargin: "-56px 0px 0px 0px" },
    );
    observer.observe(heading);
    return () => observer.disconnect();
  }, [pathname]);

  const shown = title && title.path === pathname ? title.text : "";

  return (
    <header className={`top-bar lg:hidden${shown ? " has-title" : ""}`}>
      <div className="top-bar-start">
        <Brand />
        <p className="top-title" aria-hidden="true">
          {shown}
        </p>
      </div>
      <div className="flex items-center">
        <Link href="/decouvrir" className="icon-button" aria-label="Découvrir">
          <Compass size={22} />
        </Link>
        <Link href="/notifications" className="icon-button" aria-label="Notifications">
          <Bell size={22} />
        </Link>
        <MoreMenu placement="top" />
      </div>
    </header>
  );
}
