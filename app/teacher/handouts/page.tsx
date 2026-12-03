"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AppShell, STAFF } from "@/components/AppShell";
import { dotOf } from "@/components/Timetable";
import { Skeleton } from "@/components/common";
import { Card, PageContainer, PageHeader, PageSection, Select, Table, buttonClass } from "@/components/ui";
import { addDays, today, useBase } from "@/lib/data";

export default function HandoutsPage() {
  return <AppShell roles={STAFF} page="유인물">{() => <Handouts />}</AppShell>;
}

const thisMonth = () => today().slice(0, 7);
const nextMonth = () => addDays(`${thisMonth()}-28`, 7).slice(0, 7);
const label = (m: string) => `${m.slice(0, 4)}년 ${Number(m.slice(5))}월`;

function Handouts() {
  const base = useBase();
  const [month, setMonth] = useState(thisMonth());
  const groups = base ? [
    { title: "초등 월수금", list: base.classes.filter((c) => c.program === "elementary" && c.days === "MWF") },
    { title: "초등 화목", list: base.classes.filter((c) => c.program === "elementary" && c.days !== "MWF") },
    { title: "중등", list: base.classes.filter((c) => c.program === "middle") },
  ] : [];
  return (
    <>
      <PageHeader title="유인물" actions={
        <Select aria-label="월" value={month} onChange={(e) => setMonth(e.target.value)} className="h-[26px] w-36 text-xs">
          {[thisMonth(), nextMonth()].map((m) => <option key={m} value={m}>{label(m)}</option>)}
        </Select>
      } />
      <PageContainer>
        {!base ? <PageSection><Skeleton rows={6} /></PageSection> : groups.map((g) => (
          <PageSection key={g.title} title={g.title}>
            <Card>
              <Table>
                <thead><tr><th>반</th><th>교실</th><th className="w-40" /></tr></thead>
                <tbody>
                  {g.list.map((c) => (
                    <tr key={c.id}>
                      <td><span className="flex items-center gap-2 text-foreground"><span className={clsx("h-2 w-2 rounded-full", dotOf(c.id))} />{c.name}</span></td>
                      <td className="text-foreground-lighter">{c.room_id ?? "교시별"}</td>
                      <td className="text-right"><span className="inline-flex gap-1.5">
                        <Link href={`/print/handout?class=${encodeURIComponent(c.id)}&month=${month}`} target="_blank" className={buttonClass("default", "tiny")}>유인물</Link>
                        <Link href={`/print/handout?class=${encodeURIComponent(c.id)}&month=${month}&doc=tracker`} target="_blank" className={buttonClass("default", "tiny")}>트래커</Link>
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </PageSection>
        ))}
      </PageContainer>
    </>
  );
}
