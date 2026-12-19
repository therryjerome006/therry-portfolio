// Read-only inventory: checks that the objects declared in supabase/*.sql exist in the
// database named by DATABASE_URL in .env.local. Runs inside a read-only transaction.
// Usage: node scripts/db-inventory.mjs
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const env = Object.fromEntries(
  readFileSync(path.join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const url = new URL(env.DATABASE_URL);
const m = url.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/);
if (m) {
  url.hostname = "aws-0-us-west-2.pooler.supabase.com";
  url.port = "5432";
  url.username = `postgres.${m[1]}`;
}

const dir = path.join(root, "supabase");
const expected = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  const sql = readFileSync(path.join(dir, file), "utf8");
  for (const x of sql.matchAll(/create table if not exists public\.(\w+)/gi)) expected.push({ file, kind: "table", name: x[1] });
  for (const x of sql.matchAll(/create or replace function public\.(\w+)/gi)) expected.push({ file, kind: "function", name: x[1] });
  for (const block of sql.matchAll(/alter table public\.(\w+)\s+((?:\s*add column if not exists [^;]+?,?)+);/gi)) {
    for (const c of block[2].matchAll(/add column if not exists (\w+)/gi)) expected.push({ file, kind: "column", name: `${block[1]}.${c[1]}` });
  }
  for (const x of sql.matchAll(/create policy "([^"]+)" on public\.(\w+)/gi)) expected.push({ file, kind: "policy", name: `${x[2]}:${x[1]}` });
  for (const x of sql.matchAll(/insert into storage\.buckets[^;]*?values\s*\(\s*'([^']+)'/gi)) expected.push({ file, kind: "bucket", name: x[1] });
}

// Certificate checking stays off until the Supabase CA is configured (phase 2), as in lib/media/db.ts.
const client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } });
await client.connect();
await client.query("set default_transaction_read_only = on");
await client.query("begin transaction read only");
const tables = new Set((await client.query(`select tablename from pg_tables where schemaname = 'public'`)).rows.map((r) => r.tablename));
const fns = new Set((await client.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)).rows.map((r) => r.proname));
const cols = new Set((await client.query(`select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public'`)).rows.map((r) => r.c));
const pols = new Set((await client.query(`select tablename || ':' || policyname as p from pg_policies where schemaname = 'public'`)).rows.map((r) => r.p));
const buckets = new Set((await client.query(`select id from storage.buckets`)).rows.map((r) => r.id));
const rlsOff = (await client.query(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)).rows.map((r) => r.relname);
const declared = new Set(expected.filter((e) => e.kind === "table").map((e) => e.name));
const extraTables = [...tables].filter((t) => !declared.has(t)).sort();
const ageCheck = (await client.query(`select pg_get_functiondef('public.protect_profile'::regproc) as d`).catch(() => ({ rows: [{ d: "" }] }))).rows[0].d;
const counts = (await client.query(`select
  (select count(*)::int from public.profiles) as profiles,
  (select count(*)::int from public.posts) as posts,
  (select count(*)::int from public.community_articles) as articles,
  (select count(*)::int from public.editorial_items) as editorial_items,
  (select count(*)::int from public.editorial_items where status = 'scheduled' and scheduled_at < now()) as overdue_scheduled,
  (select count(*)::int from public.services) as services`).catch((e) => ({ rows: [{ error: e.message }] }))).rows[0];
await client.query("rollback");
await client.end();

const has = { table: tables, function: fns, column: cols, policy: pols, bucket: buckets };
const byFile = {};
for (const e of expected) {
  const ok = has[e.kind].has(e.name);
  byFile[e.file] ??= { total: 0, present: 0, missing: [] };
  byFile[e.file].total++;
  if (ok) byFile[e.file].present++;
  else byFile[e.file].missing.push(`${e.kind} ${e.name}`);
}
console.log(JSON.stringify({ byFile, rlsOff, extraTables, protectProfileGuardsAge: /age_band/.test(ageCheck), counts }, null, 2));
