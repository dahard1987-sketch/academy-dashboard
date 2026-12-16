"use client";
import { NotesBoard } from "@features/notes";
import type { TabProps } from "./types";

export function NotesTab({ students, me }: TabProps) {
  return <NotesBoard students={students} me={me.user_id} />;
}
