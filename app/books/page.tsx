"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { currentTermId } from "@core";
import { TextbookBoard, type BookFilters } from "@features/textbooks";
import { AppShell, STAFF } from "@apps/shell";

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
  return <AppShell roles={STAFF} page="교재 사용 이력">{(me) => <TextbookBoard key={me.user_id} filters={filters} me={me.user_id} />}</AppShell>;
}
