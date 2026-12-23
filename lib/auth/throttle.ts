import { dbPool } from "@/lib/media/db";

export const attemptLimit = 8;
const windowMinutes = 15;

// Fallback when the database is unreachable or supabase/login-throttle.sql is not applied.
// On Vercel each server instance has its own memory, hence the table.
const memory = new Map<string, { count: number; until: number }>();

function takeInMemory(key: string) {
  const now = Date.now();
  const row = memory.get(key);
  const next = !row || now > row.until ? { count: 1, until: now + windowMinutes * 60_000 } : { ...row, count: row.count + 1 };
  memory.set(key, next);
  return next.count <= attemptLimit;
}

// Counts the attempt before the password is checked, in one statement, so parallel
// requests cannot slip past the limit. Returns false when the limit is reached.
export async function takeAttempt(key: string) {
  const db = dbPool();
  if (!db) return takeInMemory(key);
  try {
    const { rows } = await db.query<{ count: number }>(
      `insert into public.login_throttle as t (key, count, until)
       values ($1, 1, now() + make_interval(mins => $2))
       on conflict (key) do update set
         count = case when t.until < now() then 1 else t.count + 1 end,
         until = case when t.until < now() then excluded.until else t.until end
       returning count`,
      [key, windowMinutes],
    );
    return Number(rows[0]?.count ?? 1) <= attemptLimit;
  } catch (error) {
    console.error("login throttle", error instanceof Error ? error.message : "query");
    return takeInMemory(key);
  }
}

export async function clearAttempts(key: string) {
  memory.delete(key);
  try {
    await dbPool()?.query("delete from public.login_throttle where key = $1", [key]);
  } catch (error) {
    console.error("login throttle", error instanceof Error ? error.message : "query");
  }
}
