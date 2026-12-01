import { AppShell } from "@/components/AppShell";
import { RoomBoard } from "./RoomBoard";

export default function Page() {
  return (
    <AppShell role="director" page="강의실 점유">
      <RoomBoard />
    </AppShell>
  );
}
