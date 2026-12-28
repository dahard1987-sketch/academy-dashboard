import { audioUrl, audioUrls, voicesOf, type VocabCard } from "@features/vocab";

// 발음 재생 한 곳. 휴대폰은 누르는 순간에 바로 틀어야 막히지 않으므로 주소와 파일을 미리 받아 둔다
const FRESH = 50 * 60_000; // 주소는 1시간짜리
const urls = new Map<string, { url: string; at: number }>();
const cued = new Map<string, HTMLAudioElement>();
let playing: HTMLAudioElement | null = null;
let turn = 0; // 주소를 기다리는 사이 다른 카드로 넘어갔으면 늦게 온 소리는 버린다

const urlOf = (card: VocabCard) => {
  const paths = Object.values((card.audio as Record<string, string> | null) ?? {});
  const u = urls.get(paths[Math.floor(Math.random() * paths.length)] ?? "");
  return u && Date.now() - u.at < FRESH ? u.url : null;
};
/** 세트의 주소를 한 번에 받는다 */
export async function prepare(cards: VocabCard[]) {
  const need = cards.filter((c) => voicesOf(c).length && !urlOf(c));
  if (!need.length) return;
  for (const [path, url] of await audioUrls(need)) urls.set(path, { url, at: Date.now() });
}
/** 곧 나올 카드의 소리를 미리 받는다(목소리는 여기서 무작위로 정해진다) */
export function cue(card?: VocabCard) {
  const url = card && !cued.has(card.id) ? urlOf(card) : null;
  if (!card || !url) return;
  const a = new Audio(url);
  a.preload = "auto";
  cued.set(card.id, a);
  if (cued.size > 4) cued.delete(cued.keys().next().value!);
}
export function hush() { turn++; playing?.pause(); }
export async function say(card: VocabCard) {
  if (!voicesOf(card).length) return;
  hush();
  const mine = turn;
  cue(card);
  let a = cued.get(card.id);
  if (!a) { const url = await audioUrl(card); if (!url || mine !== turn) return; a = new Audio(url); }
  playing = a;
  a.currentTime = 0;
  await a.play().catch(() => undefined);
}
