import { dbPool } from "@/lib/media/db";
import { storeConfig } from "@/lib/network/object-store";
import { externalStores } from "@/lib/network/store-routing";

// Figures for the admin: what waits for a decision, the week's activity and storage use.
// Every query stands alone, so one missing table does not blank the whole page.

const talentTargets = "('talent', 'portfolio', 'service', 'opportunity', 'review', 'talent_project')";

async function count(sql: string): Promise<number | null> {
  const db = dbPool();
  if (!db) return null;
  try {
    const { rows } = await db.query<{ n: string }>(sql);
    return Number(rows[0]?.n ?? 0);
  } catch (error) {
    console.error("admin count", error instanceof Error ? error.message : "query");
    return null;
  }
}

export type Pending = {
  review: number | null;
  reports: number | null;
  talentReports: number | null;
  schools: number | null;
  groups: number | null;
  disputes: number | null;
  authorizations: number | null;
};

// What waits for the admin. Shown on the dashboard and as badges in the menu.
export async function pendingWork(): Promise<Pending> {
  const [review, reports, talentReports, schools, groups, disputes, authorizations] = await Promise.all([
    count(`select (select count(*) from public.posts where status = 'pending') + (select count(*) from public.community_articles where status = 'pending') as n`),
    count(`select count(*) as n from public.reports where status = 'pending' and target_type not in ${talentTargets}`),
    count(`select count(*) as n from public.reports where status = 'pending' and target_type in ${talentTargets}`),
    count(`select count(*) as n from public.school_requests where status = 'pending'`),
    count(`select count(*) as n from public.community_groups where kind = 'member' and flagged and status = 'open'`),
    count(`select count(*) as n from public.talent_projects where status = 'dispute'`),
    count(`select count(*) as n from public.talent_authorizations where status = 'requested'`),
  ]);
  return { review, reports, talentReports, schools, groups, disputes, authorizations };
}

export type Activity = { label: string; week: number | null; total: number | null };

export async function weekActivity(): Promise<Activity[]> {
  const since = "now() - interval '7 days'";
  const rows: [string, string][] = [
    ["Nouveaux membres", "public.profiles"],
    ["Publications", "public.posts"],
    ["Articles de membres", "public.community_articles"],
    ["Commentaires", "public.comments"],
  ];
  return Promise.all(
    rows.map(async ([label, table]) => {
      const [week, total] = await Promise.all([count(`select count(*) as n from ${table} where created_at > ${since}`), count(`select count(*) as n from ${table}`)]);
      return { label, week, total };
    }),
  );
}

export type StorageUse = { label: string; used: number | null; quota: number; note: string };

const gigabyte = 1_073_741_824;

export async function storageUse(): Promise<StorageUse[]> {
  const supabase = await count(`select coalesce(sum((metadata->>'size')::bigint), 0) as n from storage.objects`);
  const anyExternal = externalStores.some((id) => storeConfig(id));
  // Until R2 or B2 is set up, Supabase also keeps the posts' photos and videos.
  const list: StorageUse[] = [{ label: "Supabase", used: supabase, quota: gigabyte, note: anyExternal ? "Profils et articles" : "Profils, articles et, en attendant, publications" }];
  for (const id of externalStores) {
    const config = storeConfig(id);
    const label = id === "r2" ? "Cloudflare R2" : "Backblaze B2";
    if (!config) {
      list.push({ label, used: null, quota: 10 * gigabyte, note: "Pas encore branché" });
      continue;
    }
    const used = await count(`select coalesce(sum(bytes), 0) as n from public.media_files where store = '${id}'`);
    list.push({ label, used, quota: config.quota, note: id === "r2" ? "Vidéos des publications" : "Photos des publications" });
  }
  return list;
}

export type RecentReport = { id: string; targetType: string; reason: string; createdAt: string; username: string };

export async function recentReports(limit = 5): Promise<RecentReport[]> {
  const db = dbPool();
  if (!db) return [];
  try {
    const { rows } = await db.query<{ id: string; target_type: string; reason: string; created_at: Date; username: string }>(
      `select r.id, r.target_type, r.reason, r.created_at, p.username
       from public.reports r join public.profiles p on p.id = r.reporter_id
       where r.status = 'pending'
       order by case when r.reason in ('sexuel', 'violence', 'harcelement') then 0 else 1 end, r.created_at desc
       limit $1`,
      [limit],
    );
    return rows.map((row) => ({ id: row.id, targetType: row.target_type, reason: row.reason, createdAt: new Date(row.created_at).toISOString(), username: row.username }));
  } catch (error) {
    console.error("admin reports", error instanceof Error ? error.message : "query");
    return [];
  }
}
