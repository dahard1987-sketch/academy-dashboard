"use client";
import { CreditsBoard } from "@features/credits";
import type { TabProps } from "./types";

export function CreditsTab({ cls, students, me }: TabProps) {
  return <CreditsBoard key={cls.id} classId={cls.id} students={students} me={me.user_id} />;
}
