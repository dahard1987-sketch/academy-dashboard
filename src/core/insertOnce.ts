type Err = { message: string; code?: string } | null;
type Res = PromiseLike<{ data?: unknown; error: Err }>;
/** 보냈지만 저장됐는지 확인하지 못한 추가. 다시 저장할 때 이 시각으로 먼저 대조한다 */
export type Sent = { rows: object[]; at: string };
export type InsertResult = { error?: string; sent?: Sent };

const ALREADY = "고치기 전 내용이 이미 저장됨";
const PARTIAL = "저장된 내용이 다름, 목록 확인 필요";
const same = (row: object, db: object) => Object.entries(row).every(([k, v]) => JSON.stringify(v ?? null) === JSON.stringify((db as Record<string, unknown>)[k] ?? null));

/**
 * 추가(insert)를 한 번만 남긴다. 연결이 끊기면 브라우저가 같은 요청을 스스로 다시 보내 두 번 들어가기도 한다.
 * 제출 시각(at)을 먼저 정해 보내고, 저장 뒤 같은 시각의 행을 대조해 똑같은 행만 지운다.
 * 그 사이 기록이 달린 행(used)은 지우지 않고, 둘 이상이면 멈춘다. 대조하지 못하면 sent를 돌려준다.
 */
export async function insertOnce(rows: object[], sent: Sent | undefined, db: { find: (at: string) => Res; insert: (rows: object[], at: string) => Res; remove: (ids: number[]) => Res; used: (row: never) => boolean }): Promise<InsertResult> {
  const landed = async (s: Sent): Promise<"all" | "none" | "mixed"> => {
    const r = await db.find(s.at);
    if (r.error) throw new Error(r.error.message);
    const found = (r.data as ({ id: number } & object)[]).sort((a, b) => a.id - b.id);
    if (!found.length) return "none";
    const groups = s.rows.map((row) => found.filter((f) => same(row, f)).sort((a, b) => Number(db.used(b as never)) - Number(db.used(a as never))));
    if (groups.some((g) => !g.length || (g[1] && db.used(g[1] as never))) || groups.flat().length !== found.length) return "mixed";
    const extra = groups.flatMap((g) => g.slice(1).map((f) => f.id));
    if (extra.length) {
      const d = await db.remove(extra);
      if (d.error) throw new Error(d.error.message);
    }
    return "all";
  };
  let unsure = sent;
  try {
    if (sent) {
      const state = await landed(sent);
      if (state === "mixed") return { error: PARTIAL, sent };
      if (state === "all") return JSON.stringify(sent.rows) === JSON.stringify(rows) ? {} : { error: ALREADY };
    }
    const next = { rows, at: sent?.at ?? new Date().toISOString() };
    unsure = next;
    const { error } = await db.insert(rows, next.at);
    if (error) return { error: error.message, sent: error.code ? undefined : next }; // 오류 코드가 없으면 응답을 못 받은 것
    const state = await landed(next);
    return state === "all" ? {} : { error: PARTIAL, sent: next };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e), sent: unsure };
  }
}
