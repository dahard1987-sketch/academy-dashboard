// 리스닝 음원 서버: 비공개 R2의 mp3를 그 회차를 볼 수 있는 사람에게만 준다.
// 권한은 직접 판단하지 않고, 받은 로그인 토큰으로 listening_sets를 조회해 DB의 규칙(RLS)에 맡긴다.
const KEEP = 5 * 60_000; // 허락된 토큰과 회차를 기억하는 시간. 거절은 기억하지 않는다
const allowed = new Map(); // "토큰 해시 회차/버전" -> 만료 시각

const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** 토큰에 적힌 만료(ms). 서명은 Supabase가 확인한다. 여기서는 기억을 만료 뒤까지 끌지 않는 데만 쓴다 */
function expiry(token) {
  try { return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000 || 0; } catch { return 0; }
}

async function may(env, token, key, version) {
  const exp = expiry(token), now = Date.now();
  if (exp <= now) return 401;
  const id = `${await hash(token)} ${key}/${version}`;
  if (allowed.get(id) > now) return 200;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/listening_sets?select=key&key=eq.${key}&version=eq.${version}`, { headers: { apikey: env.SUPABASE_KEY, authorization: `Bearer ${token}` } });
  if (r.status === 401) return 401;
  if (!r.ok) return 502;
  if (!(await r.json()).length) return 403;
  if (allowed.size > 5000) allowed.clear();
  allowed.set(id, Math.min(now + KEEP, exp));
  return 200;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin"), cors = { vary: "Origin", ...(origin === env.SITE && { "access-control-allow-origin": origin }) };
    const say = (status) => new Response(null, { status, headers: { ...cors, "cache-control": "no-store" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "GET", "access-control-allow-headers": "authorization", "access-control-max-age": "86400" } });
    if (req.method !== "GET") return say(405);
    const m = new URL(req.url).pathname.match(/^\/([a-z0-9-]{1,64})\/(\d{1,6})\/\d{2}\.mp3$/);
    if (!m) return say(404);
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
    const ok = token ? await may(env, token, m[1], m[2]) : 401;
    if (ok !== 200) return say(ok);
    const file = await env.AUDIO.get(m[0].slice(1));
    if (!file) return say(404);
    // 한 번 넣은 버전은 바뀌지 않으므로 그 사람의 브라우저에 오래 둔다
    return new Response(file.body, { headers: { ...cors, "content-type": "audio/mpeg", "content-length": String(file.size), etag: file.httpEtag, "cache-control": "private, max-age=31536000, immutable" } });
  },
};
