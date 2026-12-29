// 단어 음성(Google Cloud TTS Neural2, 미국 남녀와 영국 남녀 4가지. 화면은 있는 것 중 무작위로 재생). 키는 .local/google-tts.env에만 둔다(화면, 저장소, 채팅에 쓰지 않는다).
//   GOOGLE_TTS_API_KEY, SUPABASE_SERVICE_ROLE_KEY (sb_secret_ 키)
//   node scripts/vocab/tts.mjs gen <supabase url> [--count]  그 DB의 카드 중 파일 없는 것만 .local/vocab-audio/<읽는 내용 해시>-<목소리>.mp3로 만든다
//   node scripts/vocab/tts.mjs upload <supabase url>  음성이 아직 연결되지 않은 카드의 파일을 vocab-audio 버킷에 올리고 vocab_cards.audio를 채운다
//   node scripts/vocab/tts.mjs gen-ex | upload-ex <supabase url>  예문도 같은 방식으로(숨기지 않은 단어장만). 주소는 vocab_cards.examples[].audio. 예문을 고치면 그 예문의 audio는 사라지므로 다시 돌린다
// 카드 번호는 DB마다 달라서 늘 올릴 DB의 목록을 읽는다. 같은 단어는 한 번만 만든다. 둘 다 멈추면 다시 돌려 이어서 한다.
// 읽는 법이 둘 이상인 단어는 heteronyms.mjs, 그 밖에 pron.ipa가 있으면 미국 목소리만 그 발음을 쓴다. 표시용 ~와 괄호는 읽지 않고, to-v는 to, 가운데 ...는 쉼으로 읽는다.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { heteronym } from "./heteronyms.mjs";

const env = Object.fromEntries(readFileSync(".local/google-tts.env", "utf8").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const VOICES = { "us-m": "en-US-Neural2-I", "us-f": "en-US-Neural2-H", "uk-m": "en-GB-Neural2-B", "uk-f": "en-GB-Neural2-C" };
const OUT = ".local/vocab-audio";
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const auth = { apikey: key, authorization: `Bearer ${key}` };

const spoken = (w) => w.replace(/\u2019/g, "'").replace(/\bto-v\b/g, "to").replace(/^\s*(\.{3}|~)|(\.{3}|~)\s*$/g, " ").replace(/\s*\.{3}\s*/g, ", ").replace(/~/g, " ").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s*\/\s*/g, ", ").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const letters = (s) => s.replace(/\b[AB]\b/g, '<say-as interpret-as="characters">$&</say-as>');
function ssml(card, voice) {
  const text = spoken(card.word), uk = voice.startsWith("uk");
  const ipa = heteronym(text, card.meaning)?.[uk ? 1 : 0] ?? (uk ? null : card.pron?.ipa?.replace(/[[\]/()]/g, ""));
  // be used to-v(...하는 데 사용되다)의 used는 z 소리
  if (/^be used to-v$/.test(card.word)) return `<speak>be <phoneme alphabet="ipa" ph="${uk ? "ˈjuːzd" : "ˈjuzd"}">used</phoneme> to</speak>`;
  return `<speak>${ipa ? `<phoneme alphabet="ipa" ph="${esc(ipa)}">${esc(text)}</phoneme>` : letters(esc(text))}</speak>`;
}
const fileOf = (card, voice) => `${OUT}/${createHash("sha256").update(ssml(card, voice)).digest("hex").slice(0, 16)}-${voice}.mp3`;

async function request(what, url, init) {
  for (let n = 1; ; n++) {
    const res = await fetch(url, init).catch((e) => ({ ok: false, status: e.cause?.code ?? "연결 끊김" }));
    if (res.ok) return res;
    if (n === 5 || (typeof res.status === "number" && res.status < 500 && res.status !== 429)) throw new Error(`${what}: ${res.status}`);
    await new Promise((r) => setTimeout(r, res.status === 429 ? 20_000 : 2000 * n));
  }
}

async function pool(items, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) await work(items[next++]); }));
}

async function cards(url, filter = "") {
  const all = [];
  for (;;) {
    const page = await (await request("카드 목록", `${url}/rest/v1/vocab_cards?select=id,word,meaning,pron&active=is.true${filter}&order=id&limit=1000&offset=${all.length}`, { headers: auth })).json();
    all.push(...page);
    if (page.length < 1000) return all;
  }
}

/** 구글 한도(분당 1000번) 아래로: 85ms에 하나씩 */
let slot = 0;
const turn = () => { slot = Math.max(slot + 85, Date.now()); return new Promise((r) => setTimeout(r, slot - Date.now())); };

async function gen(url) {
  if (!env.GOOGLE_TTS_API_KEY) throw new Error(".local/google-tts.env에 GOOGLE_TTS_API_KEY 없음");
  mkdirSync(OUT, { recursive: true });
  const list = await cards(url), jobs = new Map();
  for (const c of list) for (const v of Object.keys(VOICES)) if (!existsSync(fileOf(c, v))) jobs.set(fileOf(c, v), [c, v]);
  const chars = [...jobs.values()].reduce((a, [c, v]) => a + ssml(c, v).length, 0);
  console.log(`새 파일 ${jobs.size}, 글자 ${chars}`);
  if (process.argv[4] === "--count") return;
  if (chars > 300_000) throw new Error("단어 음성치고 너무 많아 멈춘다");
  await pool([...jobs], 4, async ([file, [c, v]]) => {
    await turn();
    const res = await request(`${c.word} ${v}`, "https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { ssml: ssml(c, v) }, voice: { languageCode: VOICES[v].slice(0, 5), name: VOICES[v] }, audioConfig: { audioEncoding: "MP3" } }),
    });
    writeFileSync(file, Buffer.from((await res.json()).audioContent, "base64"));
  });
  console.log(`카드 ${list.length}, 새 파일 ${jobs.size}`);
}

