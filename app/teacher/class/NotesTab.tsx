"use client";
import { NotesBoard } from "@features/notes";
import type { TabProps } from "./types";

export function NotesTab({ cls, students, me }: TabProps) {
  return <NotesBoard key={cls.id} students={students} me={me.user_id} />;
}
