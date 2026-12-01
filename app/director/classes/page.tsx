import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ClassBoard } from "./ClassBoard";

export default function Page() {
  return (
    <AppShell role="director" page="반 편성">
      <Suspense><ClassBoard /></Suspense>
    </AppShell>
  );
}
