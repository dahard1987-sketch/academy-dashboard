"use client";
// 날짜 예외(휴일, 방학, 시험 기간)와 기본 예비종, 백업/가져오기
import { useRef, useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { Button, Card, Chip } from "@/components/ui";
import { today } from "@core";
import type { BellConfig } from "./types.ts";
import { validateConfig } from "./schedule.ts";
import { SoundPick, TextBox, Volume } from "./bits.tsx";

type Up = (f: (d: BellConfig) => BellConfig | void) => void;
const uid = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, "").slice(0, 32);
const DateBox = ({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) => (
  <input type="date" aria-label={label} defaultValue={value.slice(0, 10)} key={value}
    onBlur={(e) => e.target.value && e.target.value !== value.slice(0, 10) && onChange(e.target.value)}
    className="tabular h-[26px] rounded-md border border-border-control bg-background-field px-1.5 text-xs" />
);

export function OverridesTab({ d, update }: { d: BellConfig; update: Up }) {
  const list = [...d.Overrides].sort((a, b) => b.From.localeCompare(a.From));
  const set = (id: string, f: (o: BellConfig["Overrides"][number]) => void) => update((c) => { f(c.Overrides.find((o) => o.Id === id)!); });
  return (
    <div className="space-y-3">
      <Card>
        {list.map((o) => (
          <div key={o.Id} className="flex flex-wrap items-center gap-2 border-b px-3 py-2 last:border-0">
            <TextBox value={o.Name} label="이름" className="w-36" onChange={(v) => set(o.Id, (x) => { x.Name = v; })} />
            <DateBox value={o.From} label="시작일" onChange={(v) => set(o.Id, (x) => { x.From = v; if (x.To < v) x.To = v; })} />
            <span className="text-foreground-muted">/</span>
            <DateBox value={o.To} label="끝일" onChange={(v) => set(o.Id, (x) => { x.To = v; })} />
            <span className="flex flex-wrap gap-1">
              {d.Presets.map((p) => <Chip key={p.Id} selected={o.PresetId === p.Id} onClick={() => set(o.Id, (x) => { x.PresetId = p.Id; })}>{p.Name}</Chip>)}
              <Chip selected={!o.PresetId} onClick={() => set(o.Id, (x) => { x.PresetId = null; })}>종 없음</Chip>
            </span>
            <Button variant="text" className="ml-auto" aria-label="삭제" onClick={() => update((c) => { c.Overrides = c.Overrides.filter((x) => x.Id !== o.Id); })}><Trash2 /></Button>
          </div>
        ))}
        <div className="px-3 py-2">
          <Button onClick={() => update((c) => { const t = today(); c.Overrides.push({ Id: uid(), Name: "휴일", From: t, To: t, PresetId: null }); })}><Plus />예외 일정</Button>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-xs text-foreground-light">
          기본 예비종
          <input type="number" min={0} max={120} defaultValue={d.Settings.DefaultPreMinutes} key={d.Settings.DefaultPreMinutes} aria-label="기본 예비종 분 전"
            onBlur={(e) => { const v = Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))); if (v !== d.Settings.DefaultPreMinutes) update((c) => { c.Settings.DefaultPreMinutes = v; }); }}
            className="tabular h-[26px] w-12 rounded-md border border-border-control bg-background-field px-1.5 text-xs" />분 전
          <SoundPick value={d.Settings.DefaultPreSound} voice label="기본 예비종" onChange={(s) => update((c) => { c.Settings.DefaultPreSound = s as BellConfig["Settings"]["DefaultPreSound"]; })} />
          <Volume value={d.Settings.DefaultPreVolume} label="기본 예비종 음량" onChange={(v) => update((c) => { c.Settings.DefaultPreVolume = v; })} />
        </div>
      </Card>
      <Backup d={d} update={update} />
    </div>
  );
}

/** 백업 내려받기, 로컬 서버(v3.4) 설정 가져오기. 가져올 때 이 사이트의 교실 설정과 기기 배정은 유지한다 */
function Backup({ d, update }: { d: BellConfig; update: Up }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const down = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }));
    a.download = `bell-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const load = async (f: File) => {
    try {
      const x = JSON.parse(await f.text());
      const next = validateConfig({ ...x, rooms: d.rooms, deviceSettings: { ...x.deviceSettings, ...d.deviceSettings } });
      for (const s of Object.values(next.deviceSettings)) if (s.roomId && !next.rooms[s.roomId]) s.roomId = null;
      delete next.revision;
      if (confirm(`시각표 ${next.Presets.length}개, 예외 ${next.Overrides.length}개로 바꿀까요?`)) { update(() => next); setMsg(""); }
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="flex items-center gap-2">
      <Button onClick={down}><Download />백업</Button>
      <Button onClick={() => file.current?.click()}><Upload />가져오기</Button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} />
      {msg && <span className="text-xs text-destructive-600">{msg}</span>}
    </div>
  );
}
