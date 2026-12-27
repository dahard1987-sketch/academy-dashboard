"use client";
import "./words.css";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { to, useProfile } from "@core";
import { NoTest, SheetMaker } from "@features/wordsheet";

export default function WordSheetPage() {
  return <Suspense><Gate /></Suspense>;
}

function Gate() {
  const profile = useProfile();
  const router = useRouter();
  const test = Number(useSearchParams().get("test"));
  const staff = !!profile && (profile.role === "teacher" || profile.role === "director");
  useEffect(() => {
    if (profile === null) router.replace(to.login());
    else if (profile && !staff) router.replace("/");
  }, [profile, staff, router]);
  if (staff) return test > 0 ? <SheetMaker testId={test} /> : <NoTest />;
  return <div className="min-h-dvh bg-background" />;
}
