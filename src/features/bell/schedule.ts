// 종 시간표 계산. server.py의 make_plan / device_plan / validate와 같은 결과를 냅니다(bell-schedule.test.js에서 대조).
// 외부 의존성이 없어 브라우저와 Node(로컬 서버 중계, 시험)에서 그대로 씁니다.
import type { BellConfig, BellItem, BellPreset, BellRoom, DevicePlan } from "./types.ts";
export const PLAN_LIMIT = 8000;  // 펌웨어 schedule.h의 PLAN_LIMIT과 같아야 합니다.
export const SOUND_IDS = [...Array.from({length: 16}, (_, i) => `CHIME${i}`), 'PREVOICE'];
const fail = (msg: string): never => { throw new RangeError(msg); };
const code = (id: string) => id === 'PREVOICE' ? 16 : Number(id.slice(5));
// 파이썬 round()와 같은 반올림(정확히 .5면 짝수). Math.round를 쓰면 음량이 1씩 달라집니다.
const round = (x: number) => { const f = Math.floor(x), d = x - f; return d > .5 || (d === .5 && f % 2) ? f + 1 : f; };
const daynum = (s: string) => Math.round(Date.parse(s.slice(0, 10) + 'T00:00:00Z') / 86400000);

export function crc32(text: string): string {
  let c = ~0;
  for (const b of new TextEncoder().encode(text)) { c ^= b; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); }
  return (~c >>> 0).toString(16).padStart(8, '0');
}

// 우선순위: 배정 수업 > 시작/끝종 > 큰 음량 > 낮은 소리 번호
const higher = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };

/** 교실 하나의 반복 시간표와 모든 날짜 예외를 기기용 문자열(P1;W:…;O:…;S:…)로 만듭니다. */
export function makePlan(d: BellConfig, room: Partial<BellRoom> = {}): string {
  const cap = Math.min(d.volume, room.volume ?? 128), st = d.Settings;
  const assigned = (i: BellItem) => (room.mode ?? 'all') !== 'selected' || (room.items ?? []).includes(i.Id);
  const schedule = (p: BellPreset) => {
    const merged = new Map<number, { rank: number[]; v: number; ch: number }>();
    const add = (i: BellItem, m: number, role: string, v: number, ch: number) => {
      const own = assigned(i);
      if (!own) v = room.idle === 'quiet' ? Math.min(v, room.quiet ?? 8) : 0;
      if (!v) return;
      const rank = [+own, +(role !== 'pre'), v, -ch], old = merged.get(m);
      if (!old || higher(rank, old.rank)) merged.set(m, {rank, v, ch});  // 같은 분에는 한 번만 울립니다.
    };
    for (const i of p.Items) {
      if (i.Kind === 'Class' && i.PreMode !== 'None' && (room.preEnabled ?? true)) {
        const def = i.PreMode === 'Default', lead = room.preLead || (def ? st.DefaultPreMinutes : i.PreMinutes), m = i.Start - lead;
        if (lead > 0) {
          const busy = p.Items.some((j: BellItem) => j.Id !== i.Id && j.Kind === 'Class' && assigned(j) && j.Start <= m && m < j.End);
          const free = room.preFreeSound ?? 'inherit', fv = room.preFreeVolume ?? -1;
          if (busy) add(i, m, 'pre', Math.min(cap, room.preBusyVolume ?? 24), code(room.preBusySound ?? 'CHIME0'));
          else add(i, m, 'pre', fv >= 0 ? Math.min(cap, fv) : round(cap * (def ? st.DefaultPreVolume : i.PreVolume) / 100), code(free === 'inherit' ? (def ? st.DefaultPreSound : i.PreSound) : free));
        }
      }
      add(i, i.Start, 'start', round(cap * i.StartVolume / 100), code(i.StartSound));
      if (i.Kind === 'Class' && i.EndEnabled) add(i, i.End, 'end', round(cap * i.EndVolume / 100), code(i.EndSound));
    }
    return [...merged].sort((a, b) => a[0] - b[0]).map(([m, x]) => `${m}:${x.v}:${x.ch}`).join(',');
  };
  const tables = [""], index = new Map<string | null, number>([[null, 0]]);  // 0번은 종 없는 날
  for (const p of d.Presets) {
    const row = schedule(p);
    if (!tables.includes(row)) tables.push(row);
    index.set(p.Id, tables.indexOf(row));
  }
  // 겹치는 예외는 시작일이 늦은 것이 먼저입니다.
  const overrides = [...d.Overrides].sort((a, b) => daynum(b.From) - daynum(a.From));
  const plan = `P1;W:${d.Week.map(x => index.get(x)).join(',')};O:${overrides.map(o => `${daynum(o.From)}:${daynum(o.To)}:${index.get(o.PresetId)}`).join(',')};${tables.map(t => 'S:' + t).join(';')}`;
  if (plan.length > PLAN_LIMIT) fail('기기 저장 한도(8KB)를 초과했습니다. 프리셋/예외 일정을 줄여 주세요.');
  return plan;
}

