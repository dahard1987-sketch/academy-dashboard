"use client";
import { AppShell, STAFF } from "@apps/shell";
import { BellPage } from "@features/bell";

export default function Page() {
  return <AppShell roles={STAFF} page="종">{(p) => <BellPage userId={p.user_id} canEdit={p.role === "director"} />}</AppShell>;
}
