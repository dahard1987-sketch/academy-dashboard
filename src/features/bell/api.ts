// 종 화면 데이터. 설정은 bell_save(리비전 비교)로만 저장한다. 기기 통신은 Edge Function bell-sync가 따로 한다.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { currentTermId, supabase, type Tables } from "@core";
import type { BellConfig } from "./types.ts";
import type { Slot } from "./timetable.ts";
import { STATE_EVERY } from "./sync.ts";

export type Device = Pick<Tables<"bell_devices">, "id" | "created_at" | "seen_at"> & { state: DeviceState | null; active: boolean };
export type DeviceState = { boot: string; fw: string; muted: boolean; playing: boolean; enabled: boolean; volume: number; crc: string; rssi: number };
export type Cmd = Pick<Tables<"bell_commands">, "seq" | "device_id" | "action" | "sound" | "state" | "detail" | "created_at" | "updated_at">;
export type Room = { id: string; name: string };

export const EMPTY: BellConfig = {
  Version: 6, Presets: [], Week: [null, null, null, null, null, null, null], Overrides: [],
  Settings: { DefaultPreMinutes: 2, DefaultPreSound: "PREVOICE", DefaultPreVolume: 60 },
  enabled: false, volume: 64, deviceSettings: {}, rooms: {},
};
// 기기가 바뀐 게 없어도 STATE_EVERY(60초)마다 상태를 쓰므로, 그 두 배 반이 지나도 소식이 없을 때만 끊김으로 본다
export const ONLINE_MS = STATE_EVERY * 2.5;
export const bellKeys = { all: ["bell"] as const, live: ["bell", "live"] as const };

const ok = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };

export async function fetchConfig() {
  const row = ok(await supabase.from("bell_config").select("revision, data").eq("id", 1).maybeSingle());
  return { revision: row?.revision ?? 0, config: (row?.data as unknown as BellConfig) ?? EMPTY };
}

/** 저장 이력의 한 리비전(최근 50개). 지금 설정은 이력에 없다 */
export async function fetchPast(revision: number) {
  const row = ok(await supabase.from("bell_config_history").select("data").eq("revision", revision).maybeSingle());
  return row ? (row.data as unknown as BellConfig) : undefined;
}

async function fetchBase() {
  const [config, rooms, slots] = await Promise.all([
    fetchConfig(),
    supabase.from("rooms").select("id, name").order("id"),
    supabase.from("timetable_slots").select("weekday, start_time, end_time, room_id, classes!inner(term_id)").not("room_id", "is", null).eq("classes.term_id", currentTermId()),
  ]);
  return { ...config, rooms: ok(rooms) as Room[], slots: ok(slots) as Slot[] };
}

async function fetchLive() {
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const [d, c] = await Promise.all([
    supabase.from("bell_devices").select("id, created_at, seen_at, state, token_hash").order("id"),
    supabase.from("bell_commands").select("seq, device_id, action, sound, state, detail, created_at, updated_at").gte("created_at", since).order("seq", { ascending: false }).limit(30),
  ]);
  const devices = (ok(d) ?? []).map(({ token_hash, ...x }) => ({ ...x, active: !!token_hash, state: x.state as unknown as DeviceState | null })) as Device[];
  return { devices, commands: ok(c) as Cmd[], at: Date.now() };
}

export const online = (d: Device, now: number) => d.active && !!d.seen_at && now - Date.parse(d.seen_at) < ONLINE_MS;

/** 설정, 교실, 시간표. 화면이 열려 있는 동안만 기기 상태를 3초(명령 직후 1초)마다 다시 읽는다. */
export function useBell(fast: boolean) {
  const qc = useQueryClient();
  const base = useQuery({ queryKey: [...bellKeys.all, currentTermId()], queryFn: fetchBase });
  const live = useQuery({ queryKey: bellKeys.live, queryFn: fetchLive, refetchInterval: fast ? 1000 : 3000 });
  return {
    base, live,
    refreshLive: () => qc.invalidateQueries({ queryKey: bellKeys.live }),
  };
}

export type SaveResult = { revision: number } | { conflict: true } | { error: string };

/** 리비전이 같을 때만 저장. 끊기면 같은 saveId로 다시 보내 한 번만 반영된다. */
export async function saveConfig(config: BellConfig, base: number, saveId: string): Promise<SaveResult> {
  for (let i = 0; i < 4; i++) {
    const { data, error } = await supabase.rpc("bell_save", { p_data: config as never, p_base: base, p_save_id: saveId });
    if (!error) {
      const r = data as { revision: number; conflict?: boolean };
      return r.conflict ? { conflict: true } : { revision: r.revision };
    }
    if (!/fetch|network|timeout/i.test(error.message)) return { error: error.message };
    await new Promise((z) => setTimeout(z, 1000 * 2 ** i));
  }
  return { error: "저장하지 못했습니다" };
}

export async function sendCommand(ids: string[], action: "play" | "stop" | "identify", sound = 0) {
  const { error } = await supabase.rpc("bell_command", { p_ids: ids, p_action: action, p_sound: sound });
  return error?.message;
}
export async function issueToken(id: string) {
  const { data, error } = await supabase.rpc("bell_issue_token", { p_device: id });
  if (error) throw new Error(error.message);
  return data as string;
}
export async function revokeToken(id: string) {
  const { error } = await supabase.from("bell_devices").update({ token_hash: null }).eq("id", id);
  return error?.message;
}

export type Sound = { id: string; name: string; notes: [number, number][][] | null; audio_hash: string | null; audio_size: number | null };
export const soundKeys = { all: ["bell", "sounds"] as const };

async function fetchSounds() {
  const { data, error } = await supabase.from("bell_sounds").select("id, name, notes, audio_hash, audio_size");
  if (error) throw new Error(error.message);
  const order = (id: string) => (id === "PREVOICE" ? 99 : Number(id.slice(5)));
  return ((data ?? []) as unknown as Sound[]).sort((a, b) => order(a.id) - order(b.id));
}

const audioCache = new Map<string, string>();
export async function loadAudio(s: Sound) {
  const key = `${s.id}:${s.audio_hash}`;
  if (!audioCache.has(key)) {
    const { data, error } = await supabase.from("bell_sounds").select("audio").eq("id", s.id).single();
    if (error || !data?.audio) throw new Error(error?.message ?? "no audio");
    audioCache.set(key, data.audio);
  }
  return audioCache.get(key)!;
}

export function useSounds() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: soundKeys.all, queryFn: fetchSounds, staleTime: Infinity });
  return {
    ...q,
    rename: async (id: string, name: string) => {
      const { error } = await supabase.from("bell_sounds").update({ name, updated_at: new Date().toISOString() }).eq("id", id);
      await qc.invalidateQueries({ queryKey: soundKeys.all });
      return error?.message;
    },
    setAudio: async (id: string, audio: string | null) => {
      const { error } = await supabase.from("bell_sounds").update({ audio, updated_at: new Date().toISOString() }).eq("id", id);
      await qc.invalidateQueries({ queryKey: soundKeys.all });
      return error?.message;
    },
  };
}
