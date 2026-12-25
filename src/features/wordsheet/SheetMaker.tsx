"use client";
import { ArrowLeft, Plus, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { to } from "@core";
import { Button, Chip, Field, Input, Select } from "@/components/ui";
import { LoadError } from "@ui";
import { N_EX, N_WORDS, createEngine, newCode, type Sheet } from "./engine";
import { renderSheets, dateLabel, dayRange } from "./render";
import { useBookWords, useSaveSheet, useSheetContext, type SheetRow } from "./api";

const LOGO = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/mpick-mark.png`;
type Kind = "class" | "retest";

/** 단어시험 하나의 시험지 만들기와 인쇄 (/print/words?test=) */
export function SheetMaker({ testId }: { testId: number }) {
  const ctx = useSheetContext(testId);
  const [bookId, setBookId] = useState<number | null>(null);
  const [from, setFrom] = useState(0);
  const [toDay, setToDay] = useState(0);
  const [only, setOnly] = useState<number[] | undefined>(undefined);
  const [short, setShort] = useState<number | null>(null);
  const [kind, setKind] = useState<Kind>("class");
  const [shown, setShown] = useState<Sheet | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const save = useSaveSheet(testId);

  // 처음: 반의 교재와 시험의 Day
  useEffect(() => {
    const c = ctx.data;
    if (!c || bookId !== null) return;
    setBookId(c.bookId);
    const ns = c.days.filter((d) => d.book_id === c.bookId).map((d) => d.n);
    if (ns.length) {
      const lo = Math.min(...ns), hi = Math.max(...ns);
      setFrom(lo); setToDay(hi);
      // 띄엄띄엄 고른 시험(Day 1, 3)은 고른 Day만 낸다
      if (new Set(ns).size < hi - lo + 1) setOnly([...new Set(ns)].sort((a, b) => a - b));
    }
    if (c.sheets[0]) setShown(c.sheets[0].sheet);
  }, [ctx.data, bookId]);

  const words = useBookWords(bookId);
  const engine = useMemo(() => (words.data?.length ? createEngine(words.data) : null), [words.data]);
  // 예문이 없는 교재는 단어 문항만 채우면 된다
  const FULL = N_WORDS + ((words.data ?? []).some((w) => w.ex.length) ? N_EX : 0);
  const maxDay = useMemo(() => Math.max(0, ...(words.data ?? []).map((w) => w.d)), [words.data]);
  useEffect(() => { if (root.current && shown) renderSheets(root.current, shown, LOGO); }, [shown]);

  if (ctx.isError) return <LoadError onRetry={() => void ctx.refetch()} />;
  const c = ctx.data;
  if (!c) return null;
  const book = c.books.find((b) => b.id === bookId);
  const ready = !!engine && from >= 1 && toDay >= from && toDay <= maxDay && !busy;

  const make = async () => {
    if (!engine || !book) return;
    setBusy(true); setErr(null);
    const exam = { date: c.test.date, from, to: toDay, ...(only ? { only } : {}) };
    const s: Sheet = { ...engine.make(exam, newCode()), className: c.className, book: book.title };
    const n = s.words.length + s.examples.length;
    setShort(n < FULL ? n : null);
    const e = await save(kind, book.id, s);
    setBusy(false);
    // 저장된 시험지만 보여 주고 인쇄한다(같은 코드로 다시 인쇄할 수 있어야 하므로)
    if (e) setErr(e); else setShown(s);
  };

  return (
    <div className="ws-root flex min-h-dvh bg-surface-200">
      <aside className="ws-noprint sticky top-0 flex h-dvh w-72 shrink-0 flex-col gap-5 overflow-y-auto border-r bg-background p-5">
        <Link href={to.class(c.test.class_id, { tab: "words" })} className="inline-flex items-center gap-1.5 text-sm text-foreground-light hover:text-foreground">
          <ArrowLeft size={14} />{c.className}
        </Link>
        <div className="text-lg font-medium text-foreground">{dateLabel(c.test.date)} 단어시험</div>
        <Field label="교재">
          <Select value={bookId ?? ""} onChange={(e) => setBookId(Number(e.target.value) || null)}>
            {bookId === null && <option value="">교재 선택</option>}
            {c.books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </Select>
        </Field>
        <Field label="Day" error={maxDay && toDay > maxDay ? `Day ${maxDay}까지` : undefined}>
          <span className="flex items-center gap-2">
            <Input type="number" min={1} value={from || ""} onChange={(e) => { setFrom(Number(e.target.value)); setOnly(undefined); }} className="w-20 tabular" />
            <span className="text-foreground-lighter">-</span>
            <Input type="number" min={1} value={toDay || ""} onChange={(e) => { setToDay(Number(e.target.value)); setOnly(undefined); }} className="w-20 tabular" />
          </span>
        </Field>
        <div className="flex gap-2">
          <Chip selected={kind === "class"} onClick={() => setKind("class")}>반</Chip>
          <Chip selected={kind === "retest"} onClick={() => setKind("retest")}>재시험</Chip>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" size="small" onClick={make} disabled={!ready} loading={busy || words.isLoading}><Plus />새로 만들기</Button>
          <Button size="small" onClick={() => window.print()} disabled={!shown} aria-label="인쇄"><Printer /></Button>
        </div>
        {only && <p className="tabular text-xs text-foreground-light">{dayRange({ from, to: toDay, only })}</p>}
        {short !== null && <p role="alert" className="tabular text-xs text-warning-600">{short}/{FULL}</p>}
        {err && <p role="alert" className="text-xs text-destructive-600">{err}</p>}
        {words.isError && <LoadError onRetry={() => void words.refetch()} />}
        <SheetList sheets={c.sheets} shown={shown} onPick={setShown} />
      </aside>
      <main className="ws-preview min-w-0 flex-1 overflow-x-auto p-6">
        <div ref={root} className="ws-sheets" />
      </main>
    </div>
  );
}

function SheetList({ sheets, shown, onPick }: { sheets: SheetRow[]; shown: Sheet | null; onPick: (s: Sheet) => void }) {
  if (!sheets.length) return null;
  return (
    <ul className="flex flex-col gap-1 border-t pt-4">
      {sheets.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => onPick(r.sheet)} aria-pressed={shown?.code === r.code}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-200 aria-pressed:bg-surface-300">
            <span className="tabular font-medium text-foreground">{r.code}</span>
            <span className="text-xs text-foreground-lighter">{r.kind === "retest" ? "재시험" : "반"}</span>
            <span className="tabular ml-auto text-xs text-foreground-lighter">{dayRange({ from: r.day_from, to: r.day_to })}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
