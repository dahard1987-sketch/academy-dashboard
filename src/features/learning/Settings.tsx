"use client";
import { Chip } from "@ui";
import type { ActivityOption, Setting } from "./api";

type Params = Record<string, unknown>;
const listOf = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

/** 활동 설정: 줄마다 칩. 여럿 고르는 줄은 아무것도 안 고르면 전체, 기본값이 있는 줄(방법)은 하나는 남는다 */
export function Settings({ a, params, onChange }: { a: ActivityOption; params: Params; onChange: (p: Params) => void }) {
  const row = (s: Setting) => {
    const got = listOf(params[s.key]), must = Array.isArray(a.defaults.params?.[s.key]);
    const flip = (v: string) => {
      if (s.one) return onChange({ ...params, [s.key]: v });
      const next = s.options.map((o) => o.value).filter((x) => (x === v ? !got.includes(v) : got.includes(x)));
      if (next.length || !must) onChange({ ...params, [s.key]: next.length === s.options.length && !must ? [] : next });
    };
    return (
      <div key={s.key} role="group" aria-label={s.name} className="flex flex-wrap items-center gap-1.5">
        <span className="w-12 shrink-0 text-xs text-foreground-lighter">{s.name}{/* link-ok */}</span>
        {!s.one && !must && <Chip selected={!got.length} onClick={() => onChange({ ...params, [s.key]: [] })}>전체</Chip>}
        {s.options.map((o) => <Chip key={o.value} selected={s.one ? params[s.key] === o.value : got.includes(o.value)} onClick={() => flip(o.value)}>{o.label}</Chip>)}
      </div>
    );
  };
  return a.settings?.length ? <div className="flex flex-col gap-1.5">{a.settings.map(row)}</div> : null;
}
