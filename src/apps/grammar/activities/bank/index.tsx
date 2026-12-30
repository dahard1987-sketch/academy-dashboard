"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Undo2 } from "lucide-react";
import { Input, panelOpen } from "@ui";
import { Choices, Rows } from "../../choice";
import type { Activity } from "../../types";
import { bankItems, gradeBank, hint, same, type BankItem } from "./items";
import { BANK, readParams, stepsOf, TOPICS } from "./list";

type Ask = { item: BankItem; answered?: string; onAnswer: (a: string) => void };
const LINE = "text-balance text-center text-2xl font-semibold leading-relaxed tracking-tight text-foreground sm:text-3xl big:text-5xl big:leading-relaxed";
const Ko = ({ children }: { children: string }) => <p className="text-center text-base text-foreground-light big:text-2xl">{children}</p>;
/** 문장 가운데의 빈칸이나 밑줄. sizes 가운데 가장 긴 말만큼 늘 자리를 잡아 줄이 바뀌지 않는다 */
const Slot = ({ tone = "ask", sizes = [], children }: { tone?: "ask" | "bad" | "good"; sizes?: string[]; children?: React.ReactNode }) => (
  <span className={clsx("mx-0.5 inline-grid min-w-[4rem] justify-items-center border-b-4 px-1 text-center align-baseline leading-tight", tone === "bad" ? "border-destructive text-destructive-600" : tone === "good" ? "border-success text-success-600" : "border-brand text-brand-600")}>
    {["\u00a0", ...sizes].map((s, i) => <span key={i} aria-hidden className="invisible col-start-1 row-start-1">{s}</span>)}
    <span className="col-start-1 row-start-1">{children}</span>
  </span>
);

function Pick({ item, answered, onAnswer }: Ask) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <p className={LINE}>{item.before}<Slot sizes={item.options} tone={!answered ? "ask" : answered === item.right[0] ? "good" : "bad"}>{answered}</Slot>{item.after}</p>
        <Ko>{item.ko}</Ko>
      </div>
      <Choices options={item.options.map((o) => ({ value: o, label: o }))} answer={item.right[0]} answered={answered} onAnswer={onAnswer} />
    </div>
  );
}

function Ox({ item, answered, onAnswer }: Ask) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <p className={LINE}>{item.before}<Slot>{item.shown}</Slot>{item.after}</p>
        <Ko>{item.ko}</Ko>
      </div>
      <Choices options={[{ value: "O", label: "O" }, { value: "X", label: "X" }]} answer={item.shown === item.right[0] ? "O" : "X"} answered={answered} onAnswer={onAnswer} />
    </div>
  );
}

const Submit = ({ disabled, onClick }: { disabled: boolean; onClick?: () => void }) => (
  <button type={onClick ? "button" : "submit"} onClick={onClick} disabled={disabled} aria-label="확인"
    className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand big:size-16 text-white transition-colors hover:bg-brand-hover disabled:opacity-30"><Check size={22} strokeWidth={3} /></button>
);

/** 직접 쓰기. fix면 틀린 말을 보여 주고 고치게, 아니면 해석과 첫 글자 힌트 */
function Write({ item, answered, onAnswer, fix }: Ask & { fix: boolean }) {
  const [v, setV] = useState("");
  const ok = answered !== undefined && gradeBank(item, answered), blank = fix ? item.wrong : hint(item.right[0]);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <p className={LINE}>{item.before}<Slot sizes={[blank, ...item.right]} tone={ok ? "good" : fix || answered !== undefined ? "bad" : "ask"}>{ok ? item.right.find((r) => same(answered, r)) : blank}</Slot>{item.after}</p>
        <Ko>{item.ko}</Ko>
      </div>
      <form className="mx-auto flex w-full max-w-md gap-2 big:max-w-xl" onSubmit={(e) => { e.preventDefault(); if (v.trim() && answered === undefined) onAnswer(v.trim()); }}>
        <Input aria-label="답" value={answered ?? v} onChange={(e) => setV(e.target.value)} readOnly={answered !== undefined} autoFocus autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} className={clsx("!h-12 flex-1 text-center !text-lg font-semibold big:!h-16 big:!text-3xl", answered !== undefined && (ok ? "!border-success !text-success-600 !opacity-100" : "!border-destructive !text-destructive-600 !opacity-100"))} />
        <Submit disabled={!v.trim() || answered !== undefined} />
      </form>
    </div>
  );
}

