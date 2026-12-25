"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Pin, X } from "lucide-react";
import type { StudentTab } from "@core";

// 학생 화면을 열고 5초 안에 같은 탭으로 옮기는 일이 3번 이어지면 그 탭으로 바로 열지 묻는다.
// 그 브라우저에만 탭 이름과 횟수를 남긴다(학생 정보는 남기지 않는다).
const KEY = "student-tab-habit";
type Habit = { last?: StudentTab; streak: number; declined: StudentTab[]; pref?: StudentTab };
const read = (): Habit => { try { return { streak: 0, declined: [], ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { streak: 0, declined: [] }; } };
const write = (h: Habit) => { try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* 저장 못 해도 화면은 그대로 */ } };

/** 열 때 정할 탭(주소에 탭이 없을 때만) */
export const preferredTab = (): StudentTab | undefined => (typeof window === "undefined" ? undefined : read().pref);

/**
 * opened: 주소에 탭 없이 열었고 자동으로 탭을 바꾸지 않았을 때 true.
 * pick(tab)은 사용자가 다른 탭으로 옮길 때 부른다. 처음 옮긴 것만, 5초 안일 때만 센다.
 */
export function useTabHabit(opened: boolean) {
  const start = useRef(Date.now());
  const counted = useRef(false);
  const [habit, setHabit] = useState<Habit>({ streak: 0, declined: [] });
  useEffect(() => setHabit(read()), []);
  // 5초 안에 탭을 옮기지 않은 방문은 연속을 끊는다
  useEffect(() => {
    if (!opened) return;
    const t = setTimeout(() => { if (!counted.current) { counted.current = true; const h = read(); if (h.streak) save({ ...h, streak: 0 }); } }, 5000);
    return () => clearTimeout(t);
  }, [opened]);
  const save = (h: Habit) => { write(h); setHabit(h); };
  const pick = (t: StudentTab) => {
    if (!opened || counted.current || Date.now() - start.current > 5000) return;
    counted.current = true;
    const h = read();
    save({ ...h, last: t, streak: h.last === t ? h.streak + 1 : 1 });
  };
  const offer = !habit.pref && habit.last && habit.streak >= 3 && !habit.declined.includes(habit.last) ? habit.last : undefined;
  return {
    pick, offer, pref: habit.pref,
    accept: () => save({ ...read(), pref: offer, streak: 0 }),
    decline: () => { const h = read(); save({ ...h, declined: [...h.declined, ...(offer ? [offer] : [])], streak: 0 }); },
    reset: () => save({ ...read(), pref: undefined, streak: 0 }),
  };
}

const chip = "inline-flex h-[26px] items-center gap-1 rounded-md border border-border-strong px-2 text-xs text-foreground-light hover:text-foreground";

/** 제안(✓ ✕)과 정해 둔 탭 표시(누르면 풀림) */
export function TabHabitBar({ habit, label }: { habit: ReturnType<typeof useTabHabit>; label: (t: StudentTab) => string }) {
  if (habit.offer) return (
    <span className="flex items-center gap-1">
      <span className={chip}><Pin size={13} />{label(habit.offer)}</span>
      <button className={chip} aria-label="바로 열기" onClick={habit.accept}><Check size={13} /></button>
      <button className={chip} aria-label="아니요" onClick={habit.decline}><X size={13} /></button>
    </span>
  );
  if (habit.pref) return <button className={chip} aria-label="바로 열기 풀기" onClick={habit.reset}><Pin size={13} className="text-brand-600" />{label(habit.pref)}</button>;
  return null;
}
