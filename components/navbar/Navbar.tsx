"use client";

import Link from "next/link";
import { Bell, Compass } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { MoreMenu } from "@/components/layout/MoreMenu";

// Phone and tablet: a slim bar on top. The computer uses the side rail instead.
export function Navbar() {
  return (
    <header className="top-bar lg:hidden">
      <Brand />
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
