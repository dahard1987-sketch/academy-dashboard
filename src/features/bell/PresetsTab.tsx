"use client";
// 종 시각표 탭: 요일마다 프리셋 지정, 프리셋 안 수업/단일종 편집
import { Copy, Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import { Button, Card, Chip } from "@/components/ui";
import type { BellConfig, BellItem, BellPreset } from "./types.ts";
import { SoundPick, TextBox, TimeBox, Toggle, Volume } from "./bits.tsx";

type Up = (f: (d: BellConfig) => BellConfig | void) => void;
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const uid = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, "").slice(0, 32);

export function newItem(start: number, kind: BellItem["Kind"] = "Class"): BellItem {
  return { Id: uid(), Name: kind === "Class" ? "수업" : "종", Kind: kind, Start: start, End: Math.min(1439, start + 50), PreMode: kind === "Class" ? "Default" : "None",
    PreMinutes: 2, PreSound: "PREVOICE", PreVolume: 60, StartSound: "CHIME0", StartVolume: 80, EndEnabled: kind === "Class", EndSound: "CHIME0", EndVolume: 80 };
}

export function PresetsTab({ d, update }: { d: BellConfig; update: Up }) {
  return (
    <div className="space-y-3">
      <Card>
        <div className="space-y-2 px-4 py-3">
          {DAYS.map((label, wd) => (
            <div key={wd} className="flex flex-wrap items-center gap-1">
              <span className={clsx("w-6 text-sm", wd === 0 || wd === 6 ? "text-foreground-lighter" : "text-foreground")}>{label}</span>
              {d.Presets.map((p) => <Chip key={p.Id} selected={d.Week[wd] === p.Id} onClick={() => update((c) => { c.Week[wd] = p.Id; })}>{p.Name}</Chip>)}
              <Chip selected={!d.Week[wd]} onClick={() => update((c) => { c.Week[wd] = null; })}>종 없음</Chip>
            </div>
          ))}
        </div>
      </Card>
      {d.Presets.map((p) => <PresetCard key={p.Id} p={p} d={d} update={update} />)}
      <Button onClick={() => update((c) => { c.Presets.push({ Id: uid(), Name: `시각표 ${c.Presets.length + 1}`, Items: [] }); })}><Plus />시각표 추가</Button>
    </div>
  );
}

