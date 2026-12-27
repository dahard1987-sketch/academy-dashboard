"use client";
import { AppShell } from "@apps/shell";
import { StudentHome } from "@apps/home";

export default function ParentPage() {
  return <AppShell roles={["parent"]} page="홈">{(me) => <StudentHome me={me} />}</AppShell>;
}
