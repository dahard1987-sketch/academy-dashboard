"use client";
// 소리 탭: PC 미리듣기, 이름 변경, 기기 시험 타종
import { useEffect, useState } from "react";
import { Bell, Play, Square } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { BellConfig } from "./types.ts";
import { online, sendCommand, type Device } from "./api.ts";
import { preview, stopPreview, useSounds } from "./sounds.ts";
import { TextBox } from "./bits.tsx";

const CODE = (id: string) => (id === "PREVOICE" ? 16 : Number(id.slice(5)));
const secs = (notes: [number, number][][] | null) => notes ? Math.max(...notes.map((v) => v.reduce((a, [, ms]) => a + ms, 0))) / 1000 : 0;

export function SoundsTab({ d, devices, now, onCommand }: { d: BellConfig; devices: Device[]; now: number; onCommand: () => void }) {
  const { data, rename, error } = useSounds();
  const [playing, setPlaying] = useState("");
  useEffect(() => () => stopPreview(), []);  // 화면을 벗어나면 미리듣기도 멈춘다
  const on = devices.filter((x) => online(x, now)).map((x) => x.id);
  const uses = (id: string) => [...new Set(d.Presets.flatMap((p) => p.Items.filter((i) => i.StartSound === id || (i.EndEnabled && i.EndSound === id) || (i.PreMode === "Custom" && i.PreSound === id)).map(() => p.Name)))]
    .concat(id === d.Settings.DefaultPreSound ? ["기본 예비종"] : []);
  if (error) return <p className="text-sm text-destructive-600">{(error as Error).message}</p>;
  return (
    <Card>
      <table className="w-full text-sm [&_td]:px-3 [&_td]:py-1.5">
        <tbody>
          {(data ?? []).map((s) => (
            <tr key={s.id} className="border-b last:border-0">
              <td className="w-10">
                <Button variant="text" aria-label={playing === s.id ? "멈춤" : "미리듣기"} disabled={!s.notes && !s.audio}
                  onClick={() => { if (playing === s.id) { stopPreview(); setPlaying(""); } else { setPlaying(s.id); preview(s, 0.6, () => setPlaying((p) => (p === s.id ? "" : p))); } }}>
                  {playing === s.id ? <Square /> : <Play />}
                </Button>
              </td>
              <td><TextBox value={s.name} label="소리 이름" className="w-48" onChange={(v) => void rename(s.id, v.slice(0, 40))} /></td>
              <td className="tabular whitespace-nowrap text-xs text-foreground-lighter">{s.id === "PREVOICE" ? "음성" : `${s.notes?.length ?? 0}성부 / ${secs(s.notes).toFixed(1)}초`}</td>
              <td className="text-xs text-foreground-light">{uses(s.id).join(", ")}</td>
              <td className="w-10 text-right">
                <Button variant="text" aria-label="기기에서 시험 타종" disabled={!on.length}
                  onClick={async () => { const e = await sendCommand(on, "play", CODE(s.id)); if (e) alert(e); onCommand(); }}><Bell /></Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
