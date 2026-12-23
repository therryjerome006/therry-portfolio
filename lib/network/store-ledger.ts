import { dbPool } from "@/lib/media/db";
import { storeConfig } from "@/lib/network/object-store";
import { externalStores, type ExternalStore, type StoreSpace } from "@/lib/network/store-routing";
import { SUPABASE_FILE_LIMIT } from "@/lib/network/constants";

// Register of the files kept in R2 and B2 (supabase/media-files.sql): which storage holds
// a file, and how much room each storage uses. Files in Supabase are not listed: their
// sizes come from storage.objects.

const gigabyte = 1_073_741_824;
// Free Supabase plan: 1 GB for all buckets, profile photos included.
const supabaseQuota = Number(process.env.STORAGE_SUPABASE_QUOTA_GB ?? 1) * gigabyte || gigabyte;
// Largest single upload to R2 or B2 (S3 PUT): 5 GB. The site's own limits are far below.
const externalMaxFile = 5 * gigabyte;

export async function storeSpaces(): Promise<StoreSpace[]> {
  const db = dbPool();
  const configured = externalStores.map((id) => storeConfig(id)).filter((config) => config !== null);
  let external = new Map<string, number>();
  let supabase: number | null = null;
  if (db) {
    try {
      const { rows } = await db.query<{ total: string }>("select coalesce(sum((metadata->>'size')::bigint), 0)::text as total from storage.objects");
      supabase = Number(rows[0]?.total ?? 0);
    } catch (error) {
      console.error("storage usage", error instanceof Error ? error.message : "query");
    }
    if (configured.length) {
      try {
        const { rows } = await db.query<{ store: string; total: string }>("select store, sum(bytes)::text as total from public.media_files group by store");
        external = new Map(rows.map((row) => [row.store, Number(row.total)]));
      } catch (error) {
        // Without the register R2 and B2 are not used: no way to keep them in their free tier.
        console.error("media_files usage", error instanceof Error ? error.message : "query");
        external = new Map([["unknown", -1]]);
      }
    }
  }
  const registerDown = external.get("unknown") === -1;
  return [
    // Supabase caps a free project itself, so an unknown usage does not block it.
    { id: "supabase", used: supabase ?? 0, quota: supabaseQuota, maxFile: SUPABASE_FILE_LIMIT },
    ...configured.map((config) => ({ id: config.id, used: registerDown ? null : (external.get(config.id) ?? 0), quota: config.quota, maxFile: externalMaxFile })),
  ];
}

// Notes a file before the browser sends it (claimed = false), so the room is counted and
// an abandoned upload can be found later. Returns false when the register is unreachable.
export async function registerFile(key: string, store: ExternalStore, bytes: number, claimed: boolean) {
  const db = dbPool();
  if (!db) return false;
  try {
    await db.query(
      `insert into public.media_files (key, store, bytes, claimed) values ($1, $2, $3, $4)
       on conflict (key) do update set store = excluded.store, bytes = excluded.bytes, claimed = excluded.claimed`,
      [key, store, bytes, claimed],
    );
    return true;
  } catch (error) {
    console.error("media_files insert", error instanceof Error ? error.message : "query");
    return false;
  }
}

export async function claimFile(key: string, bytes: number) {
  await dbPool()?.query("update public.media_files set bytes = $2, claimed = true where key = $1", [key, bytes]).catch(() => undefined);
}

// Storage of a registered file, or null (then it is in Supabase).
export async function fileStore(key: string): Promise<ExternalStore | null> {
  const db = dbPool();
  if (!db) return null;
  try {
    const { rows } = await db.query<{ store: string }>("select store from public.media_files where key = $1", [key]);
    const store = rows[0]?.store;
    return store === "r2" || store === "b2" ? store : null;
  } catch {
    return null;
  }
}

export async function forgetFile(key: string) {
  await dbPool()?.query("delete from public.media_files where key = $1", [key]).catch(() => undefined);
}
