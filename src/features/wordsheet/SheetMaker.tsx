"use client";
import { ArrowLeft, Plus, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { to } from "@core";
import { useClassStudents } from "@entities/class";
import { BackLink, Button, Chip, EmptyState, Field, Input, Select, buttonClass, LoadError } from "@ui";
import { N_EX, N_WORDS, createEngine, newCode, sheetSize, type Sheet } from "./engine";
import { NO_VERBS, pickVerbs } from "./irregular";
import { printCopies, renderSheets, dateLabel, dayRange } from "./render";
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
  const [pending, setPending] = useState<Sheet | null>(null);
  const [kind, setKind] = useState<Kind>("class");
  const [shown, setShown] = useState<Sheet | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState<{ code: string; n: number } | null>(null); // 이 시험지에 직접 적은 장수
  const save = useSaveSheet(testId);

  // 교재를 고르면 그 교재에서 시험에 고른 Day로(여러 교재를 고른 시험은 교재마다 한 장씩)
  const pickBook = (id: number | null, days: { n: number; book_id: number }[]) => {
    setBookId(id); setPending(null); setShort(null);
    const ns = [...new Set(days.filter((d) => d.book_id === id).map((d) => d.n))].sort((a, b) => a - b);
    const lo = ns[0] ?? 0, hi = ns[ns.length - 1] ?? 0;
    setFrom(lo); setToDay(hi);
    // 띄엄띄엄 고른 시험(Day 1, 3)은 고른 Day만 낸다
    setOnly(ns.length && ns.length < hi - lo + 1 ? ns : undefined);
  };
  useEffect(() => {
    const c = ctx.data;
    if (!c || bookId !== null) return;
    pickBook(c.bookId, c.days);
    if (c.sheets[0]) setShown(c.sheets[0].sheet);
  }, [ctx.data, bookId]);

  const words = useBookWords(bookId);
  const engine = useMemo(() => (words.data?.length ? createEngine(words.data) : null), [words.data]);
  // 예문이 없는 교재는 단어 문항만 채우면 된다
  const FULL = N_WORDS + ((words.data ?? []).some((w) => w.ex.length) ? N_EX : 0);
  const maxDay = useMemo(() => Math.max(0, ...(words.data ?? []).map((w) => w.d)), [words.data]);
  useEffect(() => { if (root.current && shown) renderSheets(root.current, shown, LOGO); }, [shown]);

  // 문제지 장수: 반 시험지는 반 인원(퇴원 예정, 휴원 제외), 재시험지는 한 장. 정답지는 늘 한 장
  const roster = useClassStudents(ctx.data?.test.class_id ?? "");
  const size = roster.data?.filter((s) => s.status !== "leaving" && s.status !== "on_leave").length || 1;
  const retest = (ctx.data?.sheets.find((r) => r.code === shown?.code)?.kind ?? kind) === "retest";
  const copies = typed && typed.code === shown?.code ? typed.n : retest ? 1 : size;
  useEffect(() => (root.current ? printCopies(root.current, Math.min(60, Math.max(1, copies))) : undefined), [copies, !!ctx.data]);

  if (ctx.isError) return <LoadError onRetry={() => void ctx.refetch()} />;
  const c = ctx.data;
  if (c === null) return <NoTest />;
  if (!c) return null;
  const book = c.books.find((b) => b.id === bookId);
  const ready = !!engine && from >= 1 && toDay >= from && toDay <= maxDay && !busy && !ctx.isFetching; // 방금 만든 시험지까지 읽은 뒤에

  const make = async () => {
    if (!engine || !book) return;
    setErr(null);
    // 문항이 모자라면 한 번 더 눌러야 저장한다. 0문항은 만들지 않는다
    let s = pending;
    if (!s) {
      const exam = { date: c.test.date, from, to: toDay, ...(only ? { only } : {}) };
      const code = newCode();
      s = { ...engine.make(exam, code, pickVerbs(c.test.verbs ? book : NO_VERBS, exam, code, { test: testId, book: book.id, retest: kind === "retest", sheets: c.past })), className: c.className, book: book.title };
      const n = sheetSize(s);
      if (!(s.words.length + s.examples.length)) { setErr("출제할 단어 없음"); return; }
      if (n < FULL) { setShort(n); setPending(s); return; }
    }
    setBusy(true);
    const e = await save(kind, book.id, s);
    setBusy(false); setPending(null); setShort(null);
    // 저장된 시험지만 보여 주고 인쇄한다(같은 코드로 다시 인쇄할 수 있어야 하므로)
    if (e) { setErr(e); setShown(null); } else setShown(s);
  };

  return (
    <div className="ws-root flex min-h-dvh bg-surface-200">
      <aside className="ws-noprint sticky top-0 flex h-dvh w-72 shrink-0 flex-col gap-5 overflow-y-auto border-r bg-background p-5">
        <BackLink href={to.class(c.test.class_id, { tab: "words" })} className="inline-flex items-center gap-1.5 text-sm text-foreground-light hover:text-foreground">
          <ArrowLeft size={14} />{c.className}
        </BackLink>
        <div className="text-lg font-medium text-foreground">{dateLabel(c.test.date)} 단어시험</div>
        <Field label="교재">
          <Select value={bookId ?? ""} onChange={(e) => pickBook(Number(e.target.value) || null, c.days)}>
            {bookId === null && <option value="">교재 선택</option>}
            {c.books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </Select>
        </Field>
        <Field label="Day" error={maxDay && toDay > maxDay ? `Day ${maxDay}까지` : undefined}>
          <span className="flex items-center gap-2">
            <Input type="number" min={1} value={from || ""} onChange={(e) => { setFrom(Number(e.target.value)); setOnly(undefined); setPending(null); setShort(null); }} className="w-20 tabular" />
            <span className="text-foreground-lighter">-</span>
            <Input type="number" min={1} value={toDay || ""} onChange={(e) => { setToDay(Number(e.target.value)); setOnly(undefined); setPending(null); setShort(null); }} className="w-20 tabular" />
          </span>
        </Field>
        <div className="flex gap-2">
          <Chip selected={kind === "class"} onClick={() => { setKind("class"); setPending(null); setShort(null); }}>반</Chip>
          <Chip selected={kind === "retest"} onClick={() => { setKind("retest"); setPending(null); setShort(null); }}>재시험</Chip>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" size="small" onClick={make} disabled={!ready} loading={busy || words.isLoading}><Plus />{pending ? "그대로 만들기" : "새로 만들기"}</Button>
        </div>
        <div className="flex items-center gap-2">
          <Input type="number" min={1} max={60} aria-label="문제지 장수" value={copies || ""} disabled={!shown} onChange={(e) => shown && setTyped({ code: shown.code, n: Number(e.target.value) })} className="w-20 tabular" />
          <span className="text-sm text-foreground-light">장</span>
          <Button size="small" onClick={() => window.print()} disabled={!shown || roster.isLoading} aria-label="인쇄"><Printer />인쇄</Button>
        </div>
        {only && <p className="tabular text-xs text-foreground-light">{dayRange({ from, to: toDay, only })}</p>}
        {short !== null && <p role="alert" className="tabular text-xs text-warning-600">{short}/{FULL}</p>}
        {err && <p role="alert" className="text-xs text-destructive-600">{err}</p>}
        {words.isError && <LoadError onRetry={() => void words.refetch()} />}
        <SheetList sheets={c.sheets} shown={shown} onPick={(s) => { setShown(s); setPending(null); setShort(null); setErr(null); }} />
      </aside>
      <main className="ws-preview min-w-0 flex-1 overflow-x-auto p-6">
        <div ref={root} className="ws-sheets" />
      </main>
    </div>
  );
}

/** 없는 단어시험 주소 */
export function NoTest() {
  return <EmptyState title="없는 단어시험" action={<Link href={to.wordbook()} className={buttonClass("default", "tiny")}>단어장</Link>} />;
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
            <span className="tabular ml-auto text-xs text-foreground-lighter">{dayRange({ from: r.day_from, to: r.day_to, only: r.sheet.exam?.only })}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
