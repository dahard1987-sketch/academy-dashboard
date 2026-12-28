// 로컬 Supabase 흉내: /rest/v1 → PostgREST, /auth/v1 → JWT 발급 스텁. 개발 전용.
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const PORT = 54321, REST = 54323, PG = ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "mpick", "-Atq"];
const SECRET = "local-dev-secret-local-dev-secret-0123456789";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const sign = (p) => {
  const h = b64({ alg: "HS256", typ: "JWT" }), b = b64(p);
  return `${h}.${b}.${crypto.createHmac("sha256", SECRET).update(`${h}.${b}`).digest("base64url")}`;
};
const verify = (t) => {
  const [h, b, s] = (t || "").split(".");
  if (!s || crypto.createHmac("sha256", SECRET).update(`${h}.${b}`).digest("base64url") !== s) return null;
  const p = JSON.parse(Buffer.from(b, "base64url").toString());
  return p.exp && p.exp < Date.now() / 1000 ? null : p;
};
export const ANON_KEY = sign({ role: "anon", iss: "local", exp: 4102444800 });
const SERVICE_KEY = sign({ role: "service_role", iss: "local", exp: 4102444800 });  // 로컬 Edge Function 시험용

const sql = (q, vars = {}) =>
  execFileSync("psql", [...PG, ...Object.entries(vars).flatMap(([k, v]) => ["-v", `${k}=${v}`])], { input: q }).toString().trim();

const session = (id, email) => {
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 86400; // 로컬: 만료 없음(smoke가 시계를 고정함)
  const user = { id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  return { access_token: sign({ sub: id, email, role: "authenticated", aud: "authenticated", exp }), token_type: "bearer",
    expires_in: exp - Math.floor(Date.now() / 1000), expires_at: exp, refresh_token: b64(`${id}|${email}`), user };
};

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
const send = (res, code, body) => { res.writeHead(code, { ...cors, "content-type": "application/json" }); res.end(body == null ? "" : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => r(d)); });

async function auth(req, res, url) {
  const path = url.pathname.replace("/auth/v1", "");
  if (path === "/token") {
    const body = JSON.parse((await readBody(req)) || "{}");
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const [id, email] = Buffer.from(body.refresh_token || "", "base64url").toString().split("|");
      return id ? send(res, 200, session(id, email)) : send(res, 400, { error: "invalid_grant" });
    }
    const id = sql("select auth.check_login(:'e', :'p')", { e: body.email ?? "", p: body.password ?? "" });
    return id ? send(res, 200, session(id, body.email.toLowerCase()))
      : send(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials" });
  }
  const claims = verify((req.headers.authorization || "").replace(/^Bearer /, ""));
  if (path === "/user") return claims?.sub ? send(res, 200, session(claims.sub, claims.email).user) : send(res, 401, { error: "unauthorized" });
  if (path === "/logout") return send(res, 204);
  return send(res, 404, { error: "not_found" });
}

function rest(req, res, url) {
  const headers = { ...req.headers, host: `127.0.0.1:${REST}` };
  const bearer = (headers.authorization || "").replace(/^Bearer /, "");
  if (!verify(bearer)) headers.authorization = `Bearer ${ANON_KEY}`;
  const p = http.request({ host: "127.0.0.1", port: REST, method: req.method, path: url.pathname.replace("/rest/v1", "") + url.search, headers }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, ...cors });
    r.pipe(res);
  });
  // 응답을 보내던 중에 끊기면 그 응답만 끊는다(다시 머리글을 쓰면 서버가 죽는다)
  p.on("error", (e) => (res.headersSent ? res.destroy() : send(res, 502, { message: String(e) })));
  req.pipe(p);
}

// 리스닝 음원: 로그인한 사람에게만 .local/listening/out의 mp3
function listening(req, res, url) {
  const m = url.pathname.match(/^\/listening\/([a-z0-9-]+\/\d+\/\d+\.mp3)$/), file = m && `.local/listening/out/${m[1]}`;
  if (!verify((req.headers.authorization || "").replace(/^Bearer /, ""))?.sub) return send(res, 401, { error: "unauthorized" });
  if (!file || !fs.existsSync(file)) return send(res, 404, { error: "not_found" });
  res.writeHead(200, { ...cors, "content-type": "audio/mpeg", "cache-control": "private, max-age=31536000" });
  fs.createReadStream(file).pipe(res);
}

if (process.argv[2] === "--anon-key") { console.log(ANON_KEY); process.exit(0); }
if (process.argv[2] === "--service-key") { console.log(SERVICE_KEY); process.exit(0); }
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") return send(res, 204);
  if (url.pathname.startsWith("/auth/v1")) return auth(req, res, url).catch((e) => send(res, 500, { message: String(e) }));
  if (url.pathname.startsWith("/rest/v1")) return rest(req, res, url);
  if (url.pathname.startsWith("/listening/")) return listening(req, res, url);
  send(res, 404, { error: "not_found" });
}).listen(PORT, "127.0.0.1", () => console.log(`gateway http://127.0.0.1:${PORT}`));
