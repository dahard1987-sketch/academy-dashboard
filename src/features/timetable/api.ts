import { useQuery, useQueryClient } from "@tanstack/react-query";
import { currentTermId, insertOnce, must, supabase, type InsertResult, type Sent, type Tables } from "@core";
import { classKeys } from "@entities/class";

export type Slot = Pick<Tables<"timetable_slots">, "id" | "class_id" | "weekday" | "start_time" | "end_time" | "course_id" | "teacher_id" | "room_id"> & {
  courses: { name: string } | null;
};
/** 편집 폼. 시각은 HH:MM */
export type SlotForm = { class_id: string; weekday: number; start_time: string; end_time: string; course_name: string; teacher_id: string; room_id: string };

const SELECT = "id,class_id,weekday,start_time,end_time,course_id,teacher_id,room_id,courses(name)";
export const slotKeys = { all: ["timetable_slots"] as const };

/** 한 학기(기본 오늘 학기)의 시간표(수백 행). 화면마다 걸러 쓴다 */
export const useSlots = (term?: string) => {
  const t = term ?? currentTermId();
  return useQuery({
    queryKey: [...slotKeys.all, t],
    queryFn: async () => must<Slot[]>(await supabase.from("timetable_slots").select(`${SELECT},classes!inner(term_id)`)
      .eq("classes.term_id", t).order("weekday").order("start_time").order("id")),
  });
};

export const formOf = (s: Slot): SlotForm => ({
  class_id: s.class_id, weekday: s.weekday, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5),
  course_name: s.courses?.name ?? "", teacher_id: s.teacher_id ?? "", room_id: s.room_id ?? "",
});
/** DB가 돌려주는 모양(HH:MM:SS)으로 보내야 같은 행인지 대조할 수 있다 */
const sec = (t: string) => (t.length === 5 ? `${t}:00` : t);
const errText = (e: { message: string; code?: string }) => (e.code === "23514" ? "종료가 시작보다 늦어야 함" : e.message);

/** 과목 이름 → id. 없으면 만든다. 같은 이름을 누가 먼저 만들었으면 다시 찾는다 */
async function courseId(name: string): Promise<number | null> {
  const n = name.trim();
  if (!n) return null;
  const find = async () => must<{ id: number } | null>(await supabase.from("courses").select("id").eq("name", n).maybeSingle());
  const found = await find();
  if (found) return found.id;
  const made = await supabase.from("courses").insert({ name: n, textbook: n }).select("id").single();
  if (!made.error) return made.data.id;
  if (made.error.code === "23505") { const again = await find(); if (again) return again.id; }
  throw new Error(made.error.message);
}

export function useSlotActions() {
  const qc = useQueryClient();
  const changed = async (classIds: string[]) => {
    await qc.invalidateQueries({ queryKey: slotKeys.all });
    classIds.forEach((id) => qc.invalidateQueries({ queryKey: classKeys.peek(id) }));
  };

  const add = async (f: SlotForm, sent?: Sent): Promise<InsertResult> => {
    let course_id: number | null;
    try { course_id = await courseId(f.course_name); } catch (e) { return { error: String(e instanceof Error ? e.message : e), sent }; }
    const row = { class_id: f.class_id, weekday: f.weekday, start_time: sec(f.start_time), end_time: sec(f.end_time),
      course_id, teacher_id: f.teacher_id || null, room_id: f.room_id || null };
    const r = await insertOnce([row], sent, {
      find: (at) => supabase.from("timetable_slots").select("*").eq("created_at", at), // 반을 바꿔 다시 보내도 처음 제출을 찾는다
      insert: (rows, at) => supabase.from("timetable_slots").insert(rows.map((x) => ({ ...x, created_at: at })) as never),
      remove: (ids) => supabase.from("timetable_slots").delete().in("id", ids),
      used: () => false,
    });
    await changed([f.class_id]);
    return r.error ? { ...r, error: /check constraint/.test(r.error) ? errText({ message: r.error, code: "23514" }) : r.error } : r;
  };

  /** 바뀐 칸만 보낸다. 다른 사람이 고친 다른 칸은 그대로 남는다 */
  const update = async (orig: Slot, f: SlotForm): Promise<InsertResult> => {
    const o = formOf(orig);
    const patch: Partial<Tables<"timetable_slots">> = {};
    try {
      if (f.course_name.trim() !== o.course_name) patch.course_id = await courseId(f.course_name);
    } catch (e) { return { error: String(e instanceof Error ? e.message : e) }; }
    if (f.class_id !== o.class_id) patch.class_id = f.class_id;
    if (f.weekday !== o.weekday) patch.weekday = f.weekday;
    if (f.start_time !== o.start_time) patch.start_time = sec(f.start_time);
    if (f.end_time !== o.end_time) patch.end_time = sec(f.end_time);
    if (f.teacher_id !== o.teacher_id) patch.teacher_id = f.teacher_id || null;
    if (f.room_id !== o.room_id) patch.room_id = f.room_id || null;
    if (!Object.keys(patch).length) return {};
    const { data, error } = await supabase.from("timetable_slots").update(patch).eq("id", orig.id).select("id");
    if (!error) await changed([orig.class_id, f.class_id]);
    if (error) return { error: errText(error) };
    return data?.length ? {} : { error: "수업이 이미 지워짐" };
  };

  const remove = async (s: Slot) => {
    const { error } = await supabase.from("timetable_slots").delete().eq("id", s.id);
    if (!error) await changed([s.class_id]);
    return error?.message;
  };

  return { add, update, remove };
}

export const listTeacherSlots = (tid: string | null, term: string) =>
  supabase.from("timetable_slots").select(`${SELECT},classes!inner(term_id)`).eq("teacher_id", tid ?? "").eq("classes.term_id", term).returns<Slot[]>();

export const listClassSlots = (classIds: string[]) =>
  supabase.from("timetable_slots").select(SELECT).in("class_id", classIds).returns<Slot[]>();

export const listHandoutSlots = (classId: string) =>
  supabase.from("timetable_slots").select("weekday,start_time,end_time,teacher_id,room_id,courses(name,textbook)").eq("class_id", classId);