/** 기기 하나에 적용할 값. 교실에 배정되지 않은 기기는 절대 자동 타종하지 않습니다. */
export function devicePlan(d: BellConfig, deviceId: string): DevicePlan {
  const roomId = d.deviceSettings[deviceId]?.roomId, room = roomId ? d.rooms[roomId] : undefined;
  const used: Partial<BellRoom> = room ?? {mode: 'selected', items: [], idle: 'mute'}, plan = makePlan(d, used);
  return {enabled: Boolean(d.enabled && room && (room.enabled ?? true)), volume: Math.min(d.volume, used.volume ?? 128), plan, crc: crc32(plan)};
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;  // 검사 전 입력은 형식을 모름

/** 저장 전 검사. 문제가 있으면 RangeError(한국어 안내)를 던집니다. Version 6 형식만 받습니다. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function validateConfig(d: Any): BellConfig {
  const num = (v: Any, lo: number, hi: number) => Number.isInteger(v) && v >= lo && v <= hi, bool = (v: unknown) => typeof v === 'boolean', text = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  const req = (ok: unknown, msg: string) => ok || fail(msg), date = (s: unknown) => typeof s === 'string' && /^\d{4}-\d\d-\d\d/.test(s) && new Date(s.slice(0, 10) + 'T00:00:00Z').toJSON()?.slice(0, 10) === s.slice(0, 10);
  req(d && d.Version === 6 && Array.isArray(d.Presets) && Array.isArray(d.Week) && Array.isArray(d.Overrides) && d.Settings && d.rooms && d.deviceSettings, '종 설정 형식 오류');
  req(bool(d.enabled) && num(d.volume, 0, 128), '전체 음량 또는 활성화 오류');
  req(d.Presets.length <= 100, '프리셋 최대 100개');
  const ids = d.Presets.map((p: Any) => p.Id), valid = new Set([...ids, null]);
  req(ids.every(text) && new Set(ids).size === ids.length, '중복 프리셋 ID');
  req(d.Week.length === 7 && d.Week.every((x: Any) => valid.has(x)), '요일 설정 오류');
  const items = d.Presets.flatMap((p: Any) => p.Items), itemIds = items.map((i: Any) => i.Id);
  req(itemIds.every(text) && new Set(itemIds).size === itemIds.length, '수업 ID 오류 또는 중복');
  for (const p of d.Presets) { req(text(p.Name), '프리셋 이름 필요'); req(p.Items.length <= 24, '프리셋당 최대 24개 수업/단일종'); }
  for (const i of items) {
    req(text(i.Name) && num(i.Start, 0, 1439) && num(i.End, 0, 1439), '수업 이름/시간 오류');
    req(i.Kind === 'Single' || (i.Kind === 'Class' && i.End > i.Start), '종료는 시작 이후여야 합니다');
    req(['None', 'Default', 'Custom'].includes(i.PreMode) && num(i.PreMinutes, 0, 120), '예비종 오류');
    req(['PreVolume', 'StartVolume', 'EndVolume'].every((k: string) => num(i[k], 0, 100)), '종 음량 오류');
    req(SOUND_IDS.includes(i.PreSound) && [i.StartSound, i.EndSound].every((s: Any) => SOUND_IDS.includes(s) && s !== 'PREVOICE'), '종소리 오류');
  }
  for (const o of d.Overrides) req(date(o.From) && date(o.To) && o.From.slice(0, 10) <= o.To.slice(0, 10) && valid.has(o.PresetId), '예외 기간 오류');
  const s = d.Settings;
  req(num(s.DefaultPreMinutes, 0, 120) && num(s.DefaultPreVolume, 0, 100) && SOUND_IDS.includes(s.DefaultPreSound), '기본 예비종 설정 오류');
  for (const [id, x] of Object.entries(d.deviceSettings as Record<string, Any>)) req(/^[A-F0-9]{12}$/.test(id) && typeof x.name === 'string' && (x.roomId === null || Object.hasOwn(d.rooms, x.roomId)), '기기 배정 오류');
  for (const [id, x] of Object.entries(d.rooms as Record<string, Any>)) {
    req(/^[a-zA-Z0-9_]+$/.test(id) && text(x.name) && bool(x.enabled) && num(x.volume, 0, 128), '교실 설정 오류');
    req(['all', 'selected'].includes(x.mode ?? 'all') && ['mute', 'quiet'].includes(x.idle ?? 'mute') && num(x.quiet ?? 8, 0, 32), '교실 타종 정책 오류');
    req(bool(x.link ?? false), '교실 시간표 연계 설정 오류');
    req(bool(x.preEnabled ?? true) && num(x.preLead ?? 0, 0, 120) && num(x.preFreeVolume ?? -1, -1, 128) && num(x.preBusyVolume ?? 24, 0, 128), '교실 예비종 설정 오류');
    req(['inherit', ...SOUND_IDS].includes(x.preFreeSound ?? 'inherit') && SOUND_IDS.slice(0, 16).includes(x.preBusySound ?? 'CHIME0'), '교실 예비종 음원 오류');
    req(Array.isArray(x.items ?? []) && (x.items ?? []).every((i: Any) => typeof i === 'string'), '교실 수업 배정 오류');
  }
  for (const room of [{}, ...Object.values(d.rooms as Record<string, Any>)]) makePlan(d, room);
  return d;
}
