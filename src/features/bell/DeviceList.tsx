"use client";
// 기기 줄(상태, 시험 타종, 찾기, 교실 이동, 토큰)과 기기 추가
import { useState } from "react";
import clsx from "clsx";
import { Bell, DoorOpen, KeyRound, Locate, Plus, Square, Trash2, Megaphone } from "lucide-react";
import { Badge, Button, Chip, Input } from "@ui";
import type { BellConfig } from "./types.ts";
import { linkedDevicePlan, type Slot } from "./timetable.ts";
import { issueToken, online, revokeToken, sendCommand, type Cmd, type Device, type Room } from "./api.ts";
import { IconButton, TextBox } from "./bits.tsx";

type Props = { canEdit: boolean; d: BellConfig; slots: Slot[]; rooms: Room[]; devices: Device[]; commands: Cmd[]; now: number;
  update: (f: (d: BellConfig) => BellConfig | void) => void; onCommand: () => void };

const STATE: Record<string, string> = { queued: "대기", sent: "전송", received: "수신", playing: "재생 중", done: "완료", failed: "실패", blocked: "차단됨", stopped: "멈춤", timeout: "응답 없음" };
const ago = (iso: string | null, now: number) => {
  if (!iso) return "연결 기록 없음";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  return s < 5 ? "방금" : s < 60 ? `${s}초 전` : s < 3600 ? `${Math.floor(s / 60)}분 전` : s < 86400 ? `${Math.floor(s / 3600)}시간 전` : `${Math.floor(s / 86400)}일 전`;
};

export function DeviceRow({ id, ...p }: Props & { id: string }) {
  const dev = p.devices.find((x) => x.id === id), set = p.d.deviceSettings[id];
  const on = dev ? online(dev, p.now) : false, last = p.commands.find((c) => c.device_id === id);
  const [moving, setMoving] = useState(false);
  let synced: boolean | null = null;
  try { synced = dev?.state?.crc ? dev.state.crc === linkedDevicePlan(p.d, id, p.slots).crc : null; } catch { synced = null; }
  const cmd = async (action: "play" | "stop" | "identify", sound = 0) => { const e = await sendCommand([id], action, sound); if (e) alert(e); p.onCommand(); };
  const move = (roomId: string | null) => { p.update((d) => { d.deviceSettings[id] = { name: set?.name ?? id, roomId }; }); setMoving(false); };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-4 py-2.5 first:border-t-0">
      <span className={clsx("h-2 w-2 shrink-0 rounded-full", on ? "bg-brand" : "bg-surface-300")} aria-label={on ? "연결됨" : "연결 안 됨"} />
      {p.canEdit ? <TextBox value={set?.name || id} label="기기 이름" className="w-28" onChange={(v) => p.update((d) => { d.deviceSettings[id] = { name: v, roomId: set?.roomId ?? null }; })} />
        : <span className="w-28 px-1.5 text-sm text-foreground">{set?.name || id}</span>}
      <span className="tabular text-xs text-foreground-muted">{id}</span>
      {dev?.state?.fw && <span className="text-xs text-foreground-lighter">{dev.state.fw}</span>}
      <span className="text-xs text-foreground-lighter">{ago(dev?.seen_at ?? null, p.now)}</span>
      {!dev?.active && <Badge tone="destructive">토큰 없음</Badge>}
      {dev?.state?.muted && <Badge tone="warning">버튼 차단</Badge>}
      {synced === false && <Badge tone="warning">일정 반영 대기</Badge>}
      {last && <span className="text-xs text-foreground-light">{last.action === "identify" ? "찾기" : last.action === "stop" ? "멈춤" : "시험 타종"} {STATE[last.state] ?? last.state}{last.detail && ` / ${last.detail}`}</span>}
      <span className="ml-auto flex items-center gap-1">
        <IconButton label="시험 타종" disabled={!on} onClick={() => cmd("play")}><Bell /></IconButton>
        <IconButton label="예비종 시험" disabled={!on} onClick={() => cmd("play", 16)}><Megaphone /></IconButton>
        <IconButton label="기기 찾기" disabled={!on} onClick={() => cmd("identify")}><Locate /></IconButton>
        {dev?.state?.playing && <IconButton label="멈춤" onClick={() => cmd("stop")}><Square /></IconButton>}
        {p.canEdit && <><IconButton label="교실 바꾸기" aria-expanded={moving} onClick={() => setMoving(!moving)}><DoorOpen /></IconButton>
        <TokenButton id={id} />
        {dev?.active && <IconButton label="기기 연결 끊기" onClick={async () => { if (confirm(`${set?.name || id} 기기 연결을 끊을까요?`)) { await revokeToken(id); p.onCommand(); } }}><Trash2 /></IconButton>}</>}
      </span>
      {moving && (
        <span className="flex w-full flex-wrap gap-1 pl-5">
          {p.rooms.map((r) => <Chip key={r.id} selected={set?.roomId === r.id} onClick={() => move(r.id)}>{r.name}{/* link-ok */}</Chip>)}
          <Chip selected={!set?.roomId} onClick={() => move(null)}>미배정</Chip>
        </span>
      )}
    </div>
  );
}

/** 토큰은 발급할 때 한 번만 보인다. 기기 settings.h에 넣는다 */
function TokenButton({ id }: { id: string }) {
  const [tok, setTok] = useState("");
  return (
    <>
      <IconButton label="토큰 새로 발급" onClick={async () => { if (confirm("새 토큰을 만들면 이전 토큰은 바로 끊깁니다")) setTok(await issueToken(id)); }}><KeyRound /></IconButton>
      {tok && (
        <span className="flex w-full items-center gap-2 pl-5">
          <code className="tabular select-all rounded bg-surface-200 px-2 py-1 text-xs">{tok}</code>
          <Button onClick={() => { void navigator.clipboard?.writeText(tok); }}>복사</Button>
          <Button variant="text" onClick={() => setTok("")}>닫기</Button>
        </span>
      )}
    </>
  );
}

export function AddDevice({ update, onAdded }: { update: Props["update"]; onAdded: () => void }) {
  const [id, setId] = useState(""), [tok, setTok] = useState(""), [err, setErr] = useState("");
  const ok = /^[A-F0-9]{12}$/.test(id);
  const add = async () => {
    try {
      const t = await issueToken(id);
      update((d) => { d.deviceSettings[id] ??= { name: id, roomId: null }; });
      setTok(t); setErr(""); onAdded();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
      <Input value={id} onChange={(e) => setId(e.target.value.toUpperCase().replace(/[^A-F0-9]/g, "").slice(0, 12))} placeholder="기기 ID" aria-label="기기 ID" className="tabular w-36" />
      <Button disabled={!ok} onClick={add}><Plus />기기 추가</Button>
      {err && <span className="text-xs text-destructive-600">{err}</span>}
      {tok && <span className="flex w-full items-center gap-2"><code className="tabular select-all rounded bg-surface-200 px-2 py-1 text-xs">{tok}</code>
        <Button onClick={() => { void navigator.clipboard?.writeText(tok); }}>복사</Button><Button variant="text" onClick={() => { setTok(""); setId(""); }}>닫기</Button></span>}
    </div>
  );
}
