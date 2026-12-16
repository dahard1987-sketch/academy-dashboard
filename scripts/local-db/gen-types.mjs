// 로컬 DB → src/core/db.types.ts (Supabase gen types와 같은 모양). 스키마 바뀐 뒤 실행.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const q = `select json_agg(t order by t.kind, t.name) from (
  select c.relname name, case when c.relkind = 'v' then 'v' else 't' end kind,
    (select json_agg(json_build_object('n', a.attname, 't', format_type(a.atttypid, a.atttypmod),
       'null', not a.attnotnull, 'def', a.atthasdef or a.attidentity <> '' or a.attgenerated <> '') order by a.attnum)
     from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) cols
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v')) t`;
const rels = JSON.parse(execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "mpick", "-Atq", "-c", q]).toString());

const ts = (t) => {
  if (t.endsWith("[]")) return `${ts(t.slice(0, -2))}[]`;
  if (/^(integer|bigint|smallint|numeric|real|double precision)/.test(t)) return "number";
  if (t === "boolean") return "boolean";
  if (/^jsonb?$/.test(t)) return "Json";
  return "string"; // text, uuid, date, time, timestamp
};
const block = (cols, mode) => cols.map((c) => {
  const opt = mode === "Update" || (mode === "Insert" && (c.null || c.def)) ? "?" : "";
  return `          ${c.n}${opt}: ${ts(c.t)}${c.null ? " | null" : ""}`;
}).join("\n");
const table = (r, modes) => `      ${r.name}: {\n${modes.map((m) => `        ${m}: {\n${block(r.cols, m)}\n        }`).join("\n")}\n        Relationships: []\n      }`;

const out = `// 자동 생성: node scripts/local-db/gen-types.mjs — 손대지 않음. 읽지 말고 Tables<"x">로 쓴다.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
${rels.filter((r) => r.kind === "t").map((r) => table(r, ["Row", "Insert", "Update"])).join("\n")}
    }
    Views: {
${rels.filter((r) => r.kind === "v").map((r) => table(r, ["Row"])).join("\n")}
    }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
};

type P = Database["public"];
export type Tables<T extends keyof P["Tables"] | keyof P["Views"]> =
  T extends keyof P["Tables"] ? P["Tables"][T]["Row"] : T extends keyof P["Views"] ? P["Views"][T]["Row"] : never;
export type TablesInsert<T extends keyof P["Tables"]> = P["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof P["Tables"]> = P["Tables"][T]["Update"];
`;
fs.writeFileSync("src/core/db.types.ts", out);
console.log("db.types.ts", rels.length, "relations");
