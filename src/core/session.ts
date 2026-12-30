"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { dropDrafts } from "./drafts";
import { queryClient } from "./query";
import { to } from "./links";

export type Role = "teacher" | "student" | "parent" | "director";
export type Profile = {
  user_id: string;
  login_id: string;
  role: Role;
  display_name: string;
  teacher_id: string | null;
  student_id: string | null;
};

let cached: Profile | null | undefined;
let lastUser: string | null | undefined; // undefined = 아직 모름

/** 로그인한 사람이 바뀌면 앞사람의 미저장 입력과 조회 결과를 버린다 */
function userChanged(id: string | null) {
  const other = !!lastUser && lastUser !== id;
  if (other) { dropDrafts(); void queryClient.cancelQueries(); queryClient.clear(); }
  lastUser = id;
  return other;
}

export async function loadProfile(): Promise<Profile | null> {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return (cached = null);
  if (cached && cached.user_id === s.session.user.id) return cached;
  const { data } = await supabase.from("profiles").select("*").eq("user_id", s.session.user.id).maybeSingle();
  // 기다리는 사이 다른 사람으로 바뀌었으면 앞사람 것을 남기지 않는다
  const { data: after } = await supabase.auth.getSession();
  if (after.session?.user.id !== s.session.user.id) return loadProfile();
  return (cached = (data as Profile) ?? null);
}

export async function signOut() {
  cached = null;
  dropDrafts();
  await supabase.auth.signOut();
}

/** 역할별 첫 화면 */
export const homeOf = (role: Role) => ({ director: to.director(), teacher: to.teacherHome(), student: to.studentHome(), parent: to.parentHome() })[role];

/** 현재 로그인 프로필. undefined = 확인 중, null = 로그인 안 됨 */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null | undefined>(cached);
  useEffect(() => {
    let alive = true;
    loadProfile().then((p) => alive && setProfile(p));
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      if (userChanged(session?.user.id ?? null)) setProfile(undefined); // 앞사람의 화면을 바로 지운다
      cached = undefined;
      loadProfile().then((p) => alive && setProfile(p));
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return profile;
}
