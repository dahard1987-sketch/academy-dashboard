// .local/snapshot/*.json → .local/seed.sql (로컬 계정 비밀번호는 LOCAL_PW, 기본 "local")
import fs from "node:fs";
import { TABLES } from "./tables.mjs";

const PW = process.env.LOCAL_PW || "local";
const tag = "$j" + Math.random().toString(36).slice(2, 8) + "$";
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const out = ["begin;"];
const read = (t) => JSON.parse(fs.readFileSync(`.local/snapshot/${t}.json`, "utf8"));

for (const p of read("profiles"))
  out.push(`insert into auth.users (id, email, encrypted_password) values (${q(p.user_id)}, ${q(p.login_id.toLowerCase() + "@mpick.local")}, extensions.crypt(${q(PW)}, extensions.gen_salt('bf')));`);
for (const t of TABLES) {
  const rows = read(t);
  if (!rows.length) continue;
  const over = ["class_homework_rules", "student_homework", "bookr_reads", "bookr_sync_runs"].includes(t) ? " overriding system value" : "";
  out.push(`insert into public.${t}${over} select * from json_populate_recordset(null::public.${t}, ${tag}${JSON.stringify(rows)}${tag});`);
}
out.push(`do $$ declare r record; begin
  for r in select c.relname t, a.attname col, pg_get_serial_sequence('public.'||c.relname, a.attname) s
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid
    where n.nspname = 'public' and c.relkind = 'r' and pg_get_serial_sequence('public.'||c.relname, a.attname) is not null loop
    execute format('select setval(%L, coalesce((select max(%I) from public.%I), 0) + 1, false)', r.s, r.col, r.t);
  end loop; end $$;`, "commit;");
fs.writeFileSync(".local/seed.sql", out.join("\n"));
console.log("seed.sql", out.length - 3, "statements");