function PresetCard({ p, d, update }: { p: BellPreset; d: BellConfig; update: Up }) {
  const at = (c: BellConfig) => c.Presets.find((x) => x.Id === p.Id)!;
  const setItem = (id: string, f: (i: BellItem) => void) => update((c) => { f(at(c).Items.find((i) => i.Id === id)!); at(c).Items.sort((a, b) => a.Start - b.Start); });
  const used = d.Week.some((x) => x === p.Id) || d.Overrides.some((o) => o.PresetId === p.Id);
  const last = p.Items.reduce((m, i) => Math.max(m, i.Kind === "Class" ? i.End : i.Start), 14 * 60 + 20);
  return (
    <Card>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <TextBox value={p.Name} label="시각표 이름" className="w-44 font-medium" onChange={(v) => update((c) => { at(c).Name = v; })} />
        <span className="ml-auto flex gap-1">
          <Button variant="text" aria-label="복제" onClick={() => update((c) => { c.Presets.push({ Id: uid(), Name: `${p.Name} 복사`, Items: p.Items.map((i) => ({ ...i, Id: uid() })) }); })}><Copy /></Button>
          <Button variant="text" aria-label="시각표 삭제" disabled={used} onClick={() => update((c) => { c.Presets = c.Presets.filter((x) => x.Id !== p.Id); })}><Trash2 /></Button>
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-xs [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-normal [&_th]:text-foreground-lighter">
          <thead><tr className="border-b"><th>이름</th><th>시각</th><th>예비종</th><th>시작종</th><th>끝종</th><th /></tr></thead>
          <tbody>
            {p.Items.map((i) => (
              <tr key={i.Id} className="border-b last:border-0">
                <td><TextBox value={i.Name} label="이름" className="w-36" onChange={(v) => setItem(i.Id, (x) => { x.Name = v; })} /></td>
                <td className="whitespace-nowrap">
                  <TimeBox value={i.Start} label="시작" onChange={(m) => setItem(i.Id, (x) => { x.Start = m; if (x.Kind === "Class" && x.End <= m) x.End = Math.min(1439, m + 50); })} />
                  {i.Kind === "Class" ? <> <span className="text-foreground-muted">/</span> <TimeBox value={i.End} label="끝" onChange={(m) => setItem(i.Id, (x) => { x.End = m; })} /></> : <span className="ml-2 text-foreground-muted">단일종</span>}
                </td>
                <td className="whitespace-nowrap">{i.Kind === "Class" && <PreCell i={i} set={(f) => setItem(i.Id, f)} />}</td>
                <td className="whitespace-nowrap"><SoundPick value={i.StartSound} label="시작종" onChange={(s) => setItem(i.Id, (x) => { x.StartSound = s as BellItem["StartSound"]; })} /> <Volume value={i.StartVolume} label="시작종 음량" onChange={(v) => setItem(i.Id, (x) => { x.StartVolume = v; })} /></td>
                <td className="whitespace-nowrap">{i.Kind === "Class" && <>
                  <Toggle on={i.EndEnabled} label="끝종" onChange={(v) => setItem(i.Id, (x) => { x.EndEnabled = v; })} />{" "}
                  {i.EndEnabled && <><SoundPick value={i.EndSound} label="끝종" onChange={(s) => setItem(i.Id, (x) => { x.EndSound = s as BellItem["EndSound"]; })} /> <Volume value={i.EndVolume} label="끝종 음량" onChange={(v) => setItem(i.Id, (x) => { x.EndVolume = v; })} /></>}
                </>}</td>
                <td><Button variant="text" aria-label="삭제" onClick={() => update((c) => { const ps = at(c); ps.Items = ps.Items.filter((x) => x.Id !== i.Id); for (const r of Object.values(c.rooms)) if (r.items) r.items = r.items.filter((x) => x !== i.Id); })}><Trash2 /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 px-3 py-2">
        <Button disabled={p.Items.length >= 24} onClick={() => update((c) => { at(c).Items.push(newItem(Math.min(1380, last + 10))); })}><Plus />수업</Button>
        <Button disabled={p.Items.length >= 24} onClick={() => update((c) => { at(c).Items.push(newItem(Math.min(1439, last), "Single")); })}><Plus />단일종</Button>
      </div>
    </Card>
  );
}

/** 예비종: 끔 / 기본 / 직접(분, 소리, 음량) */
function PreCell({ i, set }: { i: BellItem; set: (f: (x: BellItem) => void) => void }) {
  return (
    <span className="inline-flex items-center gap-1">
      {(["None", "Default", "Custom"] as const).map((m) => <Chip key={m} selected={i.PreMode === m} onClick={() => set((x) => { x.PreMode = m; })}>{m === "None" ? "끔" : m === "Default" ? "기본" : "직접"}</Chip>)}
      {i.PreMode === "Custom" && <>
        <input type="number" min={0} max={120} defaultValue={i.PreMinutes} key={i.PreMinutes} aria-label="예비종 분 전"
          onBlur={(e) => { const v = Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))); if (v !== i.PreMinutes) set((x) => { x.PreMinutes = v; }); }}
          className="tabular h-[26px] w-11 rounded-md border border-border-control bg-background-field px-1 text-xs" />
        <SoundPick value={i.PreSound} voice label="예비종" onChange={(s) => set((x) => { x.PreSound = s as BellItem["PreSound"]; })} />
        <Volume value={i.PreVolume} label="예비종 음량" onChange={(v) => set((x) => { x.PreVolume = v; })} />
      </>}
    </span>
  );
}
