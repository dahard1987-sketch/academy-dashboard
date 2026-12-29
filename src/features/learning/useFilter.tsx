import { useState } from "react";
import { Chip } from "@ui";
import type { ActivityOption } from "./api";

const KINDS = [["book", "교재"], ["type", "유형"], ["level", "난이도"]] as const;
type Kind = (typeof KINDS)[number][0];

/** 활동을 교재, 유형, 난이도로 거른다. 교재는 늘 하나, 유형과 난이도는 다시 누르면 풀린다 */
export function useFilter(all: ActivityOption[]) {
  const [f, setF] = useState<Partial<Record<Kind, string>>>({});
  const books = [...new Set(all.map((a) => a.tags?.book ?? ""))].filter(Boolean);
  const book = f.book && books.includes(f.book) ? f.book : books[0];
  const inBook = books.length ? all.filter((a) => a.tags?.book === book) : all;
  const has = (k: Kind) => [...new Set(inBook.map((a) => a.tags?.[k] ?? ""))].filter(Boolean);
  const type = f.type && has("type").includes(f.type) ? f.type : undefined, level = f.level && has("level").includes(f.level) ? f.level : undefined;
  const pick = (p: typeof f) => inBook.filter((a) => (!p.type || a.tags?.type === p.type) && (!p.level || a.tags?.level === p.level));
  const now = { book, type, level };
  /** 누르면 바뀔 목록까지 돌려준다(고른 활동을 맞춰 바꾸는 화면용) */
  const bar = (onChange?: (shown: ActivityOption[]) => void) => (
    <div className="flex flex-col gap-1.5">
      {KINDS.map(([k, name]) => {
        const values = k === "book" ? books : has(k);
        if (values.length < 2) return null;
        return (
          <div key={k} role="group" aria-label={name} className="flex flex-wrap items-center gap-1.5">
            <span className="w-12 shrink-0 text-xs text-foreground-lighter">{name}</span>
            {values.map((v) => (
              <Chip key={v} selected={now[k] === v} onClick={() => {
                const next = k === "book" ? { ...now, book: v } : { ...now, [k]: now[k] === v ? undefined : v };
                setF(next);
                const base = next.book ? all.filter((a) => a.tags?.book === next.book) : all;
                const ok = (x: "type" | "level") => base.some((a) => a.tags?.[x] === next[x]) ? next[x] : undefined;
                const t = ok("type"), l = ok("level");
                onChange?.(base.filter((a) => (!t || a.tags?.type === t) && (!l || a.tags?.level === l)));
              }}>{v}</Chip>
            ))}
          </div>
        );
      })}
    </div>
  );
  return { shown: pick(now), bar };
}