async function upload(url) {
  const list = await cards(url, "&audio=is.null");
  const missing = list.filter((c) => Object.keys(VOICES).some((v) => !existsSync(fileOf(c, v))));
  if (missing.length) throw new Error(`음성 파일이 없는 카드 ${missing.length}. gen을 먼저 돌린다`);
  await pool(list, 6, async (c) => {
    const audio = {};
    for (const v of Object.keys(VOICES)) {
      audio[v] = `${c.id}/${v}.mp3`;
      await request(`${c.word} ${v}`, `${url}/storage/v1/object/vocab-audio/${audio[v]}`, { method: "POST", headers: { ...auth, "content-type": "audio/mpeg", "x-upsert": "true" }, body: readFileSync(fileOf(c, v)) });
    }
    await request(`${c.word} 연결`, `${url}/rest/v1/vocab_cards?id=eq.${c.id}`, { method: "PATCH", headers: { ...auth, "content-type": "application/json", prefer: "return=minimal" }, body: JSON.stringify({ audio }) });
  });
  console.log(`음성 연결 카드 ${list.length}`);
}

// --- 예문: 태그 없이 글자만 보낸다. 풀이에 나오는 것(굵은 말이 있고 4단어 이상, engine.ts의 examplesOf)만
const textOf = (e) => e.en.map((s) => s[1]).join("").replace(/\s+/g, " ").trim();
const asked = (e) => e.en.some((s) => s[0]) && e.en.map((s) => s[1]).join(" ").trim().split(/\s+/).length >= 4;
const nameOf = (e, v) => `s-${createHash("sha256").update(textOf(e)).digest("hex").slice(0, 16)}-${v}.mp3`;
async function sentences(url) {
  const all = [];
  for (;;) {
    const page = await (await request("예문 목록", `${url}/rest/v1/vocab_cards?select=id,word,examples,vocab_days!inner(vocab_books!inner(hidden))&vocab_days.vocab_books.hidden=is.false&active=is.true&examples=not.is.null&order=id&limit=1000&offset=${all.length}`, { headers: auth })).json();
    all.push(...page);
    if (page.length < 1000) return all.filter((c) => c.examples.some((e) => asked(e) && !e.audio));
  }
}
async function genEx(url) {
  mkdirSync(OUT, { recursive: true });
  const jobs = new Map();
  for (const c of await sentences(url)) for (const e of c.examples) if (asked(e) && !e.audio) for (const v of Object.keys(VOICES)) if (!existsSync(`${OUT}/${nameOf(e, v)}`)) jobs.set(nameOf(e, v), [e, v]);
  const chars = [...jobs.values()].reduce((a, [e]) => a + textOf(e).length, 0);
  console.log(`새 파일 ${jobs.size}, 글자 ${chars}`);
  if (process.argv[4] === "--count") return;
  if (!env.GOOGLE_TTS_API_KEY) throw new Error(".local/google-tts.env에 GOOGLE_TTS_API_KEY 없음");
  if (chars > 600_000) throw new Error("한 달 무료 한도(100만 자)를 넘을 수 있어 멈춘다");
  await pool([...jobs], 8, async ([file, [e, v]]) => {
    await turn();
    const res = await request(file, "https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { text: textOf(e) }, voice: { languageCode: VOICES[v].slice(0, 5), name: VOICES[v] }, audioConfig: { audioEncoding: "MP3" } }),
    });
    writeFileSync(`${OUT}/${file}`, Buffer.from((await res.json()).audioContent, "base64"));
  });
}
async function uploadEx(url) {
  const list = await sentences(url);
  await pool(list, 8, async (c) => {
    for (const e of c.examples) {
      if (!asked(e) || e.audio) continue;
      const audio = {};
      for (const v of Object.keys(VOICES)) {
        audio[v] = `${c.id}/${nameOf(e, v)}`;
        await request(`${c.word} ${v}`, `${url}/storage/v1/object/vocab-audio/${audio[v]}`, { method: "POST", headers: { ...auth, "content-type": "audio/mpeg", "x-upsert": "true" }, body: readFileSync(`${OUT}/${nameOf(e, v)}`) });
      }
      e.audio = audio;
    }
    await request(`${c.word} 연결`, `${url}/rest/v1/vocab_cards?id=eq.${c.id}`, { method: "PATCH", headers: { ...auth, "content-type": "application/json", prefer: "return=minimal" }, body: JSON.stringify({ examples: c.examples }) });
  });
  console.log(`예문 음성 연결 카드 ${list.length}`);
}

const [cmd, url] = process.argv.slice(2), run = { gen, upload, "gen-ex": genEx, "upload-ex": uploadEx }[cmd];
if (!run || !url || !key) throw new Error("사용법: gen | upload | gen-ex | upload-ex <supabase url>, .local/google-tts.env에 키 2개");
await run(url);
