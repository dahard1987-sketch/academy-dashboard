"use client";
import clsx from "clsx";
import { currentTermId, termName } from "@core";
import { pickableTerms, useTerms } from "./terms";

/** 학기 고르기(지금 학기와 만들어 둔 다음 학기) */
export function TermPicker({ value, onChange, withPast }: { value: string; onChange: (id: string) => void; withPast?: boolean }) {
  const ids = pickableTerms(useTerms().data, withPast);
  if (ids.length < 2) return null;
  const cur = currentTermId();
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-border-strong">
      {ids.map((id) => (
        <button key={id} onClick={() => onChange(id)}
          className={clsx("h-[26px] border-r px-3 text-xs last:border-r-0", value === id ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter hover:text-foreground", id === cur && "font-medium")}>
          {termName(id)}
        </button>
      ))}
    </div>
  );
}
