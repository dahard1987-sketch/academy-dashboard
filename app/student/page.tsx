"use client";
import { AppShell } from "@/components/AppShell";
import { StudentHome } from "@/components/StudentHome";

export default function StudentPage() {
  return <AppShell roles={["student"]} page="홈">{(me) => <StudentHome me={me} />}</AppShell>;
}
