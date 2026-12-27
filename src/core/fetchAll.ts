const PAGE = 1000; // 서버가 한 번에 주는 최대 행 수

/** 끝까지 나눠 받는다. 조회에는 겹치지 않는 정렬이 있어야 한다 */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = data as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

type Failed = { error: { message: string } | null };
/** 조회 결과를 꺼낸다. 실패면 던진다 */
export function must<T>(r: { data: T | null } & Failed): T;
export function must<T>(r: { data: unknown } & Failed): T;
export function must(r: { data: unknown } & Failed) {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
