"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, KeyRound, LogOut, Moon, Sun } from "lucide-react";
import { MyPasswordPanel } from "@features/account";
import { useDark } from "./ThemeToggle";

const row = "flex h-10 w-full items-center gap-2.5 px-3 text-left text-sm text-foreground-light transition-colors hover:bg-surface-200 hover:text-foreground focus-visible:bg-surface-200";

/** 위쪽 막대 오른쪽의 내 이름: 화면 모드, 비밀번호, 로그아웃 */
export function AccountMenu({ name, onLogout }: { name: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false), [pw, setPw] = useState(false); // 비밀번호 창은 메뉴가 닫혀도 남는다
  const box = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null);
  const [dark, flip] = useDark();
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); opener.current?.focus(); } };
    document.addEventListener("pointerdown", out);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); window.removeEventListener("keydown", esc); };
  }, [open]);
  const pick = (f: () => void) => () => { setOpen(false); f(); };
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={opener} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`내 계정 ${name}`}
        className="inline-flex h-8 max-w-36 items-center gap-1 rounded-md px-2 text-sm text-foreground-light transition-colors hover:bg-surface-300 hover:text-foreground">
        <span className="truncate">{name}</span><ChevronDown size={14} className="shrink-0" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-lg border bg-surface-100 py-1 shadow-overlay">
          <button type="button" onClick={pick(flip)} className={row}>{dark ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}{dark ? "밝은 화면" : "어두운 화면"}</button>
          <button type="button" onClick={pick(() => setPw(true))} className={row}><KeyRound size={16} strokeWidth={1.5} />비밀번호 바꾸기</button>
          <button type="button" onClick={pick(onLogout)} className={`${row} mt-1 border-t`}><LogOut size={16} strokeWidth={1.5} />로그아웃</button>
        </div>
      )}
      {pw && <MyPasswordPanel onClose={() => setPw(false)} />}
    </div>
  );
}
