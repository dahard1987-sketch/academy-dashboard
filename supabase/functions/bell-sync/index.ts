// 종 기기 전용 Edge Function. 기기는 쿠키/로그인 없이 기기 토큰(Bearer)으로만 접근한다.
// 배포: supabase functions deploy bell-sync --no-verify-jwt   (기기 토큰은 Supabase JWT가 아니므로)
// 계산 코드는 src/features/bell을 그대로 쓴다(Deno는 .ts 확장자 import를 지원).
import { createClient } from "npm:@supabase/supabase-js@2";
import { handleFirmware, handleSound, handleSync, HttpError, type Command, type Store } from "../../../src/features/bell/sync.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const ms = (t: string | null) => (t ? Date.parse(t) : null);
// 오늘(서울) 학기. src/core/term.ts의 termIdOf와 같은 규칙(봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2)
const termNow = () => {
  const d = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
  return m <= 2 ? `${y - 1}-winter` : m === 12 ? `${y}-winter` : `${y}-${m <= 5 ? "spring" : m <= 8 ? "summer" : "fall"}`;
};
const must = <T>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data; };

const store: Store = {
  async device(id) {
    const r = must(await db.from("bell_devices").select("id, token_hash, seen_at, state").eq("id", id).maybeSingle());
    return r && { ...r, seen_at: ms(r.seen_at) };
  },
  async saveDevice(id, state, seenAt) {
    must(await db.from("bell_devices").update({ state, seen_at: new Date(seenAt).toISOString() }).eq("id", id));
  },
  async commands(id) {
    const rows = must(await db.from("bell_commands").select("seq, device_id, boot, action, sound, state, created_at")
      .eq("device_id", id).in("state", ["queued", "sent", "received", "playing"]).order("seq"));
    return (rows ?? []).map((c) => ({ ...c, created_at: ms(c.created_at)! }) as Command);
  },
  async setCommand(seq, state, detail) {
    must(await db.from("bell_commands").update({ state, ...(detail !== undefined && { detail }), updated_at: new Date().toISOString() }).eq("seq", seq));
  },
  async config() {
    return must(await db.from("bell_config").select("data").eq("id", 1).maybeSingle())?.data ?? null;
  },
  async slots() {
    const rows = must(await db.from("timetable_slots").select("weekday, start_time, end_time, room_id, classes!inner(term_id)")
      .not("room_id", "is", null).eq("classes.term_id", termNow())) ?? [];
    return rows.map(({ classes: _c, ...s }) => s);
  },
  async sounds() {
    return must(await db.from("bell_sounds").select("id, audio_hash, audio_size")) ?? [];
  },
  async audio(id) {
    return must(await db.from("bell_sounds").select("audio").eq("id", id).maybeSingle())?.audio ?? null;
  },
  async firmware() {
    return must(await db.from("bell_firmware").select("version, url, md5, size").eq("active", true).maybeSingle());
  },
};

// 릴리스에서 받아 크기와 MD5를 확인한 뒤 Content-Length와 함께 넘긴다(기기가 크기로 설치 공간을 잡음)
async function firmwareBytes(url: string, size: number) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`firmware fetch ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length !== size) throw new Error(`firmware size ${buf.length}`);
  return buf;
}

Deno.serve(async (req) => {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1] ?? null;
  try {
    if (req.method === "GET") {  // 종 MP3 내려받기
      const q = new URL(req.url).searchParams;
      if (q.has("fw")) {  // 원격 업데이트
        const fw = await handleFirmware(token, q.get("id") ?? "", q.get("fw") ?? "", store);
        return new Response(await firmwareBytes(fw.url, fw.size), { headers: { "content-type": "application/octet-stream" } });
      }
      return new Response(await handleSound(token, q.get("id") ?? "", Number(q.get("sound") ?? -1), store), { headers: { "content-type": "audio/mpeg" } });
    }
    if (req.method !== "POST") return new Response("", { status: 405 });
    return Response.json(await handleSync(token, await req.json(), store));
  } catch (e) {
    if (e instanceof HttpError) return new Response(e.message, { status: e.status });
    if (e instanceof SyntaxError) return new Response("json", { status: 400 });
    console.error(e instanceof Error ? e.stack : e);
    return new Response("error", { status: 500 });
  }
});
