import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, type Tables } from "@core";

export type Contact = Tables<"student_contacts">;
export type CNote = Tables<"counseling_notes">;
export type Relation = Contact["relation"];
export const RELATION: Record<string, string> = { father: "아버님", mother: "어머님", other: "기타" };
export const contactName = (c: Pick<Contact, "relation" | "label">) => (c.relation === "other" && c.label ? c.label : RELATION[c.relation]);

export const noteKeys = { students: (ids: string[]) => ["notes", ...ids] as const };

async function fetchAll(ids: string[]) {
  const [n, c, a] = await Promise.all([
    supabase.from("counseling_notes").select("*").in("student_id", ids).order("created_at", { ascending: false }),
    supabase.from("student_contacts").select("*").in("student_id", ids).order("is_primary", { ascending: false }).order("id"),
    supabase.from("profiles").select("user_id,display_name,teacher_id"),
  ]);
  for (const r of [n, c]) if (r.error) throw new Error(r.error.message);
  // 작성자 이름만 실패하면 기록은 그대로 보인다
  return { notes: n.data as CNote[], contacts: c.data as Contact[], authors: (a.data ?? []) as { user_id: string; display_name: string; teacher_id: string | null }[] };
}

type NewNote = Pick<CNote, "student_id" | "kind" | "content" | "created_by"> & Partial<Pick<CNote, "contact_id" | "target" | "target_label" | "contacted_at">>;
/** 보냈지만 응답을 못 받은 기록. 다시 저장할 때 이미 들어갔는지 먼저 대조한다 */
export type SentNote = NewNote & { created_at: string };
/** 고치는 중인 연락처. created_at은 폼을 열 때 정해 두고, 추가가 두 번 되지 않게 대조에 쓴다 */
export type ContactForm = Partial<Contact> & { created_at: string; tried?: boolean };
export const ALREADY = "고치기 전 글이 이미 저장됨";
const time = (v?: string | null) => (v ? new Date(v).getTime() : 0);
const sameNote = (a: NewNote, b: NewNote) => a.content === b.content && a.kind === b.kind && (a.contact_id ?? null) === (b.contact_id ?? null) && time(a.contacted_at) === time(b.contacted_at);

export function useNotes(ids: string[]) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: noteKeys.students(ids), queryFn: () => fetchAll(ids), enabled: ids.length > 0 });
  const done = () => q.refetch();

  const addNote = async (row: NewNote, sent?: SentNote): Promise<{ error?: string; sent?: SentNote }> => {
    /** 같은 제출로 들어간 행. 연결이 끊겨 브라우저가 요청을 다시 보냈으면 두 개가 되므로 하나만 남긴다 */
    const landed = async (x: SentNote) => {
      const r = await supabase.from("counseling_notes").select("*").eq("student_id", x.student_id).eq("created_by", x.created_by ?? "").eq("created_at", x.created_at).order("id");
      const extra = (r.data ?? []).slice(1).filter((y) => sameNote(y as CNote, r.data![0] as CNote)).map((y) => y.id);
      const del = extra.length ? await supabase.from("counseling_notes").delete().in("id", extra) : null;
      return { data: r.data ?? [], error: r.error ?? del?.error };
    };
    if (sent) {
      const { data, error } = await landed(sent);
      if (error) return { error: error.message, sent };
      if (data.length) { await done(); return sameNote(row, data[0] as CNote) ? {} : { error: ALREADY }; }
    }
    const next = { ...row, created_at: sent?.created_at ?? new Date().toISOString() };
    const { error } = await supabase.from("counseling_notes").insert(next);
    if (error) return { error: error.message, sent: error.code ? undefined : next };
    const check = await landed(next); // 확인하지 못하면 다음 저장 때 대조부터 다시 한다
    await done();
    return check.error ? { error: check.error.message, sent: next } : {};
  };
  const removeNote = async (id: number) => {
    const { error } = await supabase.from("counseling_notes").delete().eq("id", id);
    if (!error) await done();
    return error?.message;
  };

  /** 주상담은 학생마다 하나만 허용된다(DB 제약). 내용 저장, 기존 해제, 새 지정 순서로 보낸다. 실패하면 그때까지의 폼을 돌려준다 */
  const saveContact = async (student_id: string, f: ContactForm): Promise<{ error?: string; form: ContactForm }> => {
    const form = { ...f };
    const run = async () => {
      const list = async () => {
        const { data, error } = await supabase.from("student_contacts").select("*").eq("student_id", student_id);
        if (error) throw new Error(error.message);
        return data as Contact[];
      };
      const primary = async (id: number, is_primary: boolean) => (await supabase.from("student_contacts").update({ is_primary }).eq("id", id)).error?.message;
      // 새 연락처가 들어간 행. 브라우저가 요청을 다시 보내 똑같은 행이 더 있으면 하나만 남긴다
      const settle = async () => {
        const [first, ...rest] = (await list()).filter((c) => time(c.created_at) === time(form.created_at)).sort((a, b) => a.id - b.id);
        const twins = rest.filter((c) => c.relation === first.relation && c.label === first.label && c.phone === first.phone).map((c) => c.id);
        if (twins.length) { const { error } = await supabase.from("student_contacts").delete().in("id", twins); if (error) throw new Error(error.message); }
        form.id = first?.id;
      };
      if (!form.id && form.tried) await settle();
      const row = { student_id, relation: form.relation ?? "mother", label: form.label || null, phone: form.phone || null, ...(form.is_primary ? {} : { is_primary: false }) };
      form.tried = true;
      if (form.id) {
        const { error } = await supabase.from("student_contacts").update(row).eq("id", form.id);
        if (error) return error.message;
      } else {
        const { error } = await supabase.from("student_contacts").insert({ ...row, created_at: form.created_at });
        if (error) return error.message;
        await settle();
        if (!form.id) return "저장되지 않음";
      }
      if (!form.is_primary) return;
      const old = (await list()).find((c) => c.is_primary);
      if (old?.id === form.id) return;
      if (old) { const e = await primary(old.id, false); if (e && (await list()).some((c) => c.is_primary)) return e; } // 해제됐는데 응답만 잃었으면 이어서 지정한다
      const error = await primary(form.id!, true);
      if (!error) return;
      const now = (await list()).find((c) => c.is_primary);
      if (now?.id === form.id) return; // 응답만 잃었다
      if (old && !now) await primary(old.id, true); // 주상담이 비지 않게 되돌린다
      return error;
    };
    const error = await run().catch((e: Error) => e.message);
    await done();
    void qc.invalidateQueries({ queryKey: ["student", student_id] });
    return { error, form };
  };
  const removeContact = async (id: number) => {
    const { error } = await supabase.from("student_contacts").delete().eq("id", id);
    if (!error) await done();
    return error?.message;
  };
  return { ...q, addNote, removeNote, saveContact, removeContact };
}
