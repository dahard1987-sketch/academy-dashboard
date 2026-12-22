"use client";
import { RoomsBoard } from "@features/timetable";
import { AppShell } from "@/components/AppShell";

export default function RoomsPage() {
  return <AppShell roles={["director"]} page="강의실 점유">{() => <RoomsBoard />}</AppShell>;
}
