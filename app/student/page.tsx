"use client";
import { AppShell } from "@apps/shell";
import { StudentHome } from "@apps/home";

export default function StudentPage() {
  return <AppShell roles={["student"]} page="홈">{(me) => <StudentHome me={me} />}</AppShell>;
}
