// 역할별 로그인 → 라우트 방문 → 스크린샷 + 콘솔 에러. 매 세션 Playwright 코드를 새로 쓰지 않는다.
// 준비: scripts/local-db.sh start, 로컬 env로 npm run build (out/)
// 사용: node scripts/smoke.mjs [--role teacher] [--route "/teacher/class/?id=X"] [--out .local/smoke/name] [--compare .local/smoke/base] [--url http://…] [--shard 1/3]
//       전부 빨리: scripts/smoke-all.sh <out 폴더> [--compare …] (역할과 조각을 동시에)
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

// playwright: 전역 설치(NODE_PATH) 또는 npm i -D playwright
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg("out", `.local/smoke/${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "")}`);
const COMPARE = arg("compare"), ONLY_ROLE = arg("role"), ONLY_ROUTE = arg("route");
const AS = arg("as"), CLICK = arg("click"); // --as 로그인 아이디, --click 셀렉터(누른 뒤 한 장 더, 여럿이면 " ;; "로 이어 차례로)
const [SHARD, SHARDS] = arg("shard", "1/1").split("/").map(Number); // 역할마다 화면을 나눠 맡는다
const PW = process.env.LOCAL_PW || "local";
const NOW = new Date("2026-12-10T16:30:00+09:00"); // 화면 비교용 고정 시각

// 로컬 DB에서 역할별 계정·기준 반
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "mpick", "-Atq", "-F", "\t", "-c", q]).toString().trim();
const accounts = Object.fromEntries(sql(`select distinct on (role) role, login_id from profiles
  where role <> 'teacher' or teacher_id is not null order by role, login_id`).split("\n").filter(Boolean).map((l) => l.split("\t")));
const CLS = sql("select id from classes order by sort, id limit 1");
const STU = sql("select id from students order by id limit 1");
const TCH = sql("select id from teachers order by id limit 1");
const ROOM = sql("select id from rooms order by id limit 1");
const WT = sql("select id from word_tests order by id limit 1");
const TABS = ["students", "attendance", "lessons", "extra", "personal", "homework", "words", "scores", "credits", "notes"];
const cls = (tab) => `/teacher/class/?id=${CLS}&tab=${tab}`;
const ROUTES = {
  director: ["/director/", "/director/classes/", "/director/rooms/", "/bell/", "/calendar/", ...TABS.map(cls), "/teacher/schedule/", `/t/?id=${TCH}`, `/r/?id=${ROOM}`, "/teacher/handouts/", ...["overview", "words", "notes"].map((t) => `/s/?id=${STU}&tab=${t}`), `/print/handout/?class=${CLS}`, `/print/report/?class=${CLS}`, "/print/report/", `/print/report/?student=${STU}`, "/books/", "/learn/", "/learn/?tab=grammar", "/learn/?tab=vocab", "/learn/vocab/?day=1", `/s/?id=${STU}&tab=homework`, "/learn/?activity=ing", "/learn/?activity=to", "/learn/?activity=role", "/learn/?activity=parts", "/learn/?activity=prep", "/learn/?activity=verbs", "/learn/?activity=cats", "/learn/?activity=agree", "/learn/?activity=form", "/learn/?tab=history", "/vocab/?tab=history", `/s/?id=${STU}&tab=study`, "/vocab/", "/vocab/?tab=cards&day=2", "/print/words/?test=999999", "/teacher/class/?id=none", "/director/accounts/", ...(WT ? [`/print/words/?test=${WT}`] : [])],
  teacher: ["/teacher/", cls("students"), "/teacher/schedule/", "/teacher/handouts/", "/calendar/", "/bell/"],
  student: ["/student/", "/student/?tab=record", "/print/report/", "/calendar/"],
  parent: ["/parent/", "/print/report/", "/calendar/"],
};

// out/ 정적 서버 (trailingSlash 구조)
function serve() {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json", ".svg": "image/svg+xml", ".txt": "text/plain" };
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let p = path.join("out", decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
      if (!fs.existsSync(p)) p = path.join("out", "404.html");
      res.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    }).listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }));
  });
}

// 렌더링 잡음(채널 차 ≤16)은 무시하고 다른 픽셀 수를 센다
async function pixelDiff(a, b) {
  const [x, y] = [a, b].map((f) => fs.readFileSync(f));
  if (x.equals(y)) return "";
  const p = await browser.newPage();
  const n = await p.evaluate(async ([a, b]) => {
    const load = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); return i; };
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return -1;
    const px = (img) => { const c = new OffscreenCanvas(img.width, img.height).getContext("2d"); c.drawImage(img, 0, 0); return c.getImageData(0, 0, img.width, img.height).data; };
    const [da, db] = [px(ia), px(ib)];
    let n = 0;
    for (let i = 0; i < da.length; i += 4) if (Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])) > 16) n++;
    return n;
  }, [x.toString("base64"), y.toString("base64")]);
  await p.close();
  return n === -1 ? "크기 다름" : n ? `다름 ${n}px` : "";
}

const server = arg("url") ? { url: arg("url"), close() {} } : await serve();
const PROXY = process.env.HTTPS_PROXY; // 클라우드 컨테이너: 웹폰트(CDN)를 프록시로
const browser = await chromium.launch(PROXY ? { proxy: { server: PROXY, bypass: "127.0.0.1,localhost" } } : {});
fs.mkdirSync(OUT, { recursive: true });
const report = [];

