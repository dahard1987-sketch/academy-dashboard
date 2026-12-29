import { useQuery } from "@tanstack/react-query";
import { must, supabase, type Tables } from "@core";
import type { Shape } from "./Disc";
import type { Question } from "./model";

type Row = Tables<"listening_sets">;
export type ListeningSet = Omit<Row, "script" | "created_at"> & { script: Question[] };

/** 음원 저장소 주소. 로그인 토큰을 함께 보낸다 */
const BASE = process.env.NEXT_PUBLIC_LISTENING_URL || "https://mpick-listening.dahard1987.workers.dev";

/** 배정 화면용 목록(대본 없이). 회차마다 가장 새 버전 */
export const useListeningSets = () => useQuery({
  queryKey: ["listening", "sets"],
  queryFn: async () => {
    const rows = must<Pick<Row, "key" | "version" | "book" | "title" | "blanks" | "sort">[]>(await supabase.from("listening_sets")
      .select("key,version,book,title,blanks,sort").order("book").order("sort").order("key")) ?? [];
    return rows.filter((r) => !rows.some((x) => x.key === r.key && x.version > r.version));
  },
});

/** 회차 하나. version이 없으면 가장 새 것 */
export const useListeningSet = (key: string, version?: number) => useQuery({
  queryKey: ["listening", "set", key, version ?? "new"],
  enabled: !!key,
  staleTime: Infinity, gcTime: 0, // 화면을 여는 동안은 그대로, 다시 열면 새로 받는다(취소된 과제나 새 버전이 남지 않게)
  queryFn: async () => {
    let q = supabase.from("listening_sets").select("*").eq("key", key);
    if (version) q = q.eq("version", version);
    const r = must<Row[]>(await q.order("version", { ascending: false }).limit(1))?.[0];
    return r ? { ...r, script: r.script as unknown as Question[] } satisfies ListeningSet : null;
  },
});

export async function fetchAudio(path: string): Promise<ArrayBuffer> {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(`${BASE}/${path}`, { headers: { authorization: `Bearer ${data.session?.access_token ?? ""}` } });
  if (!r.ok) throw new Error(`audio_${r.status}`);
  return r.arrayBuffer();
}

export type Draft = { words: Record<number, string>; ms: number };
/** 다른 기기에서 풀던 답까지(맞힌 칸만). 없으면 null */
export const useListeningDraft = (assignment: number, student: string, enabled: boolean) => useQuery({
  queryKey: ["listening", "draft", assignment, student],
  enabled, gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, retry: 1,
  queryFn: async () => (must<Pick<Tables<"listening_drafts">, "words" | "ms">[]>(await supabase.from("listening_drafts").select("words,ms")
    .eq("assignment_id", assignment).eq("student_id", student)) ?? [])[0] as unknown as Draft | undefined ?? null,
});
/** 맞힌 칸을 보탠다. 서버에서 합치므로 두 기기에서 풀어도 덮어쓰지 않는다 */
export async function saveListeningDraft(assignment: number, d: Draft) {
  const { error } = await supabase.rpc("listening_save", { p_assignment: assignment, p_words: d.words as never, p_ms: Math.round(d.ms) });
  if (error) throw new Error(error.message);
}

/** 레코드판 한 장. words는 맞힌 단어 순서와 처음 맞힌 날 */
export type Found = { key: string; version: number; book: string; title: string; sort: number; words: Record<string, string>; shape: Shape };
/** 학생이 모은 레코드판 */
export const useListeningShelf = (student: string) => useQuery({
  queryKey: ["listening", "shelf", student], enabled: !!student, staleTime: 0,
  queryFn: async () => must<Found[]>((await supabase.rpc("listening_shelf", { p_student: student })) as never) ?? [],
});
