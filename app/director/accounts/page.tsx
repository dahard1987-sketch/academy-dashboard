"use client";
import { AccountsBoard } from "@features/account";
import { AppShell } from "@apps/shell";

export default function AccountsPage() {
  return <AppShell roles={["director"]} page="계정">{() => <AccountsBoard />}</AppShell>;
}
