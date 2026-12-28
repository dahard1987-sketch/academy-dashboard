"use client";
import { RoomLink } from "@entities/room";
// 교실 탭: 교실 목록은 rooms 표(강의실 설정)를 그대로 쓴다. 교실마다 자동 타종, 시간표 연계, 음량, 기기.
import { Badge, Chip, Button, Card } from "@ui";
import type { BellRoom } from "./types.ts";
import { Toggle, Volume } from "./bits.tsx";
import { AddDevice, DeviceRow } from "./DeviceList.tsx";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof DeviceRow>, "id">;
const NEW: BellRoom = { name: "", enabled: true, volume: 80, link: true, idle: "mute", quiet: 8 };

export function RoomsTab(p: Props) {
  const { d, rooms, devices, slots, update, canEdit } = p;
  const ids = [...new Set([...Object.keys(d.deviceSettings), ...devices.filter((x) => x.active).map((x) => x.id)])].sort();
  const inRoom = (rid: string | null) => ids.filter((id) => (d.deviceSettings[id]?.roomId ?? null) === rid);
  const setRoom = (rid: string, f: (r: BellRoom) => void) => update((c) => { f(c.rooms[rid]); });
  const classes = (rid: string) => slots.filter((s) => s.room_id === rid).length;

  return (
    <div className="space-y-3">
      {rooms.map((room) => {
        const r = d.rooms[room.id];
        if (!canEdit && !inRoom(room.id).length) return null;
        return (
          <Card key={room.id}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
              <RoomLink r={room} className="min-w-[72px] text-sm font-medium text-foreground" />
              {!canEdit ? r && !r.enabled && <Badge tone="warning">자동 타종 꺼짐</Badge> : !r ? (
                <Button onClick={() => update((c) => { c.rooms[room.id] = { ...NEW, name: room.name }; })}>종 사용{/* link-ok */}</Button>
              ) : (
                <>
                  <label className="flex items-center gap-2 text-xs text-foreground-light"><Toggle on={r.enabled} label="자동 타종" onChange={(v) => setRoom(room.id, (x) => { x.enabled = v; })} />자동 타종</label>
                  <label className="flex items-center gap-2 text-xs text-foreground-light"><Toggle on={!!r.link} label="시간표 연계" onChange={(v) => setRoom(room.id, (x) => { x.link = v; if (!v) { x.mode = "all"; delete x.items; } })} />시간표 연계 <span className="tabular text-foreground-muted">{classes(room.id)}</span></label>
                  {r.link && (
                    <span className="flex items-center gap-1 text-xs text-foreground-light">수업 없을 때
                      <Chip selected={(r.idle ?? "mute") === "mute"} onClick={() => setRoom(room.id, (x) => { x.idle = "mute"; })}>무음</Chip>
                      <Chip selected={r.idle === "quiet"} onClick={() => setRoom(room.id, (x) => { x.idle = "quiet"; x.quiet ??= 8; })}>작게</Chip>
                      {r.idle === "quiet" && <Volume value={r.quiet ?? 8} max={32} label="수업 없을 때 음량" onChange={(v) => setRoom(room.id, (x) => { x.quiet = v; })} />}
                    </span>
                  )}
                  <span className="flex items-center gap-2 text-xs text-foreground-light">음량 <Volume value={r.volume} max={128} label="교실 음량" onChange={(v) => setRoom(room.id, (x) => { x.volume = v; })} /></span>
                  <Pre r={r} set={(f) => setRoom(room.id, f)} />
                </>
              )}
            </div>
            {inRoom(room.id).map((id) => <DeviceRow key={id} id={id} {...p} />)}
          </Card>
        );
      })}
      {(canEdit || inRoom(null).length > 0) && <Card>
        <div className="px-4 py-3 text-sm font-medium text-foreground">미배정 기기</div>
        {inRoom(null).map((id) => <DeviceRow key={id} id={id} {...p} />)}
        {canEdit && <AddDevice update={update} onAdded={p.onCommand} />}
      </Card>}
      {canEdit && Object.keys(d.rooms).some((id) => !rooms.some((x) => x.id === id)) && (
        <Card>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs text-foreground-light">
            강의실 설정에 없는 교실
            {Object.keys(d.rooms).filter((id) => !rooms.some((x) => x.id === id)).map((id) => (
              <Chip key={id} onClick={() => update((c) => { delete c.rooms[id]; for (const s of Object.values(c.deviceSettings)) if (s.roomId === id) s.roomId = null; })}>{d.rooms[id].name} 지우기</Chip>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/** 예비종: 수업 시작 몇 분 전. 0이면 프리셋 기본값 */
function Pre({ r, set }: { r: BellRoom; set: (f: (x: BellRoom) => void) => void }) {
  const on = r.preEnabled ?? true;
  return (
    <span className="flex items-center gap-2 text-xs text-foreground-light">
      <Toggle on={on} label="예비종" onChange={(v) => set((x) => { x.preEnabled = v; })} />예비종
      {on && <input type="number" min={0} max={120} defaultValue={r.preLead ?? 0} key={r.preLead ?? 0} aria-label="예비종 분 전"
        onBlur={(e) => { const v = Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))); if (v !== (r.preLead ?? 0)) set((x) => { x.preLead = v; }); }}
        className="tabular h-[26px] w-12 rounded-md border border-border-control bg-background-field px-1.5 text-xs" />}
      {on && <span className="text-foreground-muted">분 전</span>}
    </span>
  );
}

