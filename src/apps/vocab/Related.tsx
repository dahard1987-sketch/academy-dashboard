import clsx from "clsx";
import type { VocabCard } from "@features/vocab";
import { relatedOf } from "./engine";

/** 뒤집은 면 아래 유의어와 반의어(표제어 것만). 없는 교재는 아무것도 */
export function Related({ card }: { card: VocabCard }) {
  const rows = (["유", "반"] as const).map((t) => [t, relatedOf(card, t)] as const).filter(([, ws]) => ws.length);
  if (!rows.length) return null;
  return (
    <span lang="en" className="mt-5 flex flex-col gap-1.5 text-center text-sm leading-snug">
      {rows.map(([t, ws]) => (
        <span key={t} className={clsx(t === "유" ? "text-brand" : "text-destructive")}>
          <span aria-label={t === "유" ? "유의어" : "반의어"} className="mr-1.5 font-semibold">{t === "유" ? "≒" : "↔"}</span>{ws.join(", ")}
        </span>
      ))}
    </span>
  );
}
