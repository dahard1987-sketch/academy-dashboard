// 원격 DB → .local/snapshot/*.json (읽기 전용, 1회). 실명 데이터: 커밋 금지.
// 사용: MPICK_ID=<원장 아이디> MPICK_PW=<비밀번호> node scripts/local-db/snapshot.mjs
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import { TABLES } from "./tables.mjs";

const URL = "https://wmotpbxzvmgpbpwzeetj.supabase.co";
const KEY = "sb_publishable_Xzbac33RNksQLtZeV2c72A_fCuzIGKg";
const { MPICK_ID, MPICK_PW } = process.env;
if (!MPICK_ID || !MPICK_PW) throw new Error("MPICK_ID, MPICK_PW 환경변수 필요");

const sb = createClient(URL, KEY, { auth: { persistSession: false } });
const { error } = await sb.auth.signInWithPassword({ email: `${MPICK_ID.toLowerCase()}@mpick.local`, password: MPICK_PW });
if (error) throw error;

fs.mkdirSync(".local/snapshot", { recursive: true });
for (const t of TABLES) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(t).select("*").range(from, from + 999);
    if (error) throw new Error(`${t}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  fs.writeFileSync(`.local/snapshot/${t}.json`, JSON.stringify(rows));
  console.log(t.padEnd(24), rows.length);
}
fs.writeFileSync(".local/snapshot/_meta.json", JSON.stringify({ taken_at: new Date().toISOString() }));
await sb.auth.signOut();
