"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { currentTermId } from "@core";
import { TextbookBoard, type BookFilters } from "@features/textbooks";
import { AppShell, STAFF } from "@/components/AppShell";
import { useBase } from "@/lib/data";

export default function BooksPage() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const query = useSearchParams();
  const term = query.get("term") ?? "";
  const filters: BookFilters = {
    term: term === "all" || /^[1-9]\d{3}-(spring|summer|fall|winter)$/.test(term) ? term : currentTermId(),
    class: query.get("class") || undefined,
    student: query.get("student") || undefined,
    teacher: query.get("teacher") || undefined,
    title: query.get("title") || undefined,
  };
  return <AppShell roles={STAFF} page="교재 사용 이력">{(me) => <Body key={me.user_id} filters={filters} me={me.user_id} />}</AppShell>;
}

function Body({ filters, me }: { filters: BookFilters; me: string }) {
  const base = useBase();
  return <TextbookBoard filters={filters} me={me} baseTeachers={base?.teachers ?? null} />;
}