for (const role of Object.keys(ROUTES).filter((r) => !ONLY_ROLE || r === ONLY_ROLE)) {
  if (AS) accounts[role] = AS;
  if (!accounts[role]) { report.push({ role, route: "-", error: "계정 없음" }); continue; }
  const ctx = await browser.newContext({ viewport: arg("phone") ? { width: 390, height: 844 } : (([width, height]) => ({ width, height }))((arg("size") ?? "1440x900").split("x").map(Number)), reducedMotion: arg("still") ? "reduce" : "no-preference", locale: "ko-KR", timezoneId: "Asia/Seoul", hasTouch: !!arg("touch"), isMobile: !!arg("touch"), ignoreHTTPSErrors: !!PROXY });
  // Date만 고정 (page.clock은 networkidle을 막음)
  await ctx.addInitScript(`{const T=${NOW.getTime()},D=Date;class F extends D{constructor(...a){a.length?super(...a):super(T)}static now(){return T}}globalThis.Date=F}`);
  const page = await ctx.newPage();
  let errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  const inflight = new Set();
  page.on("request", (r) => inflight.add(r));
  for (const ev of ["requestfinished", "requestfailed"]) page.on(ev, (r) => inflight.delete(r));

  await page.goto(`${server.url}/login/`);
  await page.fill("input[autocomplete=username]", accounts[role]);
  await page.fill("input[type=password]", PW);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });

  for (const route of ONLY_ROUTE ? [ONLY_ROUTE] : ROUTES[role].filter((_, i) => i % SHARDS === SHARD - 1)) {
    errors = [];
    await page.goto(server.url + route);
    await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => errors.push(`networkidle 10초 초과: ${[...inflight].map((r) => r.url().slice(0, 80)).join(", ")}`));
    await page.waitForTimeout(400);
    const name = `${role}${route.replace(/[/?=&]+/g, "_").replace(/_$/, "")}.png`;
    await page.screenshot({ path: path.join(OUT, name), fullPage: true, animations: "disabled", caret: "hide" });
    let diff = "";
    if (COMPARE) {
      const base = path.join(COMPARE, name);
      diff = !fs.existsSync(base) ? "기준 없음" : await pixelDiff(base, path.join(OUT, name));
    }
    if (CLICK) {
      for (const c of CLICK.split(" ;; ")) await page.locator(c).first().click({ button: arg("button", "left") });
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(Number(arg("wait", 300)));  // --wait ms: 누른 뒤 저장 등을 기다림
      await page.screenshot({ path: path.join(OUT, name.replace(".png", "_click.png")), fullPage: true, animations: "disabled" });
    }
    // --steps "click 셀렉터 ;; key Space ;; drag 셀렉터|dx|ms|hold ;; swipe 셀렉터|dx|dy|속도 ;; type 글 ;; wait ms ;; shot 이름 ;; pdf 이름 ;; js 식 ;; file 경로": 차례로. 움직이는 중간도 그대로 찍는다
    for (const step of (arg("steps") ?? "").split(" ;; ").filter(Boolean)) {
      const [, op, v = ""] = step.match(/^(\S+)\s*([\s\S]*)$/);
      if (op === "click") await page.locator(v).first().click();
      else if (op === "key") await page.keyboard.press(v);
      else if (op === "type") await page.keyboard.type(v);
      else if (op === "wait") await page.waitForTimeout(Number(v));
      else if (op === "shot") await page.screenshot({ path: path.join(OUT, `${v}.png`) });
      else if (op === "pdf") await page.pdf({ path: path.join(OUT, `${v}.pdf`), preferCSSPageSize: true, printBackground: true });
      else if (op === "js") console.log(v.slice(0, 60), "=>", JSON.stringify(await page.evaluate(v)));
      else if (op === "file") await page.evaluate(fs.readFileSync(v, "utf8")); // 화면 안에서 돌릴 코드 파일
      else if (op === "swipe") { // 진짜 손가락 밀기(--touch와 함께): 브라우저가 스크롤로 가로채는지까지 본다
        const [sel, dx, dy = "0", speed = "800"] = v.split("|"), b = await page.locator(sel).first().boundingBox();
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Input.synthesizeScrollGesture", { x: b.x + b.width / 2, y: b.y + b.height / 2, xDistance: Number(dx), yDistance: Number(dy), speed: Number(speed), gestureSourceType: "touch", preventFling: false });
      }
      else if (op === "up") await page.mouse.up();
      else if (op === "drag") {
        const [sel, dx, ms = "200", hold] = v.split("|"), b = await page.locator(sel).first().boundingBox();
        const x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y); await page.mouse.down();
        for (let i = 1; i <= 10; i++) { await page.mouse.move(x + (Number(dx) * i) / 10, y); await page.waitForTimeout(Number(ms) / 10); }
        if (!hold) await page.mouse.up();
      } else throw new Error(`모르는 단계: ${op}`);
    }
    report.push({ role, route, shot: name, errors: [...errors], diff });
  }
  await ctx.close();
}
await browser.close();
server.close();

let fail = 0;
for (const r of report) {
  const bad = r.error || r.errors?.length || r.diff;
  if (bad) fail++;
  console.log(`${bad ? "✗" : "✓"} ${r.role.padEnd(8)} ${r.route}${r.diff ? `  [${r.diff}]` : ""}${r.error ? `  ${r.error}` : ""}`);
  for (const e of r.errors ?? []) console.log(`    console: ${e.slice(0, 160)}`);
}
fs.writeFileSync(path.join(OUT, `report${ONLY_ROLE ? `-${ONLY_ROLE}` : ""}${SHARDS > 1 ? `-${SHARD}` : ""}.json`), JSON.stringify(report, null, 1));
console.log(`\n${report.length - fail}/${report.length} 통과 · 스크린샷 ${OUT}`);
process.exit(fail ? 1 : 0);
