"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen, CalendarDays, Home, Users, LayoutGrid, DoorOpen, CalendarRange, FileText, Menu, X, PanelLeftDashed, BellRing, Search,
  Layers, Library, UserCog, GraduationCap,
} from "lucide-react";
import { LogoMark } from "./Logo";
import { AccountMenu } from "./AccountMenu";
import { FocusContext } from "./FocusButton";
import { useFocus } from "./useFocus";
import { useKeyboardFit } from "./useKeyboardFit";
import { SearchHost } from "@features/search";
import { LoadError } from "@ui";
import { useBaseRetry } from "@entities/class";
import { Profile, Role, homeOf, signOut, useProfile, mdLabel, today, to, useLayer, leaveLayer, isHere } from "@core";

export type { Role };
export const ROLE_LABEL: Record<Role, string> = { teacher: "선생님", student: "학생", parent: "학부모", director: "원장" };

type Icon = React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
type NavItem = { href: string; label: string; icon: Icon };
const BELL: NavItem = { href: to.bell(), label: "종", icon: BellRing };
const TEACHER_NAV: NavItem[] = [
  { href: to.schedule(), label: "시간표", icon: CalendarDays },
  { href: to.classList(), label: "반", icon: Users },
  { href: to.handouts(), label: "유인물", icon: FileText },
  { href: to.books(), label: "교재", icon: BookOpen },
  { href: to.learn(), label: "학습", icon: GraduationCap },
  { href: to.wordbook(), label: "단어장", icon: Layers },
  { href: to.bookr(), label: "독서", icon: Library },
  { href: to.calendar(), label: "학원 일정", icon: CalendarRange },
];
const NAV: Record<Role, NavItem[][]> = {
  teacher: [[{ href: to.teacherHome(), label: "홈", icon: Home }], [...TEACHER_NAV, BELL]],
  director: [
    [{ href: to.director(), label: "운영 개요", icon: Home }],
    [{ href: to.rooms(), label: "강의실 점유", icon: DoorOpen }, { href: to.placement(), label: "반 편성", icon: LayoutGrid }, BELL, { href: to.accounts(), label: "계정", icon: UserCog }],
    TEACHER_NAV,
  ],
  student: [[{ href: to.studentHome(), label: "홈", icon: Home }], [{ href: to.calendar(), label: "학원 일정", icon: CalendarRange }]],
  parent: [[{ href: to.parentHome(), label: "홈", icon: Home }], [{ href: to.calendar(), label: "학원 일정", icon: CalendarRange }]],
};
const ICON = 18;
const STROKE = 1.5;
export const STAFF: Role[] = ["teacher", "director"];

