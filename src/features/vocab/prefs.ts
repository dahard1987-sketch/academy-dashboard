import { supabase, type TablesInsert } from "@core";

type Json = TablesInsert<"user_prefs">["vocab"];
/** 로그인한 계정의 단어 학습 설정. 저장한 적이 없으면 null */
export async function loadPrefs(user: string) {
  const { data, error } = await supabase.from("user_prefs").select("vocab").eq("user_id", user).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.vocab ?? null) as Record<string, unknown> | null;
}
export async function savePrefs(user: string, vocab: object) {
  const { error } = await supabase.from("user_prefs").upsert({ user_id: user, vocab: vocab as Json, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
