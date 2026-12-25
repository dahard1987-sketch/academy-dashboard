import {
  fetchAll, insertOnce, kstDate, supabase, termRange,
  type InsertResult, type Sent, type Tables,
} from "@core";

type Use = Tables<"textbook_uses">;
export type TextbookUse = Use & { kind: "개인" | "반" };
export type TextbookInput = Pick<Use, "title" | "class_id" | "historical_class_name" | "student_id" | "teacher_id" | "start_date" | "end_date" | "note" | "vocab_book_id">;
export type BookFilters = { term: string; class?: string; student?: string; teacher?: string; title?: string };
export type BookClass = Pick<Tables<"classes">, "id" | "name" | "term_id">;
export type BookStudent = Pick<Tables<"students">, "id" | "name_ko" | "name_en">;
export type BookTeacher = Pick<Tables<"teachers">, "id" | "name">;
type Enrollment = Pick<Tables<"enrollment_history">, "class_id" | "started_at" | "ended_at"> & { classes: { term_id: string } };
type Period = { firstDay: string; end: number };

export const bookKeys = {
  uses: ["textbooks", "uses"] as const,
  titles: ["textbooks", "titles"] as const,
  classes: ["textbooks", "classes"] as const,
  students: ["textbooks", "students"] as const,
  teachers: ["textbooks", "teachers"] as const,
  vocab: ["textbooks", "vocab"] as const,
};

const midnight = (date: string) => Date.parse(`${date}T00:00:00+09:00`);

async function enrollmentPeriods(student: string, classId?: string) {
  const enrollments = await fetchAll<Enrollment>((from, to) => {
    const q = supabase.from("enrollment_history").select("class_id,started_at,ended_at,classes!inner(term_id)").eq("student_id", student);
    if (classId) q.eq("class_id", classId);
    return q.order("id").range(from, to);
  });
  const periods = new Map<string, Period[]>();
  for (const enrollment of enrollments) {
    const { class_id, started_at, ended_at, classes } = enrollment;
    const termEnd = midnight(termRange(classes.term_id).end);
    const end = ended_at ? Math.min(Date.parse(ended_at), termEnd) : termEnd;
    if (Date.parse(started_at) >= end) continue;
    const period = { firstDay: kstDate(started_at), end };
    const existing = periods.get(class_id);
    if (existing) existing.push(period);
    else periods.set(class_id, [period]);
  }
  return periods;
}

export async function listTextbookUses(filters: BookFilters): Promise<TextbookUse[]> {
  const term = filters.term === "all" ? null : termRange(filters.term);
  const read = (classIds?: string[]) => fetchAll<Use>((from, to) => {
    const q = supabase.from("textbook_uses").select("*");
    if (term) q.lt("start_date", term.end).or(`end_date.is.null,end_date.gte.${term.start}`);
    if (filters.class) q.eq("class_id", filters.class);
    if (filters.teacher) q.eq("teacher_id", filters.teacher);
    if (filters.title) q.eq("title", filters.title);
    if (classIds) q.is("student_id", null).in("class_id", classIds);
    else if (filters.student) q.eq("student_id", filters.student);
    return q.order("start_date", { ascending: false }).order("id", { ascending: false }).range(from, to);
  });

  const readClassUses = async (student: string) => {
    const periods = await enrollmentPeriods(student, filters.class);
    const ids = [...periods.keys()];
    const matches: Use[] = [];
    // IN 조건의 URL 길이를 제한하고 날짜 비교는 반별 수강 구간마다 한다.
    for (let from = 0; from < ids.length; from += 50) {
      const rows = await read(ids.slice(from, from + 50));
      for (const row of rows) {
        // 교재 기간, 수강 기간, 고른 학기가 함께 겹쳐야 한다(끝일은 그날 하루 포함)
        if (row.class_id && periods.get(row.class_id)?.some(({ firstDay, end }) => {
          const from = Math.max(midnight(row.start_date), midnight(firstDay), term ? midnight(term.start) : -Infinity);
          const until = Math.min(row.end_date ? midnight(row.end_date) + 864e5 : Infinity, end, term ? midnight(term.end) : Infinity);
          return from < until;
        })) matches.push(row);
      }
    }
    return matches;
  };

  const [rows, classUses] = await Promise.all([read(), filters.student ? readClassUses(filters.student) : []]);
  return rows.concat(classUses)
    .sort((a, b) => b.start_date.localeCompare(a.start_date) || b.id - a.id)
    .map((row) => ({ ...row, kind: row.student_id ? "개인" : "반" }));
}

export const listBookClasses = () => fetchAll<BookClass>((from, to) => supabase.from("classes")
  .select("id,name,term_id").order("name").order("id").range(from, to));

export const listBookStudents = () => fetchAll<BookStudent>((from, to) => supabase.from("students")
  .select("id,name_ko,name_en").order("name_ko").order("name_en").order("id").range(from, to));

export const listBookTeachers = () => fetchAll<BookTeacher>((from, to) => supabase.from("teachers")
  .select("id,name").order("name").order("id").range(from, to));

/** 단어장(단어 학습, 단어시험지와 같은 교재) */
export const listVocabBooks = async () => {
  const { data, error } = await supabase.from("vocab_books").select("id,title").order("sort");
  if (error) throw new Error(error.message);
  return data;
};

export async function listBookTitles() {
  const rows = await fetchAll<Pick<Use, "title">>((from, to) => supabase.from("textbook_uses")
    .select("title").order("id").range(from, to));
  return [...new Set(rows.map(({ title }) => title.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
}

type NewUse = TextbookInput & { created_by: string };

export function addTextbookUse(input: TextbookInput, me: string, sent?: Sent): Promise<InsertResult> {
  return insertOnce([{ ...input, created_by: me }], sent, {
    find: async (at) => ({ data: await fetchAll<Use>((from, to) => supabase.from("textbook_uses").select("*")
      .eq("created_by", me).eq("created_at", at).order("id").range(from, to)), error: null }),
    insert: (rows, at) => supabase.from("textbook_uses").insert((rows as NewUse[]).map((row) => ({ ...row, created_at: at }))),
    remove: (ids) => supabase.from("textbook_uses").delete().in("id", ids),
    used: () => false,
  });
}

export async function updateTextbookUse(id: number, input: TextbookInput): Promise<InsertResult> {
  const { data, error } = await supabase.from("textbook_uses").update(input).eq("id", id).select("id").maybeSingle();
  if (error) return { error: error.message };
  return data ? {} : { error: "교재 사용 이력 없음" };
}

export async function deleteTextbookUse(id: number): Promise<InsertResult> {
  const { error } = await supabase.from("textbook_uses").delete().eq("id", id);
  return { error: error?.message };
}
