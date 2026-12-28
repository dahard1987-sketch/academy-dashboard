"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { to } from "@core";
import { LoadError, SaveFailed } from "@ui";
import { useBooks, useCardSave, useDayCards, type EditCard as Card } from "./api";
const BOX = "h-8 w-full rounded border border-transparent bg-transparent px-2 text-sm text-foreground outline-none hover:border-border-control focus:border-foreground-muted focus:bg-control";

/** 직원 단어장: 교재와 Day를 골라 카드의 단어, 뜻, 발음(IPA)을 고치고 숨긴다. 칸을 벗어나면 저장. 고른 교재와 Day는 주소에 남는다 */
export function CardEditor() {
  const books = useBooks();
  const router = useRouter();
  const params = useSearchParams();
  const go = (book: number, day?: number) => router.replace(to.wordbook({ tab: "cards", book, day }), { scroll: false });
  const list = books.data ?? [];
  const book = list.find((b) => b.id === Number(params.get("book"))) ?? list.find((b) => !b.hidden) ?? list[0];
  const day = book?.vocab_days.find((d) => d.n === Number(params.get("day"))) ?? book?.vocab_days[0];
  if (books.isError) return <LoadError onRetry={() => void books.refetch()} />;
  if (!book || !day) return null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <select value={book.id} onChange={(e) => go(Number(e.target.value))} aria-label="교재"
          className="h-8 rounded-md border border-border-control bg-control px-2 text-sm text-foreground">
          {list.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
        <div className="flex flex-wrap gap-1">
          {book.vocab_days.map((d) => (
            <button key={d.id} type="button" onClick={() => go(book.id, d.n)} aria-pressed={d.id === day.id}
              className={clsx("tabular h-8 min-w-8 rounded-md border px-1.5 text-xs", d.id === day.id ? "border-brand bg-brand text-white" : "border-default bg-surface-100 text-foreground-light hover:border-brand")}>
              {d.n}
            </button>
          ))}
        </div>
      </div>
      <DayCards key={day.id} dayId={day.id} />
    </div>
  );
}

function DayCards({ dayId }: { dayId: number }) {
  const q = useDayCards(dayId);
  const put = useCardSave(dayId);
  const [errors, setErrors] = useState<Record<string, { msg: string; patch: Partial<Card> }>>({});
  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="h-40 animate-pulse rounded-xl bg-surface-200" />;

  const save = async (c: Card, patch: Partial<Card>) => {
    const error = await put(c.id, patch);
    setErrors((e) => { const n = { ...e }; if (error) n[c.id] = { msg: error, patch: { ...e[c.id]?.patch, ...patch } }; else if (n[c.id]) {
        const left = Object.fromEntries(Object.entries(n[c.id].patch).filter(([k]) => !(k in patch))); // 같은 카드의 다른 칸 실패는 남긴다
        if (Object.keys(left).length) n[c.id] = { ...n[c.id], patch: left }; else delete n[c.id];
      }
      return n; });
  };
  const field = (c: Card, k: "word" | "meaning", label: string) => (
    <input key={`${k}${c[k]}`} defaultValue={c[k]} aria-label={label} lang={k === "word" ? "en" : "ko"} className={clsx(BOX, k === "word" && "font-medium")}
      onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c[k]) void save(c, { [k]: v }); else e.target.value = c[k]; }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
  );
  const ipaOf = (c: Card) => (c.pron as { ipa?: string } | null)?.ipa ?? "";

  return (
    <ul className="divide-y divide-border text-sm">
        {q.data.map((c, i) => (
          <li key={c.id} className={clsx("grid grid-cols-[2rem_1fr_7rem_2rem] items-center py-1 sm:grid-cols-[2.5rem_14rem_1fr_10rem_2.5rem]", !c.active && "opacity-40")}>
            <span className="tabular text-right text-xs text-foreground-lighter">{i + 1}</span>
            <span>{field(c, "word", "단어")}</span>
            <span className="order-last col-span-3 col-start-2 sm:order-none sm:col-span-1 sm:col-start-auto">{field(c, "meaning", "뜻")}</span>
            <span>
              <input key={ipaOf(c)} defaultValue={ipaOf(c)} aria-label="발음" placeholder="IPA" className={clsx(BOX, "font-mono text-xs")}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== ipaOf(c)) void save(c, { pron: v ? { ipa: v } : null }); }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            </span>
            <span>
              <button type="button" onClick={() => void save(c, { active: !c.active })} aria-label={c.active ? "숨기기" : "보이기"}
                className="inline-flex size-8 items-center justify-center rounded text-foreground-lighter hover:bg-surface-200 hover:text-foreground">
                {c.active ? <Eye size={15} /> : <EyeOff size={15} />}
              </button>
              {errors[c.id] && <SaveFailed error={errors[c.id].msg} onRetry={() => void save(c, errors[c.id].patch)} label={c.word} />}
            </span>
          </li>
        ))}
    </ul>
  );
}
