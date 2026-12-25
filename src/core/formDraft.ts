"use client";
import { dropDraft, getDraft, holdDraft, useDrafts } from "./drafts";
import type { InsertResult, Sent } from "./insertOnce";

type Held<F> = { f: F; sent?: Sent };

/** 저장 버튼이 있는 추가 폼. 다른 탭에 다녀와도 입력이 남고, 보내는 동안 잠기고, 실패하면 그대로 남는다 */
export function useFormDraft<F extends object>(key: string, empty: F, send: (f: F, sent?: Sent) => Promise<InsertResult>) {
  const d = useDrafts()<Held<F>>(key);
  const set = (p: Partial<F>) => {
    const cur = getDraft<Held<F>>(key);
    if (!cur?.saving) holdDraft(key, { f: { ...(cur?.patch.f ?? empty), ...p }, sent: cur?.patch.sent });
  };
  const submit = async () => {
    const cur = getDraft<Held<F>>(key);
    if (cur?.saving) return false;
    const held = cur?.patch ?? { f: empty };
    holdDraft(key, held, { saving: true });
    let r: InsertResult;
    try { r = await send(held.f, held.sent); }
    catch (e) { r = { error: (e as Error).message || "저장 실패", sent: held.sent } as InsertResult; } // 던져도 잠금이 풀리게
    if (getDraft(key)?.patch !== held) return false; // 그 사이 계정이 바뀌었으면 새 초안을 건드리지 않는다
    if (r.error) { holdDraft(key, { f: held.f, sent: r.sent }, { saving: false, error: r.error }); return false; }
    dropDraft(key);
    return true;
  };
  return { form: d?.patch.f ?? empty, held: !!d, saving: !!d?.saving, error: d?.error, set, submit, drop: () => dropDraft(key) };
}
