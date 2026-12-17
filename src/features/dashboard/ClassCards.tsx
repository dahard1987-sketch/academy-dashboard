"use client";
import clsx from "clsx";
import { LoadError } from "@ui";
import { usePulse, type ClassPulse } from "./api";

export type CardItem = { classId: string; name: string; time?: string; sub?: string; state?: "live" | "done" };

/** 반 카드: 출결·숙제·단어시험·독서를 숫자로 한눈에. 누르면 반 정보 패널 */
export function ClassCards({ items, onOpen }: { items: CardItem[]; onOpen: (classId: string) => void }) {
  const p = usePulse([...new Set(items.map((i) => i.classId))]);
  if (!items.length) return null;
  return (
    <>
    {p.isError && <LoadError onRetry={() => void p.refetch()} />}
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => {
        const d = p.isError ? undefined : p.data?.[it.classId];
        return (
          <button key={`${it.classId}-${it.time}`} onClick={() => onOpen(it.classId)}
            className={clsx("flex flex-col justify-start rounded-md border bg-surface-100 p-3 text-left hover:bg-surface-200", it.state === "live" && "ring-2 ring-brand", it.state === "done" && "opacity-70")}>
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{it.name}</span>
              {it.time && <span className="tabular shrink-0 text-xs text-foreground-light">{it.time}</span>}
            </div>
            {it.sub && <p className="mt-0.5 truncate text-xs text-foreground-lighter">{it.sub}</p>}
            {d?.lessons.map((l, i) => (
              <div key={i} className="mt-2 rounded border-l-2 border-brand/60 bg-background px-2 py-1 text-xs">
                <p className="truncate text-foreground">{[l.course, l.progress].filter(Boolean).join(" · ") || "—"}</p>
                {l.homework && <p className="truncate text-foreground-lighter">숙제 {l.homework}</p>}
              </div>
            ))}
            {!p.isError && <Metrics d={d} loading={p.isPending} />}
          </button>
        );
      })}
    </div>
    </>
  );
}

function Metrics({ d, loading }: { d?: ClassPulse; loading: boolean }) {
  if (loading || !d) return <div className="mt-auto h-9 animate-pulse rounded bg-surface-200" />;
  const cells: { k: string; v: string; tone?: "warn" | "bad" | "ok" }[] = [
    { k: "출결", v: `${d.att}/${d.n}`, tone: d.absent ? "bad" : d.att >= d.n ? "ok" : undefined },
    { k: "숙제", v: d.hw ? `${d.hw.done}/${d.hw.total}` : "—", tone: d.hw && d.hw.done < d.hw.total ? "warn" : d.hw ? "ok" : undefined },
    { k: "단어", v: d.test ? `${d.test.entered}/${d.n}` : "—", tone: d.test && d.test.entered < d.n ? "warn" : d.test ? "ok" : undefined },
    { k: "재시험", v: d.test ? String(d.test.retest) : "—", tone: d.test?.retest ? "warn" : undefined },
    { k: "독서/주", v: d.readingUp == null ? "—" : `${d.readingUp < 0 ? "" : "+"}${d.readingUp}` },
  ];
  return (
    <div className="mt-auto grid grid-cols-5 gap-1 pt-3">
      {cells.map((c) => (
        <div key={c.k} className="rounded bg-background px-1.5 py-1">
          <p className="text-[10px] text-foreground-lighter">{c.k}{c.k === "출결" && d.absent > 0 && <span className="ml-1 text-destructive-600">결 {d.absent}</span>}</p>
          <p className={clsx("tabular text-sm", c.tone === "bad" ? "text-destructive-600" : c.tone === "warn" ? "text-warning-600" : c.tone === "ok" ? "text-foreground" : "text-foreground-light")}>{c.v}</p>
        </div>
      ))}
    </div>
  );
}
