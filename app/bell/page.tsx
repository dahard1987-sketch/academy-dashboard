"use client";
import { AppShell, STAFF } from "@/components/AppShell";
import { BellPage } from "@features/bell";

export default function Page() {
  return <AppShell roles={STAFF} page="종">{() => <BellPage />}</AppShell>;
}
