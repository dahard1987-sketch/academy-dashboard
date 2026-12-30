import { audioUrl, audioUrls, signAudio, voicesOf, type Dir, type VocabCard } from "@features/vocab";
import type { Example } from "./engine";
import { muted, prefs } from "./prefs";

// 발음 재생 한 곳. 휴대폰은 누르는 순간에 바로 틀어야 막히지 않으므로 주소와 파일을 미리 받아 둔다
const FRESH = 50 * 60_000; // 주소는 1시간짜리
const urls = new Map<string, { url: string; at: number }>();
const cued = new Map<string, { path: string; a: HTMLAudioElement }>(); // 카드마다 다음에 틀 소리 하나
let playing: HTMLAudioElement | null = null;
let turn = 0; // 주소를 기다리는 사이 다른 카드로 넘어갔으면 늦게 온 소리는 버린다

const last = new Map<string, string>(); // 카드마다 방금 들은 목소리
/** 받아 둔 주소 중 무작위 하나. 같은 목소리가 연달아 나오지 않게 방금 것은 뺀다 */
const pickVoice = (card: VocabCard) => {
  const ready = Object.values((card.audio as Record<string, string> | null) ?? {}).filter((p) => Date.now() - (urls.get(p)?.at ?? 0) < FRESH);
  const other = ready.filter((p) => p !== last.get(card.id));
  const from = other.length ? other : ready;
  return from[Math.floor(Math.random() * from.length)] as string | undefined;
};
/** 세트의 주소를 한 번에 받는다 */
export async function prepare(cards: VocabCard[]) {
  const need = cards.filter((c) => voicesOf(c).length && !pickVoice(c));
  if (!need.length) return;
  for (const [path, url] of await audioUrls(need)) urls.set(path, { url, at: Date.now() });
}
/** 곧 틀 소리를 미리 받는다(목소리는 여기서 무작위로 정해진다) */
export function cue(card?: VocabCard) {
  const path = card && !cued.has(card.id) ? pickVoice(card) : undefined;
  if (!card || !path) return;
  const a = new Audio(urls.get(path)!.url);
  a.preload = "auto";
  cued.set(card.id, { path, a });
  if (cued.size > 4) cued.delete(cued.keys().next().value!);
}
/** 지금 발음이나 문장이 나오는 중인가 */
export const speaking = () => !!playing && !playing.paused && !playing.ended;
export function hush() { turn++; playing?.pause(); }
/** 단어 발음. 재생이 시작되면 true. onEnd: 끝까지 나왔을 때(중간에 멈추면 안 부른다) */
export async function say(card: VocabCard, onEnd?: () => void) {
  if (!voicesOf(card).length) return false;
  hush();
  const mine = turn;
  cue(card);
  const next = cued.get(card.id);
  let a = next?.a;
  if (next) { cued.delete(card.id); last.set(card.id, next.path); }
  if (!a) { const url = await audioUrl(card); if (!url || mine !== turn) return false; a = new Audio(url); }
  playing = a;
  cue(card); // 다시 들을 때는 다른 목소리로
  if (onEnd) a.addEventListener("ended", () => { if (mine === turn) onEnd(); }, { once: true });
  return a.play().then(() => true, () => false);
}

/** 단어 발음이 끝나면 끝난다. 틀지 못하면 바로, 길어도 1.2초(기다리다 느려지지 않게) */
export const sayAll = (card: VocabCard) => new Promise<void>((done) => { setTimeout(done, 1200); void say(card, done).then((on) => { if (!on) done(); }); });

/** 넘겨서 새로 나온 카드 읽기. dir은 그 카드의 앞면: 한국어면 답이 들리므로 뒤집을 때만 */
export const announce = (card: VocabCard | undefined, dir: Dir) => { if (card && prefs().sound && dir === "en" && !muted()) void say(card); };

/** 예문 음성: 문제를 열 때 무작위 목소리 하나를 받아 두고, 맞히면 튼다 */
export async function cueSentence(e: Example) {
  const all = Object.values(e.audio ?? {}), path = all[Math.floor(Math.random() * all.length)];
  if (!path) return null;
  const url = (await signAudio([path])).get(path);
  if (!url) return null;
  const a = new Audio(url);
  a.preload = "auto";
  return a;
}
/** 끝까지 나오거나 멈추면 끝난다. 틀지 못하면 바로 */
export function playSentence(a: HTMLAudioElement) {
  hush();
  playing = a;
  return new Promise<void>((done) => {
    for (const k of ["ended", "pause", "error"]) a.addEventListener(k, () => done(), { once: true });
    setTimeout(done, 15_000); // 중간에 멈춰도 갇히지 않게
    a.play().catch(() => done());
  });
}
