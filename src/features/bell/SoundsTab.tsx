"use client";
// 소리 탭: PC 미리듣기, 이름 변경, MP3 올리기(기기가 받아 감), 기기 시험 타종
import { useEffect, useRef, useState } from "react";
import { Bell, Loader2, Play, Square, Upload, X } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { BellConfig } from "./types.ts";
import { online, sendCommand, type Device } from "./api.ts";
import { preview, stopPreview, useSounds, type Sound } from "./sounds.ts";
import { CAPACITY, KBPS, compressMp3 } from "./encode.ts";
import { TextBox } from "./bits.tsx";

const CODE = (id: string) => (id === "PREVOICE" ? 16 : Number(id.slice(5)));
const secs = (notes: [number, number][][] | null) => notes ? Math.max(...notes.map((v) => v.reduce((a, [, ms]) => a + ms, 0))) / 1000 : 0;
const mb = (n: number) => (n / 1_000_000).toFixed(2);
const info = (s: Sound) => s.id === "PREVOICE" ? "음성"
  : s.audio_hash ? `MP3 / ${((s.audio_size ?? 0) / (KBPS * 125)).toFixed(1)}초`
  : `${s.notes?.length ?? 0}성부 / ${secs(s.notes).toFixed(1)}초`;

export function SoundsTab({ d, devices, now, onCommand }: { d: BellConfig; devices: Device[]; now: number; onCommand: () => void }) {
  const { data, rename, setAudio, error } = useSounds();
  const [playing, setPlaying] = useState("");
  const [busy, setBusy] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => stopPreview(), []);  // 화면을 벗어나면 미리듣기도 멈춘다
  const on = devices.filter((x) => online(x, now)).map((x) => x.id);
  const uses = (id: string) => [...new Set(d.Presets.flatMap((p) => p.Items.filter((i) => i.StartSound === id || (i.EndEnabled && i.EndSound === id) || (i.PreMode === "Custom" && i.PreSound === id)).map(() => p.Name)))]
    .concat(id === d.Settings.DefaultPreSound ? ["기본 예비종"] : []);
  const used = (data ?? []).filter((s) => s.id !== "PREVOICE").reduce((n, s) => n + (s.audio_size ?? 0), 0);

  const put = async (id: string, f: File) => {
    setBusy((b) => [...b, id]);
    try {
      const b64 = await compressMp3(f);
      const e = await setAudio(id, b64);
      if (e) alert(e);
    } catch (e) { alert((e as Error).message); }
    setBusy((b) => b.filter((x) => x !== id));
  };
  // 여러 파일을 한 번에 끌어 놓으면 이름의 CHIME 번호로 짝짓는다
  const drop = (files: FileList, row?: string) => {
    const list = [...files].filter((f) => /\.mp3$/i.test(f.name) || f.type === "audio/mpeg");
    if (row && list.length === 1) return void put(row, list[0]);
    for (const f of list) { const m = f.name.match(/CHIME(\d{1,2})(?!\d)/i); if (m && Number(m[1]) <= 15) void put(`CHIME${Number(m[1])}`, f); }
  };

  if (error) return <p className="text-sm text-destructive-600">{(error as Error).message}</p>;
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.files); }}><Card>
      <div className={`px-3 py-2 text-right text-xs tabular ${used > CAPACITY ? "text-destructive-600" : "text-foreground-lighter"}`}>{mb(used)} / {mb(CAPACITY)} MB</div>
      <input ref={file} type="file" accept="audio/mpeg,.mp3" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f && target) void put(target, f); e.target.value = ""; }} />
      <table className="w-full text-sm [&_td]:px-3 [&_td]:py-1.5">
        <tbody>
          {(data ?? []).map((s) => (
            <tr key={s.id} className="border-t" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(e.dataTransfer.files, s.id === "PREVOICE" ? undefined : s.id); }}>
              <td className="w-10">
                <Button variant="text" aria-label={playing === s.id ? "멈춤" : "미리듣기"} disabled={!s.notes && !s.audio_hash}
                  onClick={() => { if (playing === s.id) { stopPreview(); setPlaying(""); } else { setPlaying(s.id); preview(s, 0.6, () => setPlaying((p) => (p === s.id ? "" : p))); } }}>
                  {playing === s.id ? <Square /> : <Play />}
                </Button>
              </td>
              <td><TextBox value={s.name} label="소리 이름" className="w-48" onChange={(v) => void rename(s.id, v.slice(0, 40))} /></td>
              <td className="tabular whitespace-nowrap text-xs text-foreground-lighter">{info(s)}</td>
              <td className="text-xs text-foreground-light">{uses(s.id).join(", ")}</td>
              <td className="w-24 whitespace-nowrap text-right">
                {s.id !== "PREVOICE" && (busy.includes(s.id) ? <Loader2 className="inline size-4 animate-spin" /> : <>
                  {s.audio_hash && s.notes && <Button variant="text" aria-label="MP3 빼기" onClick={() => confirm(`${s.name}: MP3 빼기`) && void setAudio(s.id, null)}><X /></Button>}
                  <Button variant="text" aria-label="MP3 올리기" onClick={() => { setTarget(s.id); file.current?.click(); }}><Upload /></Button>
                </>)}
              </td>
              <td className="w-10 text-right">
                <Button variant="text" aria-label="기기에서 시험 타종" disabled={!on.length}
                  onClick={async () => { const e = await sendCommand(on, "play", CODE(s.id)); if (e) alert(e); onCommand(); }}><Bell /></Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card></div>
  );
}
