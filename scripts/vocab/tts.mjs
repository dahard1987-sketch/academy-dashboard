// 단어 음성(Google Cloud TTS Neural2, 미국 남녀와 영국 남녀 4가지. 화면은 있는 것 중 무작위로 재생). 키는 .local/google-tts.env에만 둔다(화면, 저장소, 채팅에 쓰지 않는다).
//   PATH에 psql. node scripts/vocab/tts.mjs gen       로컬 DB 카드 중 파일 없는 것만 .local/vocab-audio/<id>/{us-m,us-f,uk-m,uk-f}.mp3로 만든다
//   node scripts/vocab/tts.mjs upload <supabase url>  만든 파일을 vocab-audio 버킷에 올리고 vocab_cards.audio를 채운다
//                                                     (.local/google-tts.env의 SUPABASE_SERVICE_ROLE_KEY 사용)
// 발음(pron.ipa)이 지정된 카드는 SSML phoneme으로 읽는다. 표시용 ~와 괄호는 읽지 않는다.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync(".local/google-tts.env", "utf8").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const VOICES = { "us-m": "en-US-Neural2-I", "us-f": "en-US-Neural2-H", "uk-m": "en-GB-Neural2-B", "uk-f": "en-GB-Neural2-C" };
const OUT = ".local/vocab-audio";
const psql = (sql) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "mpick", "-Atq", "-c", sql]).toString();

const spoken = (w) => w.replace(/~/g, " ").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const ssml = (word, ipa) => `<speak>${ipa ? `<phoneme alphabet="ipa" ph="${esc(ipa.replace(/[[\]/]/g, ""))}">${esc(spoken(word))}</phoneme>` : esc(spoken(word))}</speak>`;

async function gen() {
  if (!env.GOOGLE_TTS_API_KEY) throw new Error(".local/google-tts.env에 GOOGLE_TTS_API_KEY 없음");
  const cards = JSON.parse(psql("select coalesce(json_agg(json_build_object('id', id, 'word', word, 'ipa', pron->>'ipa')), '[]') from vocab_cards where active"));
  let made = 0;
  for (const c of cards) {
    for (const [v, name] of Object.entries(VOICES)) {
      const file = `${OUT}/${c.id}/${v}.mp3`;
      if (existsSync(file)) continue;
      const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${env.GOOGLE_TTS_API_KEY}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: { ssml: ssml(c.word, c.ipa) }, voice: { languageCode: name.slice(0, 5), name }, audioConfig: { audioEncoding: "MP3" } }),
      });
      if (!res.ok) throw new Error(`${c.id} ${v}: HTTP ${res.status}`);
      mkdirSync(`${OUT}/${c.id}`, { recursive: true });
      writeFileSync(file, Buffer.from((await res.json()).audioContent, "base64"));
      made++;
    }
  }
  console.log(`카드 ${cards.length}, 새 파일 ${made}`);
}

async function upload(url) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("사용법: upload <supabase url>, .local/google-tts.env에 SUPABASE_SERVICE_ROLE_KEY");
  const h = { apikey: key, authorization: `Bearer ${key}` };
  const ids = JSON.parse(psql("select coalesce(json_agg(id), '[]') from vocab_cards"));
  let n = 0;
  for (const id of ids) {
    const audio = {};
    for (const v of Object.keys(VOICES)) {
      const file = `${OUT}/${id}/${v}.mp3`;
      if (!existsSync(file)) continue;
      const res = await fetch(`${url}/storage/v1/object/vocab-audio/${id}/${v}.mp3`, { method: "POST", headers: { ...h, "content-type": "audio/mpeg", "x-upsert": "true" }, body: readFileSync(file) });
      if (!res.ok) throw new Error(`${id} ${v}: ${res.status}`);
      audio[v] = `${id}/${v}.mp3`;
    }
    if (!Object.keys(audio).length) continue;
    const res = await fetch(`${url}/rest/v1/vocab_cards?id=eq.${id}`, { method: "PATCH", headers: { ...h, "content-type": "application/json", prefer: "return=minimal" }, body: JSON.stringify({ audio }) });
    if (!res.ok) throw new Error(`${id} audio: ${res.status}`);
    n++;
  }
  console.log(`음성 연결 카드 ${n}`);
}

const [cmd, arg] = process.argv.slice(2);
await (cmd === "gen" ? gen() : cmd === "upload" ? upload(arg) : Promise.reject(new Error("gen | upload <url>")));
