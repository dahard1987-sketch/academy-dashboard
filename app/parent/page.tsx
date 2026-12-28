"use client";
import { Suspense } from "react";
import { AppShell } from "@apps/shell";
import { StudentHome } from "@apps/home";

export default function ParentPage() {
  return <AppShell roles={["parent"]} page="홈">{(me) => <Suspense><StudentHome me={me} /></Suspense>}</AppShell>;
}
