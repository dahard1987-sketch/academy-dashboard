// 직원이 시험 없이 Day 하나를 학생 화면으로 해 보는 동안의 진도. 이 탭의 메모리에만 있고 서버에는 아무것도 남기지 않는다.
// 시험 번호 자리에 Day의 음수(trialOf)를 쓴다. 단계 규칙은 vocab_finish(017)와 같다
import type { CardState, Dir, Mode, Result, Run } from "./api";
import type { PathRun } from "./parts";
import type { Phase } from "./path";

export const trialOf = (day: number) => -day;
export const isTrial = (test: number) => test < 0;

type Trial = { state: Map<string, CardState>; phases: Phase[]; runs: Run[]; done: PathRun[]; stars: Set<string> };
const all = new Map<number, Trial>();
export const trial = (test: number) => { const t: Trial = all.get(test) ?? { state: new Map(), phases: [], runs: [], done: [], stars: new Set() }; all.set(test, t); return t; };
const mine = new Set<string>(); // 여기서 시작한 회차. 리셋으로 없어진 뒤에도 서버로 보내지 않게
const holding = (run: string) => {
  for (const t of all.values()) { const r = t.runs.find((x) => x.id === run); if (r) return { t, r }; }
  if (mine.has(run)) throw new Error("not_found");
  return null;
};
/** 화면을 떠나면 잊는다(같은 탭에서 다른 직원이 이어받지 않게) */
export const trialForget = (test: number) => { all.delete(test); };
export const trialStar = (test: number, card: string, on: boolean) => { const { stars } = trial(test); if (on) stars.add(card); else stars.delete(card); };

export function trialStart(id: string, test: number, mode: Mode, dir: Dir, cards: string[]): Run {
  const run: Run = { id, student_id: "", test_id: test, mode, dir, cards, state: {}, version: 0, started_at: new Date().toISOString(), finished_at: null, summary: null };
  mine.add(id);
  trial(test).runs.unshift(run);
  return run;
}
export function trialPhase(test: number, mode: Mode, dir: Dir, cards: string[]): Phase {
  const t = trial(test), old = t.phases.find((p) => p.mode === mode);
  if (old) { if (mode === "typing") old.targets = [...new Set([...old.targets, ...cards])]; return old; }
  const p: Phase = { test_id: test, mode, dir, targets: cards, solved: [], days: [-test], opened_at: new Date().toISOString() };
  t.phases.push(p);
  return p;
}
/** 여기 있는 회차가 아니면 null */
export function trialSave(run: string, state: object): number | null {
  const h = holding(run);
  if (!h) return null;
  h.r.state = state as Run["state"];
  return ++h.r.version;
}
export function trialFinish(run: string, results: Result[], summary: object): Run | null {
  const h = holding(run);
  if (!h) return null;
  const { t, r } = h;
  for (const x of results) {
    const s = t.state.get(x.card), lv = s?.level ?? 0, db = s?.debt ?? 0, clean = x.known && !x.hard, flash = r.mode === "flash";
    const gain = r.mode === "listen" && x.heard !== false ? 2 : 1;
    const level = x.hard ? Math.max(lv - 1, 0) : !clean ? lv : flash ? (db ? lv : Math.max(lv, 1)) : Math.min(lv + Math.max(gain - db, 0), 3);
    const debt = x.hard ? Math.min(db + 1, 2) : clean && !flash ? Math.max(db - gain, 0) : db;
    t.state.set(x.card, { card_id: x.card, status: level === 3 ? "known" : "learning", hard: !!s?.hard || x.hard, level, debt, last_at: new Date().toISOString() });
  }
  const known = new Set(results.filter((x) => x.known).map((x) => x.card));
  t.phases = t.phases.map((p) => (p.mode === r.mode && p.dir === r.dir ? { ...p, solved: p.targets.filter((id) => p.solved.includes(id) || known.has(id)) } : p));
  t.runs = t.runs.filter((x) => x !== r);
  const s = summary as Partial<PathRun>;
  if (s.path) t.done.push({ test_id: r.test_id, mode: r.mode, finished_at: new Date().toISOString(), path: s.path, missed: s.missed ?? null, solved: s.solved ?? null });
  return { ...r, finished_at: new Date().toISOString() };
}
/** 리셋, 모두 외움 */
export function trialProgress(test: number, kind: "reset" | "pass", cards: string[]) {
  if (kind === "reset") { all.delete(test); return; }
  const t = trial(test);
  for (const id of cards) t.state.set(id, { card_id: id, status: "known", hard: t.state.get(id)?.hard ?? false, level: 3, debt: 0, last_at: new Date().toISOString() });
  t.runs = [];
}
