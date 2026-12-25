import type { Tables } from "@core";

type Cls = Pick<Tables<"classes">, "program" | "days">;
const DAYS_NAME: Record<string, string> = { MWF: "월수금", TTH: "화목", MF: "월금" };

/** 반 선택 목록의 묶음: 초등은 요일별, 중등은 한 묶음. 정의되지 않은 요일 값도 빠뜨리지 않는다 */
export function groupClasses<T extends Cls>(list: T[]): { title: string; list: T[] }[] {
  const out = new Map<string, T[]>();
  for (const c of list) {
    const k = c.program === "middle" ? "중등" : `초등 ${DAYS_NAME[c.days] ?? c.days}`;
    out.set(k, [...(out.get(k) ?? []), c]);
  }
  const order = ["초등 월수금", "초등 화목", "초등 월금", "중등"];
  return [...out].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)).map(([title, l]) => ({ title, list: l }));
}
