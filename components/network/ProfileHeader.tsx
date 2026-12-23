import type { ReactNode } from "react";
import { Avatar } from "@/components/network/Avatar";

// Profile top: the picture with its ring, the counts beside it, then name, bio and actions.
export function ProfileHeader({
  name,
  handle,
  avatarUrl,
  bio,
  extra,
  website,
  badge,
  note,
  stats,
  actions,
}: {
  name: string;
  handle: string;
  avatarUrl: string;
  bio?: string;
  extra?: string;
  website?: string;
  badge?: string;
  note?: string;
  stats: { value: number; label: string }[];
  actions?: ReactNode;
}) {
  return (
    <header className="profile-head">
      <div className="flex items-center gap-5 sm:gap-8">
        <Avatar name={name} url={avatarUrl} size={88} ring />
        <dl className="profile-counts">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-4 min-w-0">
        <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold">
          <span className="truncate">{name}</span>
          {badge ? <span className="chip text-accent">{badge}</span> : null}
        </h1>
        <p className="truncate text-sm text-muted">@{handle}</p>
        {bio ? <p className="mt-3 max-w-prose whitespace-pre-wrap text-[15px] leading-6">{bio}</p> : null}
        {extra ? <p className="mt-2 text-sm text-muted">{extra}</p> : null}
        {website ? (
          <a href={website} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-accent">
            {website.replace(/^https:\/\//, "")}
          </a>
        ) : null}
        {note ? <p className="mt-2 text-xs text-muted">{note}</p> : null}
      </div>
      {actions ? <div className="profile-actions">{actions}</div> : null}
    </header>
  );
}
