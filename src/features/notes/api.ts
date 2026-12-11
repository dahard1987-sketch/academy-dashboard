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
    supabase.from("profiles").select("user_id,display_name"),
  ]);
  for (const r of [n, c, a]) if (r.error) throw new Error(r.error.message);
  return { notes: n.data as CNote[], contacts: c.data as Contact[], authors: (a.data ?? []) as { user_id: string; display_name: string }[] };
}

export function useNotes(ids: string[]) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: noteKeys.students(ids), queryFn: () => fetchAll(ids), enabled: ids.length > 0 });
  const done = () => q.refetch();
  return {
    ...q,
    addNote: async (row: Pick<CNote, "student_id" | "kind" | "content" | "created_by"> & Partial<Pick<CNote, "contact_id" | "target" | "target_label" | "contacted_at">>) => {
      const { error } = await supabase.from("counseling_notes").insert(row); await done(); return error?.message;
    },
    removeNote: async (id: number) => { await supabase.from("counseling_notes").delete().eq("id", id); await done(); },
    saveContact: async (c: Partial<Contact> & { student_id: string }) => {
      if (c.is_primary) await supabase.from("student_contacts").update({ is_primary: false }).eq("student_id", c.student_id).neq("id", c.id ?? -1);
      const row = { student_id: c.student_id, relation: c.relation ?? "mother", label: c.label || null, phone: c.phone || null, is_primary: !!c.is_primary };
      const { error } = c.id ? await supabase.from("student_contacts").update(row).eq("id", c.id) : await supabase.from("student_contacts").insert(row);
      await done(); void qc.invalidateQueries({ queryKey: ["student"] }); return error?.message;
    },
    removeContact: async (id: number) => { await supabase.from("student_contacts").delete().eq("id", id); await done(); },
  };
}
