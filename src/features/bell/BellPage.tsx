"use client";
// 종 화면: 상태 줄(켜짐, 전체 음량, 다음 종, 기기 수, 울리지 않는 이유) + 교실 / 종 시각표 / 예외 일정 탭
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Bell, BellOff } from "lucide-react";
import { Admonition, Button, PageContainer, PageHeader, PageSection, Tabs, Skeleton } from "@ui";
import { online, useBell } from "./api.ts";
import { useConfigEditor } from "./editor.ts";
import { hm, nextBell, setSoundNames, warnings } from "./status.ts";
import { Volume } from "./bits.tsx";
import { RoomsTab } from "./RoomsTab.tsx";
import { PresetsTab } from "./PresetsTab.tsx";
import { OverridesTab } from "./OverridesTab.tsx";
import { SoundsTab } from "./SoundsTab.tsx";
import { useSounds } from "./api.ts";

type Tab = "rooms" | "presets" | "overrides" | "sounds";
const SAVE: Record<string, string> = { saving: "저장 중", offline: "연결 끊김, 다시 시도 중" };
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** canEdit: 설정, 기기, 소리를 바꿀 수 있는지(원장). 아니면 상태와 시험 타종만 */
export function BellPage({ userId, canEdit }: { userId: string; canEdit: boolean }) {
  const [tab, setTab] = useState<Tab>("rooms");
  const [fastUntil, setFastUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);  // 화면을 벗어나면 함께 멈춘다
  const { base, live, refreshLive } = useBell(now < fastUntil);
  const ed = useConfigEditor(base.data, userId, canEdit);
  const sounds = useSounds().data;
  if (sounds) setSoundNames(Object.fromEntries(sounds.map((x) => [x.id, x.name])));
  const d = ed.draft;
  if (base.error) return <PageContainer><Admonition type="destructive" title={(base.error as Error).message} /></PageContainer>;
  if (!d || !base.data) return <div className="p-6"><Skeleton rows={8} /></div>;

  const devices = live.data?.devices ?? [], commands = live.data?.commands ?? [], { rooms, slots } = base.data;
  const next = nextBell(d, slots, devices, new Date(now)), warn = warnings(d, devices, rooms, now);
  const on = devices.filter((x) => online(x, now)).length;
  const onCommand = () => { setFastUntil(Date.now() + 15_000); void refreshLive(); };
  const left = next ? Math.ceil((next.at.getTime() - now) / 60000) : 0;
  const day = next && (next.day.toDateString() === new Date(now).toDateString() ? "" : `${next.day.getMonth() + 1}/${next.day.getDate()}(${DAYS[next.day.getDay()]}) `);

  return (
    <>
      <PageHeader title="종" actions={canEdit &&
        <div className="flex items-center gap-3">
          {ed.state !== "saved" && SAVE[ed.state] && <span className={clsx("text-xs", ed.state === "saving" ? "text-foreground-lighter" : "text-warning-600")}>{SAVE[ed.state]}</span>}
          <span className="flex items-center gap-2 text-xs text-foreground-light">전체 음량 <Volume value={d.volume} max={128} label="전체 음량" onChange={(v) => ed.update((c) => { c.volume = v; })} /></span>
          <Button variant={d.enabled ? "primary" : "default"} aria-pressed={d.enabled} onClick={() => ed.update((c) => { c.enabled = !c.enabled; })}>
            {d.enabled ? <Bell /> : <BellOff />}{d.enabled ? "자동 타종 켜짐" : "자동 타종 꺼짐"}
          </Button>
        </div>} />
      <PageContainer>
        <PageSection>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
            <span className="text-foreground-lighter">다음</span>
            {next ? <span className="tabular text-foreground"><b className="font-medium">{day}{hm(next.minute)}</b> <span className="text-foreground-lighter">{left < 60 ? `${left}분 후` : left < 1440 ? `${Math.floor(left / 60)}시간 ${left % 60}분 후` : ""}</span></span>
              : <span className="text-foreground-lighter">예정된 종 없음</span>}
            <span className="flex items-center gap-1.5 text-foreground-light"><span className={clsx("h-2 w-2 rounded-full", on ? "bg-brand" : "bg-surface-300")} />기기 {on}대</span>
          </div>
          {(warn.length > 0 || ed.notice) && (
            <div className="mt-3 space-y-1.5">
              {ed.notice && <Admonition type="destructive" title={ed.notice} actions={<Button onClick={ed.dismiss}>닫기</Button>} />}
              {warn.map((w) => <Admonition key={w.text} type="warning" title={w.text} actions={canEdit && w.tab && w.tab !== tab ? <Button onClick={() => setTab(w.tab!)}>{w.tab === "rooms" ? "교실 보기" : "시각표 보기"}</Button> : undefined} />)}
            </div>
          )}
        </PageSection>
        <PageSection>
          <Tabs value={tab} onChange={setTab} className="mb-4" items={[
            { value: "rooms", label: "교실", count: canEdit ? Object.keys(d.rooms).length : undefined },
            ...(canEdit ? [{ value: "presets" as const, label: "종 시각표", count: d.Presets.length }, { value: "overrides" as const, label: "예외 일정", count: d.Overrides.length }] : []),
            { value: "sounds", label: "소리" },
          ]} />
          {tab === "rooms" && <RoomsTab canEdit={canEdit} d={d} update={ed.update} rooms={rooms} slots={slots} devices={devices} commands={commands} now={now} onCommand={onCommand} />}
          {tab === "presets" && <PresetsTab d={d} update={ed.update} />}
          {tab === "overrides" && <OverridesTab d={d} update={ed.update} />}
          {tab === "sounds" && <SoundsTab canEdit={canEdit} d={d} devices={devices} now={now} onCommand={onCommand} />}
        </PageSection>
      </PageContainer>
    </>
  );
}
