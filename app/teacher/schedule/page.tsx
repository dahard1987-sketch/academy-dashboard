import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { ScheduleEditor } from "./ScheduleEditor";

export default function Page() {
  return (
    <AppShell role="teacher" page="일정 편집">
      <Suspense>
        <ScheduleEditor />
      </Suspense>
    </AppShell>
  );
}
