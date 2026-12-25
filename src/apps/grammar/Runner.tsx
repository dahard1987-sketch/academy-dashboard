"use client";
import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { Button, Card, Meter } from "@/components/ui";
import type { AnyActivity, Result } from "./types";

/**
 * 공통 풀이 화면: 한 문항씩, 답하면 정오와 해설, 다음. 끝나면 onFinish(결과).
 * answers는 지금까지 고른 답(문항 순서대로). 새로고침 복구는 부르는 쪽이 answers를 저장해 다시 넘긴다.
 */
export function Runner({ activity, items, answers, onAnswer, onFinish }: {
  activity: AnyActivity; items: { id: string }[]; answers: string[];
  onAnswer: (answers: string[]) => void; onFinish: (r: Result) => void;
}) {
  const A = activity;
  // 답만 하고 다음으로 안 넘어간 문항이면 그 문항의 해설부터 다시 보인다
  const [at, setAt] = useState(() => Math.min(answers.length, items.length - 1));
  const item = items[at];
  const answered = answers[at];
  const done = answers.length;
  const right = items.slice(0, done).filter((x, i) => A.grade(x, answers[i])).length;

  const answer = (a: string) => { if (answered === undefined) onAnswer([...answers, a]); };
  const next = () => {
    if (at + 1 < items.length) { setAt(at + 1); return; }
    const wrong = items.filter((x, i) => !A.grade(x, answers[i])).map((x) => x.id);
    onFinish({ score: items.length - wrong.length, maxScore: items.length, payload: { wrong } });
  };
  const ok = answered !== undefined && A.grade(item, answered);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <Meter value={(done / items.length) * 100} className="flex-1" />
        <span className="tabular text-xs text-foreground-light">{done}/{items.length}</span>
        <span className="tabular inline-flex items-center gap-1 text-xs text-success-600"><Check size={13} />{right}</span>
      </div>
      <Card className="p-5 sm:p-8">
        <A.Question key={item.id} item={item} answered={answered} onAnswer={answer} />
      </Card>
      {answered !== undefined && (
        <Card className="flex flex-col gap-4 p-5">
          <span className={ok ? "inline-flex items-center gap-1.5 text-success-600" : "inline-flex items-center gap-1.5 text-destructive-600"}>
            {ok ? <Check size={18} /> : <X size={18} />}
          </span>
          {!ok && <A.Explain item={item} />}
          <Button variant="primary" size="medium" onClick={next} autoFocus className="self-end">
            <ArrowRight size={16} />
          </Button>
        </Card>
      )}
    </div>
  );
}
