"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarDays, Home, Users, LayoutGrid, DoorOpen, BarChart3, Bell, ClipboardList, Menu, X, PanelLeftDashed, LogOut,
} from "lucide-react";
import { LogoMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { NOW } from "@/lib/mock";
import { Role, clearRole, getRole } from "@/lib/session";

export type { Role };
export const ROLE_LABEL: Record<Role, string> = { teacher: "선생님", student: "학생", parent: "학부모", director: "원장" };
const ROLE_USER: Record<Role, string> = { teacher: "김서연", student: "정하윤", parent: "정하윤 보호자", director: "오정민" };

type Icon = React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
type NavItem = { href: string; label: string; icon: Icon; match?: string };
const NAV: Record<Role, NavItem[][]> = {
  teacher: [
    [{ href: "/teacher", label: "홈", icon: Home }],
    [
      { href: "/teacher/schedule", label: "일정 편집", icon: CalendarDays },
      { href: "/teacher/classes/c1", label: "내 반", icon: Users, match: "/teacher/classes" },
    ],
  ],
  student: [
    [{ href: "/student", label: "홈", icon: Home }],
    [
      { href: "/student#week", label: "시간표", icon: CalendarDays },
      { href: "/student#homework", label: "과제", icon: ClipboardList },
    ],
  ],
  parent: [
    [{ href: "/parent", label: "홈", icon: Home }],
    [
      { href: "/parent#attendance", label: "출결", icon: ClipboardList },
      { href: "/parent#notice", label: "공지", icon: Bell },
    ],
  ],
  director: [
    [{ href: "/director", label: "운영 개요", icon: Home }],
    [
      { href: "/director/rooms", label: "강의실 점유", icon: DoorOpen },
      { href: "/director/classes", label: "반 편성", icon: LayoutGrid },
      { href: "/director#kpi", label: "지표", icon: BarChart3 },
    ],
  ],
};
const ICON = 18;
const STROKE = 1.5;

function activeHref(pathname: string, groups: NavItem[][]) {
  const all = groups.flat().filter((i) => !i.href.includes("#"));
  const hits = all.filter((i) => pathname === i.href || pathname.startsWith((i.match ?? i.href) + "/") || (i.match && pathname.startsWith(i.match)));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function AppShell({
  role, page, children, productMenu,
}: { role: Role; page: string; children: React.ReactNode; productMenu?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const groups = NAV[role];
  const active = activeHref(pathname, groups);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [allowed, setAllowed] = useState(false);

  // 로그인한 계정의 역할 화면만 연다. 로그인 전이면 로그인으로, 다른 역할이면 자기 화면으로.
  useEffect(() => {
    const signedIn = getRole();
    if (!signedIn) router.replace("/login");
    else if (signedIn !== role) router.replace(`/${signedIn}`);
    else setAllowed(true);
  }, [role, router]);

  const logout = () => {
    clearRole();
    router.replace("/login");
  };

  if (!allowed) return <div className="h-dvh bg-background" />;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      {/* ── LayoutHeader ── */}
      <header className="flex h-12 shrink-0 items-center border-b bg-background-sidebar">
        <button onClick={() => setMobileOpen(true)} className="flex aspect-square h-full items-center justify-center border-r text-foreground-lighter hover:text-foreground md:hidden" aria-label="메뉴 열기">
          <Menu size={18} strokeWidth={STROKE} />
        </button>
        <Link href={`/${role}`} className="hidden aspect-square h-full items-center justify-center md:flex" aria-label="홈">
          <LogoMark className="h-[22px] w-[22px]" />
        </Link>
        <nav aria-label="경로" className="flex min-w-0 flex-1 items-center pl-3 text-sm md:pl-1">
          <span className="hidden items-center gap-2 text-foreground sm:flex">
            새빛학원
            <span className="rounded-full border border-border-strong px-1.5 text-[10px] leading-4 text-foreground-lighter">목업</span>
          </span>
          <Divider className="hidden sm:block" />
          <span className="flex items-center gap-1.5 px-1.5">
            <span className="text-foreground-light">{ROLE_LABEL[role]}</span>
            <span className="hidden text-foreground sm:inline">{ROLE_USER[role]}</span>
          </span>
          <Divider />
          <span className="truncate text-foreground">{page}</span>
        </nav>
        <div className="flex items-center gap-2 pr-3">
          <span className="tabular hidden text-xs text-foreground-lighter lg:inline">{NOW.label} 16:40</span>
          <ThemeToggle />
          <button onClick={logout} className="inline-flex h-[26px] items-center gap-1.5 rounded-md px-2 text-xs text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground">
            <LogOut size={14} strokeWidth={STROKE} />
            <span className="hidden sm:inline">로그아웃</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ── Sidebar (icon, expand on hover) ── */}
        <div className="relative hidden w-12 shrink-0 md:block">
          <aside className="group/sb absolute inset-y-0 left-0 z-40 flex w-12 flex-col overflow-hidden border-r bg-background-sidebar transition-[width] duration-200 ease-out hover:w-52 hover:shadow-overlay">
            <nav className="flex-1 py-2" aria-label="주 메뉴">
              {groups.map((g, gi) => (
                <ul key={gi} className={clsx("flex flex-col gap-0.5 px-2", gi > 0 && "mt-2 border-t pt-2")}>
                  {g.map((it) => <SideLink key={it.href} item={it} active={active === it.href} />)}
                </ul>
              ))}
            </nav>
            <div className="px-2 pb-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md text-foreground-lighter"><PanelLeftDashed size={ICON} strokeWidth={STROKE} /></span>
            </div>
          </aside>
        </div>

        {/* ── Product menu (2열) ── */}
        {productMenu && (
          <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r bg-background-sidebar lg:flex">{productMenu}</aside>
        )}

        <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>

      {/* ── Mobile menu sheet ── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r bg-background-sidebar shadow-overlay">
            <div className="flex h-12 items-center justify-between border-b px-3">
              <span className="flex items-center gap-2 text-sm"><LogoMark className="h-5 w-5" />M-Pick</span>
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-1 text-foreground-lighter hover:bg-surface-300" aria-label="메뉴 닫기"><X size={18} /></button>
            </div>
            <nav className="flex-1 overflow-y-auto py-2" onClick={() => setMobileOpen(false)}>
              {groups.map((g, gi) => (
                <ul key={gi} className={clsx("flex flex-col gap-0.5 px-2", gi > 0 && "mt-2 border-t pt-2")}>
                  {g.map((it) => <SideLink key={it.href} item={it} active={active === it.href} expanded />)}
                </ul>
              ))}
              {productMenu && <div className="mt-2 border-t pt-2">{productMenu}</div>}
            </nav>
            <div className="border-t p-3 text-xs text-foreground-lighter">{ROLE_LABEL[role]} · {ROLE_USER[role]}</div>
          </aside>
        </div>
      )}
    </div>
  );
}

function SideLink({ item, active, expanded }: { item: NavItem; active: boolean; expanded?: boolean }) {
  const I = item.icon;
  return (
    <li>
      <Link href={item.href} aria-current={active ? "page" : undefined}
        className={clsx(
          "flex h-8 items-center gap-2 overflow-hidden rounded-md px-[7px] text-sm transition-colors",
          active ? "bg-surface-300 text-foreground" : "text-foreground-lighter hover:bg-surface-200 hover:text-foreground",
        )}>
        <I size={ICON} strokeWidth={STROKE} className="shrink-0" />
        <span className={clsx("truncate whitespace-nowrap transition-opacity duration-150", !expanded && "opacity-0 group-hover/sb:opacity-100")}>{item.label}</span>
      </Link>
    </li>
  );
}

function Divider({ className }: { className?: string }) {
  return (
    <span className={clsx("px-1 text-border-stronger", className)} aria-hidden>
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="1" fill="none"><path d="M16 3.549L7.12 20.600" /></svg>
    </span>
  );
}

/** Product menu 블록 — Supabase ProductMenu 그룹 */
export function ProductMenuGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-3 [&+&]:border-t">
      {title && <p className="mb-1.5 px-2 text-xs text-foreground-lighter">{title}</p>}
      <ul className="flex flex-col gap-px">{children}</ul>
    </div>
  );
}
export function ProductMenuItem({ href, active, children, right }: { href: string; active?: boolean; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} aria-current={active ? "page" : undefined}
        className={clsx("flex h-7 items-center gap-2 rounded-md px-2 text-sm transition-colors",
          active ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200 hover:text-foreground")}>
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {right}
      </Link>
    </li>
  );
}

