import { useQuery } from "@tanstack/react-query";
import { currentTermId, must, supabase, type Tables } from "@core";

export type RoomData = { room: Tables<"rooms">; home: Pick<Tables<"classes">, "id" | "name">[] };

export const roomKeys = { one: (id: string) => ["room", id, currentTermId()] as const };

/** 없는 교실이면 null. home: 이 교실을 기본 교실로 둔 반 */
async function fetchRoom(id: string): Promise<RoomData | null> {
  const [r, c] = await Promise.all([
    supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
    supabase.from("classes").select("id,name").eq("room_id", id).eq("term_id", currentTermId()).order("sort"),
  ]);
  const room = must(r);
  return room ? { room, home: must(c) } : null;
}

export const useRoom = (id: string) => useQuery({ queryKey: roomKeys.one(id), queryFn: () => fetchRoom(id), enabled: !!id });
