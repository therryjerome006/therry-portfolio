import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/network/Avatar";

export function PersonCard({
  href,
  name,
  username,
  avatarUrl,
  bio,
  badge,
  action,
}: {
  href: string;
  name: string;
  username: string;
  avatarUrl: string;
  bio: string;
  badge?: string;
  action?: ReactNode;
}) {
  return (
    <article className="panel flex gap-3 p-4">
      <Link href={href} className="shrink-0" aria-label={name}>
        <Avatar name={name} url={avatarUrl} size={52} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={href} className="block min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink">{name}</span>
            {badge ? <span className="chip px-2 py-0.5 text-[0.72rem] text-accent">{badge}</span> : null}
          </span>
          <span className="mt-0.5 block text-sm text-muted">@{username}</span>
          {bio ? <span className="mt-2 block text-sm leading-6 text-ink">{bio}</span> : null}
        </Link>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </article>
  );
}
