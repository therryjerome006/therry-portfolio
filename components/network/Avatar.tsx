// Round profile picture, or the first letter on cobalt when there is none.
export function Avatar({ name, url, size = 40, ring = false }: { name: string; url?: string | null; size?: number; ring?: boolean }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  return (
    <span className={`avatar${ring ? " has-ring" : ""}`} style={style}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" />
      ) : (
        <span aria-hidden="true">{name.slice(0, 1).toUpperCase() || "?"}</span>
      )}
    </span>
  );
}
