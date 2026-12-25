"use client";
import { ClassLink } from "@entities/class";
import { RoomLink } from "@entities/room";
import { to } from "@core";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AppShell, STAFF } from "@/components/AppShell";
import { dotOf } from "@ui";
import { Skeleton } from "@/components/common";
import { Card, PageContainer, PageHeader, PageSection, Select, Table, buttonClass } from "@/components/ui";
import { addDays, today, useBase, type ClassRow } from "@/lib/data";
import type { Profile } from "@/lib/session";

export default function HandoutsPage() {
  return <AppShell roles={STAFF} page="유인물">{(p) => <Handouts me={p} />}</AppShell>;
}

const thisMonth = () => today().slice(0, 7);
const nextMonth = () => addDays(`${thisMonth()}-28`, 7).slice(0, 7);
const label = (m: string) => `${m.slice(0, 4)}년 ${Number(m.slice(5))}월`;

function ClassTable({ list, month }: { list: ClassRow[]; month: string }) {
  return (
    <Card>
      <Table>
        <thead><tr><th>반</th><th>교실</th><th className="w-40" /></tr></thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id}>
              <td><span className="flex items-center gap-2 text-foreground"><span className={clsx("h-2 w-2 rounded-full", dotOf(c.id))} /><ClassLink c={c} /></span></td>
              <td className="text-foreground-lighter">{c.room_id ? <RoomLink r={{ id: c.room_id }} /> : "교시별"}</td>
              <td className="text-right"><span className="inline-flex gap-1.5">
                <Link href={to.print(c.id, month)} target="_blank" className={buttonClass("default", "tiny")}>유인물</Link>
                <Link href={to.print(c.id, month, "tracker")} target="_blank" className={buttonClass("default", "tiny")}>트래커</Link>
                <Link href={to.print(c.id, month, "ox")} target="_blank" className={buttonClass("default", "tiny")}>숙제 OX</Link>
              </span></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Handouts({ me }: { me: Profile }) {
  const base = useBase();
  const [month, setMonth] = useState(thisMonth());
  const [showOthers, setShowOthers] = useState(false);
  const mine = base?.classes.filter((c) => !!me.teacher_id && c.homeroom_teacher_id === me.teacher_id) ?? [];
  // 담임 반이 없으면(원장 등) 전체를 펼쳐 둔다
  const othersOpen = showOthers || mine.length === 0;
  const others = base?.classes.filter((c) => !mine.includes(c)) ?? [];
  const groups = [
    { title: "초등 월수금", list: others.filter((c) => c.program === "elementary" && c.days === "MWF") },
    { title: "초등 화목", list: others.filter((c) => c.program === "elementary" && c.days !== "MWF") },
    { title: "중등", list: others.filter((c) => c.program === "middle") },
  ].filter((g) => g.list.length);
  return (
    <>
      <PageHeader title="유인물" actions={
        <Select aria-label="월" value={month} onChange={(e) => setMonth(e.target.value)} className="h-[26px] w-36 text-xs">
          {[thisMonth(), nextMonth()].map((m) => <option key={m} value={m}>{label(m)}</option>)}
        </Select>
      } />
      <PageContainer>
        {!base ? <PageSection><Skeleton rows={6} /></PageSection> : (
          <>
            {mine.length > 0 && <PageSection title="담임 반"><ClassTable list={mine} month={month} /></PageSection>}
            {mine.length > 0 && (
              <button type="button" onClick={() => setShowOthers((v) => !v)} aria-expanded={othersOpen}
                className="flex items-center gap-1.5 text-sm text-foreground-light hover:text-foreground">
                <span className={clsx("inline-block transition-transform", othersOpen && "rotate-90")}>▸</span>
                다른 반 {others.length}개 {othersOpen ? "접기" : "펼치기"}
              </button>
            )}
            {othersOpen && groups.map((g) => (
              <PageSection key={g.title} title={g.title}><ClassTable list={g.list} month={month} /></PageSection>
            ))}
          </>
        )}
      </PageContainer>
    </>
  );
}
