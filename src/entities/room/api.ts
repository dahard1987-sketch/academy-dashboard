import { useQuery } from "@tanstack/react-query";
import { supabase, type Tables } from "@core";

export type RoomData = { room: Tables<"rooms">; home: Pick<Tables<"classes">, "id" | "name">[] };

export const roomKeys = { one: (id: string) => ["room", id] as const };

const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

/** 없는 교실이면 null. home: 이 교실을 기본 교실로 둔 반 */
async function fetchRoom(id: string): Promise<RoomData | null> {
  const [r, c] = await Promise.all([
    supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
    supabase.from("classes").select("id,name").eq("room_id", id).order("sort"),
  ]);
  const room = must(r);
  return room ? { room, home: must(c) } : null;
}

export const useRoom = (id: string) => useQuery({ queryKey: roomKeys.one(id), queryFn: () => fetchRoom(id), enabled: !!id });
