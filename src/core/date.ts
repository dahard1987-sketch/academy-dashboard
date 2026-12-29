import { useEffect, useState } from "react";

export const DAY_LABEL = ["일", "월", "화", "수", "목", "금", "토"];

/** 로컬 날짜 YYYY-MM-DD */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseISO = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const today = () => iso(new Date());
export const weekdayOf = (s: string) => parseISO(s).getDay();
export const mdLabel = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}(${DAY_LABEL[d.getDay()]})`; };
/** 주소로 들어온 값이 실제 있는 날짜인지 */
export const isDate = (d?: string | null): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && addDays(d, 0) === d;
/** DB에 저장된 시각(UTC)을 한국 날짜와 시각으로. 이미 날짜인 값에는 쓰지 않는다 */
export const kstDate = (ts: string) => new Date(ts).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
export const kstTime = (ts: string) => new Date(ts).toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" });
export const startOfWeek = (s: string) => addDays(s, -((weekdayOf(s) + 6) % 7)); // 월요일

/** 지금 보고 만들 계획표의 달: 이번 주 일요일이 든 달(12/29면 1월) */
export const planMonth = () => addDays(startOfWeek(today()), 6).slice(0, 7);

/** 시각 "HH:MM:SS" ↔ 분 */
export const hhmm = (t: string) => t.slice(0, 5);
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** 현재 시각(분). 1분마다 갱신 */
export function useNowMin() {
  const get = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const [m, setM] = useState(get);
  useEffect(() => { const t = setInterval(() => setM(get()), 60_000); return () => clearInterval(t); }, []);
  return m;
}