/** 카드를 차례로 눌러 문장을 만든다. 놓은 카드를 누르면 빠진다 */
function Order({ item, answered, onAnswer }: Ask) {
  const [on, setOn] = useState<number[]>([]);
  const full = on.length === item.cards.length, done = answered !== undefined;
  const submit = () => { if (full && !done) onAnswer(on.map((i) => item.cards[i]).join(" ")); };
  useEffect(() => {
    if (done) return;
    const key = (e: KeyboardEvent) => { if (!panelOpen() && e.key === "Enter" && full && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); submit(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const ok = done && gradeBank(item, answered);
  const card = "min-h-10 rounded-lg border-2 px-2.5 text-base font-semibold transition-colors sm:min-h-12 sm:px-3 sm:text-lg big:min-h-14 big:px-4 big:text-2xl";
  return (
    <div className="flex flex-col gap-4 sm:gap-8">
      <p className="text-balance text-center text-xl font-semibold text-foreground sm:text-2xl big:text-4xl">{item.ko}</p>
      <div className={clsx("flex flex-wrap content-center items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3 sm:min-h-[8.25rem]", item.cards.length > 3 ? "min-h-[13.25rem]" : "min-h-[10.25rem]", !done ? "border-control" : ok ? "border-success" : "border-destructive")}>
        {done && !on.length ? <span className={clsx("text-center text-xl font-semibold", ok ? "text-success-600" : "text-destructive-600")}>{answered}</span>
          : on.map((i) => <button key={i} type="button" disabled={done} onClick={() => setOn(on.filter((x) => x !== i))} className={clsx(card, "bg-surface-75", !done ? "border-brand text-brand-600" : ok ? "border-success text-success-600" : "border-destructive text-destructive-600")}>{item.cards[i]}</button>)}
      </div>
      <div className="flex min-h-[7rem] flex-wrap content-start justify-center gap-2">
        {item.cards.map((c, i) => <button key={i} type="button" disabled={done || on.includes(i)} onClick={() => setOn([...on, i])} className={clsx(card, "border-control bg-surface-75 text-foreground hover:border-brand disabled:opacity-20")}>{c}</button>)}
      </div>
      <div className="flex justify-center gap-2">
        <button type="button" aria-label="되돌리기" disabled={!on.length || done} onClick={() => setOn(on.slice(0, -1))} className="inline-flex size-12 items-center justify-center rounded-lg border text-foreground-light disabled:opacity-30"><Undo2 size={20} /></button>
        <Submit disabled={!full || done} onClick={submit} />
      </div>
    </div>
  );
}

const Answer = ({ item }: { item: BankItem }) => <>{item.before}<strong className="font-semibold text-success-600">{item.right[0]}</strong>{item.after}</>;

// 고른 주제의 문장만 불러온다
const SOURCE: Record<string, () => Promise<{ default: string }>> = {
  form: () => import("./form"), prepob: () => import("./prepob"), agree: () => import("./agree"), voice: () => import("./voice"), modal: () => import("./modal"), verbal: () => import("./verbal"),
  relative: () => import("./relative"), conj: () => import("./conj"), order: () => import("./order"), pronoun: () => import("./pronoun"), compare: () => import("./compare"),
};

/** 문장 은행 활동. 주제 하나가 활동 하나, 세부, 난이도, 방법은 설정(config.params) */
export async function loadBank(key: string): Promise<Activity<BankItem, string> | null> {
  const meta = BANK.find((a) => a.key === key), topic = TOPICS.find((t) => t.key === key);
  if (!meta || !topic) return null;
  const source = (await SOURCE[key]()).default;
  return {
    key, label: meta.label, contentVersion: 1, maxQuestions: meta.maxQuestions, defaults: meta.defaults, retry: true,
    prepare: (c, seed) => { const p = readParams(topic, c.params); return bankItems(source, { points: p.points, levels: p.levels, steps: stepsOf(p.how) }, c.questionCount, seed); },
    grade: (item, a) => gradeBank(item, a),
    Question: (p) => {
      const { type } = p.item;
      return type === "pick" ? <Pick {...p} /> : type === "ox" ? <Ox {...p} /> : type === "order" ? <Order {...p} /> : <Write {...p} fix={type === "fix"} />;
    },
    Explain: ({ item }) => <Rows rows={[["정답", <Answer key="a" item={item} />], ["해석", item.ko]]} />,
  };
}