function activeHref(pathname: string, groups: NavItem[][]) {
  const p = pathname.replace(/\/$/, "") || "/";
  const hits = groups.flat().filter((i) => p === i.href || p.startsWith(i.href + "/"));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/**
 * 로그인한 계정의 역할로만 화면을 연다.
 * focusable: 학습 화면. 화면 안의 FocusButton이 메뉴와 막대를 치운다
 * roles: 이 화면을 볼 수 있는 역할. 로그인 전이면 로그인으로, 권한 밖이면 자기 첫 화면으로.
 */
export function AppShell({
  roles, page, children, productMenu, focusable = false,
}: { roles: Role[]; page: string; children: (p: Profile) => React.ReactNode; productMenu?: React.ReactNode; focusable?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const [mobileOpen, setMobileOpen] = useState(false);
  useLayer(mobileOpen, () => setMobileOpen(false));
  const [searching, setSearching] = useState(false);
  const openSearch = useCallback(() => { setMobileOpen(false); setSearching(true); }, []);
  const baseRetry = useBaseRetry();
  const focus = useFocus(focusable);
  const frame = useRef<HTMLDivElement>(null);
  useKeyboardFit(frame);
  const ok = !!profile && roles.includes(profile.role);

  useEffect(() => {
    if (profile === null) router.replace(to.login());
    else if (profile && !roles.includes(profile.role)) router.replace(homeOf(profile.role));
  }, [profile, roles, router]);

  if (!ok) return <div className="h-dvh bg-background" />;

  const groups = NAV[profile.role];
  const active = activeHref(pathname, groups);
  const staff = STAFF.includes(profile.role);
  const logout = async () => { await signOut(); router.replace(to.login()); };

  return (
    <div ref={frame} className="flex h-dvh flex-col overflow-hidden bg-background pb-[var(--safe-b)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {!focus?.on && <header data-topbar className="flex h-12 shrink-0 items-center border-b bg-background-sidebar">
        <button onClick={() => setMobileOpen(true)} className="flex aspect-square h-full items-center justify-center border-r text-foreground-lighter hover:text-foreground md:hidden" aria-label="메뉴 열기">
          <Menu size={18} strokeWidth={STROKE} />
        </button>
        <Link href={homeOf(profile.role)} className="hidden aspect-square h-full items-center justify-center md:flex" aria-label="홈">
          <LogoMark className="h-[22px] w-[22px]" />
        </Link>
        <nav aria-label="경로" className="flex min-w-0 flex-1 items-center pl-3 text-sm md:pl-1">
          <span className="hidden text-foreground sm:inline">M-Pick</span>
          <Divider className="hidden sm:block" />
          <span className="flex items-center gap-1.5 px-1.5">
            <span className="text-foreground-light">{ROLE_LABEL[profile.role]}</span>
          </span>
          <Divider />
          <span className="truncate text-foreground">{page}</span>
        </nav>
        <div className="flex items-center gap-2 pr-3">
          <span className="tabular hidden text-xs text-foreground-lighter lg:inline">{mdLabel(today())}</span>
          <AccountMenu name={profile.display_name} onLogout={() => void logout()} />
        </div>
      </header>}

      <div className="flex min-h-0 flex-1">
        <div className={clsx("relative hidden w-12 shrink-0", !focus?.on && "md:block")}>
          <aside className="group/sb absolute inset-y-0 left-0 z-40 flex w-12 flex-col overflow-hidden border-r bg-background-sidebar transition-[width] duration-200 ease-out hover:w-52 hover:shadow-overlay">
            <nav className="flex-1 py-2" aria-label="주 메뉴">
              {staff && <SideSearch onClick={openSearch} />}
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

        {productMenu && (
          <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r bg-background-sidebar lg:flex">{productMenu}</aside>
        )}

        <main className="min-w-0 flex-1 overflow-y-auto">{baseRetry && <LoadError onRetry={baseRetry} />}<FocusContext.Provider value={focus}>{children(profile)}</FocusContext.Provider></main>
      </div>

      {staff && <SearchHost open={searching} onOpen={openSearch} onClose={() => setSearching(false)} />}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col border-r bg-background-sidebar shadow-overlay">
            <div className="flex h-12 items-center justify-between border-b px-3">
              <span className="flex items-center gap-2 text-sm"><LogoMark className="h-5 w-5" />M-Pick</span>
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-1 text-foreground-lighter hover:bg-surface-300" aria-label="메뉴 닫기"><X size={18} /></button>
            </div>
            <nav className="flex-1 overflow-y-auto py-2" onClick={() => setMobileOpen(false)}
              onClickCapture={(e) => { const a = (e.target as Element).closest<HTMLAnchorElement>("a:not([target=_blank])"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; if (isHere(a.href)) e.preventDefault(); else leaveLayer(); }}>
              {staff && <SideSearch onClick={openSearch} expanded />}
              {groups.map((g, gi) => (
                <ul key={gi} className={clsx("flex flex-col gap-0.5 px-2", gi > 0 && "mt-2 border-t pt-2")}>
                  {g.map((it) => <SideLink key={it.href} item={it} active={active === it.href} expanded />)}
                </ul>
              ))}
              {productMenu && <div className="mt-2 border-t pt-2">{productMenu}</div>}
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}

const SIDE = "flex h-8 w-full items-center gap-2 overflow-hidden rounded-md px-[7px] text-sm transition-colors";
const SIDE_OFF = "text-foreground-lighter hover:bg-surface-200 hover:text-foreground";
const sideLabel = (expanded?: boolean) => clsx("truncate whitespace-nowrap transition-opacity duration-150", !expanded && "opacity-0 group-hover/sb:opacity-100");

/** 왼쪽 메뉴 맨 위의 검색 */
function SideSearch({ onClick, expanded }: { onClick: () => void; expanded?: boolean }) {
  return (
    <div className="mb-2 border-b px-2 pb-2">
      <button type="button" onClick={onClick} className={clsx(SIDE, SIDE_OFF)}>
        <Search size={ICON} strokeWidth={STROKE} className="shrink-0" />
        <span className={sideLabel(expanded)}>검색</span>
        <kbd className={clsx(sideLabel(expanded), "ml-auto hidden font-sans text-[11px] md:inline")}>Ctrl K</kbd>
      </button>
    </div>
  );
}

function SideLink({ item, active, expanded }: { item: NavItem; active: boolean; expanded?: boolean }) {
  const I = item.icon;
  return (
    <li>
      <Link href={item.href} aria-current={active ? "page" : undefined} {...(item.href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className={clsx(SIDE, active ? "bg-surface-300 text-foreground" : SIDE_OFF)}>
        <I size={ICON} strokeWidth={STROKE} className="shrink-0" />
        <span className={sideLabel(expanded)}>{item.label}</span>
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
