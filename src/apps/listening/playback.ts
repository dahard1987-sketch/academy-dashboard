import { fetchAudio, heard, type Heard, type ListeningSet, type Token } from "@features/listening";
import { clip, type Clip } from "./wave";

/** 재생 상태. loop는 반복 중인 구간(단어 순서), q는 지금 문항 */
export type PlayState = { on: boolean; paused: boolean; q: number | null; loop: [number, number] | null; /** 음원을 받는 중 */ wait: boolean; failed: boolean };
export const IDLE: PlayState = { on: false, paused: false, q: null, loop: null, wait: false, failed: false };
const KEEP = 3; // 풀어 둔 소리는 문항 세 개까지만(한 문항이 수 MB)

/** 회차 하나의 재생기. 문항마다 음원을 따로 받아 풀고, 단어의 시간으로 구간을 잘라 튼다 */
export function createPlayer(set: ListeningSet, tokens: Token[], onState: (s: PlayState) => void, onWord: (i: number | null) => void) {
  const el = new Audio();
  const buffers = new Map<number, Promise<AudioBuffer>>();
  const byQ = set.script.map((_, q) => tokens.filter((t): t is Heard => t.q === q && heard(t)));
  let state = IDLE, now: (Clip & { q: number; loop: boolean; /** 첫 단어. 앞에 조금 붙인 소리에서 앞 단어가 켜지지 않게 */ word: number }) | null = null, url = "", turn = 0, frame = 0, word: number | null = null, rate = 1;

  const put = (s: Partial<PlayState>) => { state = { ...state, ...s }; onState(state); };
  const mark = (i: number | null) => { if (i !== word) { word = i; onWord(i); } };
  const load = (q: number) => {
    let p = buffers.get(q);
    if (!p) {
      p = fetchAudio(`${set.audio}/${set.script[q].audio}`).then((b) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b));
      p.catch(() => buffers.delete(q)); // 다음에 누르면 다시 받는다
    }
    buffers.delete(q); buffers.set(q, p); // 최근 것이 뒤로
    while (buffers.size > KEEP) buffers.delete(buffers.keys().next().value!);
    return p;
  };
  const drop = () => {
    cancelAnimationFrame(frame);
    now = null;
    el.pause(); el.removeAttribute("src"); el.load();
    if (url) URL.revokeObjectURL(url);
    url = "";
    mark(null);
  };
  const tick = () => {
    if (!now || el.paused) return;
    const at = Math.max(now.word, now.from + (now.loop ? el.currentTime % now.cycle : el.currentTime));
    mark(byQ[now.q].findLast((t) => t.from <= at && at < t.to)?.i ?? null);
    frame = requestAnimationFrame(tick);
  };
  const start = async (q: number, first: Heard | undefined, last: Heard | undefined, max = Infinity) => {
    const mine = ++turn;
    drop(); mark(first?.i ?? null); // 받는 동안에도 누른 단어가 보이게
    put({ on: true, paused: false, q, loop: first && last ? [first.i, last.i] : null, wait: true, failed: false });
    try {
      const b = await load(q);
      if (mine !== turn) return;
      // 앞 단어의 끝소리가 섞이지 않을 만큼만 앞에서 시작하고, 다음 단어가 시작되기 전에 멈춘다
      const lead = first ? Math.min(0.028, 0.009 + (first.to - first.from) * 0.07) : 0;
      const after = last ? byQ[q][byQ[q].indexOf(last) + 1]?.from ?? Infinity : undefined;
      const c = clip(b, first ? first.from - lead : set.script[q].from, last ? Math.min(last.to + 0.005, after!) : set.script[q].to ?? undefined, { head: lead, tail: last ? 0.004 : 0 }, !!last);
      now = { ...c, q, loop: !!last, word: first?.from ?? 0 };
      url = URL.createObjectURL(c.blob);
      el.src = url; el.loop = !!last; el.defaultPlaybackRate = el.playbackRate = Math.min(rate, max);
      await el.play();
      if (mine === turn && !last && q + 1 < byQ.length) load(q + 1).catch(() => undefined); // 이어 들을 문항을 미리
    } catch (e) {
      if (mine !== turn || (e as Error).name === "AbortError") return;
      if ((e as Error).name === "NotAllowedError" && now) { put({ paused: true, wait: false }); return; } // 휴대폰이 막으면 준비해 둔 채 멈춘다. 다시 누르면 바로 나온다
      drop(); put({ ...IDLE, failed: true });
    }
  };
  const stop = () => { turn++; drop(); put(IDLE); };
  el.addEventListener("play", () => { if (now) { put({ paused: false, wait: false }); cancelAnimationFrame(frame); tick(); } });
  el.addEventListener("pause", () => { if (now && !el.ended) put({ paused: true }); });
  el.addEventListener("ended", () => { if (!now) return; if (now.q + 1 < byQ.length) void start(now.q + 1, undefined, undefined); else stop(); });

  return {
    /** 이 단어부터 끝까지(다음 문항으로 이어진다) */
    from: (t: Heard) => void start(t.q, t, undefined),
    /** 이 문항을 안내부터 */
    question: (q: number) => void start(q, undefined, undefined),
    /** 두 단어 사이를 되풀이. max는 이번만의 가장 빠른 속도 */
    loop: (a: Heard, b: Heard, max?: number) => { const [x, y] = a.i <= b.i ? [a, b] : [b, a]; void start(x.q, x, y, max); },
    toggle: () => { if (!now) stop(); else if (el.paused) void el.play().catch((e: Error) => { if (now && e.name !== "AbortError" && e.name !== "NotAllowedError") { drop(); put({ ...IDLE, failed: true }); } }); else el.pause(); },
    speed: (r: number) => { rate = r; el.defaultPlaybackRate = r; el.playbackRate = r; },
    preload: (q: number) => { load(q).catch(() => undefined); },
    stop,
    destroy: () => { turn++; drop(); buffers.clear(); },
  };
}
export type Player = ReturnType<typeof createPlayer>;
