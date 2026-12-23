import Link from "next/link";

// Top of the feed: the communities as round pictures, to jump into one.
export function CommunityRing({ communities }: { communities: { slug: string; name: string }[] }) {
  if (communities.length === 0) return null;
  return (
    <nav className="community-ring" aria-label="Communautés">
      <ul>
        {communities.map((community) => (
          <li key={community.slug}>
            <Link href={`/communautes/${community.slug}`}>
              <span className="ring-picture">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/communities/${community.slug}.jpg`} alt="" loading="lazy" />
              </span>
              <span className="ring-name">{community.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
