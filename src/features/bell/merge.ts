// 종 설정 3방향 병합. 설정 전체가 한 행이라 서로 다른 교실을 고쳐도 부딪히므로, 항목 단위로 합친다.
import type { BellConfig } from "./types.ts";
import { validateConfig } from "./schedule.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
export type Prefer = "mine" | "theirs";
const isObj = (v: Any) => v !== null && typeof v === "object" && !Array.isArray(v);
const byId = (v: Any) => Array.isArray(v) && v.every((x) => isObj(x) && typeof x.Id === "string");

/** 키 순서와 undefined를 무시한 비교(DB의 jsonb는 키 순서를 바꾼다) */
export function same(a: Any, b: Any): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObj(a) && isObj(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
  return false;
}

/** 한쪽만 바꿨으면 그쪽, 둘 다 바꿨으면 더 안쪽을 본다. 삭제와 수정이 부딪히면 삭제, 같은 값을 다르게 바꿨으면 prefer */
function merge(base: Any, mine: Any, theirs: Any, prefer: Prefer, key = ""): Any {
  if (same(mine, base)) return theirs;
  if (same(theirs, base) || same(mine, theirs)) return mine;
  if (base !== undefined && (mine === undefined || theirs === undefined)) return undefined;
  if (key === "items" && Array.isArray(mine) && Array.isArray(theirs)) { // 교실에 배정한 수업: 집합
    const was = new Set(base ?? []), m = new Set(mine);
    return [...theirs.filter((x: Any) => m.has(x) || !was.has(x)), ...mine.filter((x: Any) => !was.has(x) && !theirs.includes(x))];
  }
  if (byId(mine) && byId(theirs)) {
    const find = (l: Any, id: string) => (l ?? []).find((x: Any) => x.Id === id);
    const out: Any[] = theirs.map((t: Any) => merge(find(base, t.Id), find(mine, t.Id), t, prefer)).filter((x: Any) => x !== undefined);
    mine.forEach((m: Any, i: number) => { // 내가 새로 넣은 것은 내 화면에서 앞에 있던 것 바로 뒤에
      if (find(base, m.Id) || find(theirs, m.Id)) return;
      const prev = i ? out.findIndex((x) => x.Id === mine[i - 1].Id) : -1;
      if (i && prev < 0) out.push(m); else out.splice(prev + 1, 0, m);
    });
    return out;
  }
  if (key === "Week" && Array.isArray(mine) && Array.isArray(theirs)) return mine.map((m, i) => merge(base?.[i], m, theirs[i], prefer));
  if (isObj(mine) && isObj(theirs)) {
    const out: Any = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge(base?.[k], mine[k], theirs[k], prefer, k);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return prefer === "mine" ? mine : theirs;
}

/** 지워진 수업을 가리키는 배정을 뺀다 */
function tidy(c: BellConfig): BellConfig {
  const ids = new Set(c.Presets.flatMap((p) => p.Items.map((i) => i.Id)));
  return { ...c, rooms: Object.fromEntries(Object.entries(c.rooms).map(([id, r]) => [id, r.items ? { ...r, items: r.items.filter((x) => ids.has(x)) } : r])) };
}
const valid = (c: BellConfig) => { try { validateConfig(c); return true; } catch { return false; } };

/** 내가 바꾼 것을 시각표 하나, 교실 하나 같은 단위로 나눈다. 앞의 것이 뒤의 것에 필요할 수 있어 순서가 있다 */
function units(base: BellConfig, mine: BellConfig): { name: string; only: BellConfig }[] {
  const out: { name: string; only: BellConfig }[] = [];
  const list = (key: "Presets" | "Overrides", label: string) => {
    const b: Any[] = base[key], m: Any[] = mine[key];
    for (const id of new Set([...m, ...b].map((x) => x.Id))) {
      const was = b.find((x) => x.Id === id), now = m.find((x) => x.Id === id);
      if (same(was, now)) continue;
      const next = !was ? [...b, now] : b.flatMap((x) => (x.Id !== id ? [x] : now ? [now] : []));
      out.push({ name: `${label} ${(now ?? was).Name}`, only: { ...base, [key]: next } });
    }
  };
  const map = (key: "rooms" | "deviceSettings", label: string) => {
    const b: Any = base[key], m: Any = mine[key];
    for (const id of new Set([...Object.keys(m), ...Object.keys(b)])) {
      if (same(b[id], m[id])) continue;
      const next = { ...b, [id]: m[id] };
      if (!m[id]) delete next[id];
      out.push({ name: `${label} ${(m[id] ?? b[id]).name || id}`, only: { ...base, [key]: next } });
    }
  };
  list("Presets", "시각표"); map("rooms", "교실"); map("deviceSettings", "기기"); list("Overrides", "예외 일정");
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  base.Week.forEach((w, i) => { if (w !== mine.Week[i]) out.push({ name: `${days[i]}요일`, only: { ...base, Week: base.Week.map((x, j) => (j === i ? mine.Week[i] : x)) } }); });
  if (!same(base.Settings, mine.Settings)) out.push({ name: "기본 예비종", only: { ...base, Settings: mine.Settings } });
  if (base.enabled !== mine.enabled) out.push({ name: "자동 타종", only: { ...base, enabled: mine.enabled } });
  if (base.volume !== mine.volume) out.push({ name: "전체 음량", only: { ...base, volume: mine.volume } });
  return out;
}

/** 합친 설정과, 서로 맞지 않아 넣지 못한 내 수정의 이름(예: 남이 지운 시각표를 요일에 지정) */
export function mergeConfig(base: BellConfig, mine: BellConfig, theirs: BellConfig, prefer: Prefer): { config: BellConfig; dropped: string[] } {
  const all = tidy(merge(base, mine, theirs, prefer));
  if (valid(all)) return { config: all, dropped: [] };
  let config = theirs;
  const dropped: string[] = [];
  for (const u of units(base, mine)) {
    const next = tidy(merge(base, u.only, config, prefer));
    if (valid(next)) config = next; else dropped.push(u.name);
  }
  return { config, dropped };
}
