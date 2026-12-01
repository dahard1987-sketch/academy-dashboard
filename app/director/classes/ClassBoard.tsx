"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search, UserPlus, X } from "lucide-react";
import { subjectTint } from "@/lib/subject";
import { Admonition, Avatar, Badge, Button, Card, CardHeader, EmptyState, Input, Meter, Select } from "@/components/ui";
import { SUBJECT_LABEL, Subject, classes as seed, studentOf, teacherOf } from "@/lib/mock";

const WAITLIST = [
  { id: "w1", name: "백시온", grade: "중2", school: "누리중", want: "eng" as Subject },
  { id: "w2", name: "여다온", grade: "중2", school: "가람중", want: "math" as Subject },
  { id: "w3", name: "추로하", grade: "고1", school: "한별고", want: "eng" as Subject },
  { id: "w4", name: "탁준서", grade: "중3", school: "새빛중", want: "sci" as Subject },
];
const fresh = () => Object.fromEntries(seed.map((c) => [c.id, [...c.studentIds]]));

export function ClassBoard() {
  const [roster, setRoster] = useState<Record<string, string[]>>(fresh);
  const [wait, setWait] = useState(WAITLIST);
  const [sel, setSel] = useState("c4");
  const [q, setQ] = useState("");
  const [log, setLog] = useState<string[]>([]);

  const cls = seed.find((c) => c.id === sel)!;
  const ids = roster[sel];
  const person = (id: string) => {
    const w = WAITLIST.find((x) => x.id === id);
    if (w) return { name: w.name, meta: `${w.school} ${w.grade}`, isNew: true };
    const s = studentOf(id);
    return { name: s.name, meta: `${s.school} ${s.grade}`, isNew: false };
  };
  const siblings = seed.filter((c) => c.subject === cls.subject && c.id !== sel);
  const overCount = useMemo(() => seed.filter((c) => roster[c.id].length > c.capacity).length, [roster]);
  const bySubject = (Object.keys(SUBJECT_LABEL) as Subject[]).map((s) => [s, seed.filter((c) => c.subject === s && c.name.includes(q.trim()))] as const);

  const push = (m: string) => setLog((l) => [m, ...l].slice(0, 6));
  const move = (sid: string, to: string) => {
    setRoster((r) => ({ ...r, [sel]: r[sel].filter((x) => x !== sid), [to]: [...r[to], sid] }));
    push(`${person(sid).name}: ${cls.name} → ${seed.find((c) => c.id === to)!.name}`);
  };
  const remove = (sid: string) => { setRoster((r) => ({ ...r, [sel]: r[sel].filter((x) => x !== sid) })); push(`${person(sid).name}: ${cls.name}에서 제외`); };
  const assign = (wid: string) => { setRoster((r) => ({ ...r, [sel]: [...r[sel], wid] })); setWait((w) => w.filter((x) => x.id !== wid)); push(`${person(wid).name}: 대기 → ${cls.name}`); };

  return (
    <div className="flex h-full">
      {/* 반 목록 (Table Editor 사이드 목록) */}
      <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r bg-background-sidebar md:flex">
        <div className="border-b px-3 py-3">
          <p className="mb-2 px-1 text-sm text-foreground">반 편성</p>
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="반 검색" className="h-[26px] pl-7 text-xs" />
          </div>
        </div>
        {bySubject.map(([s, list]) => list.length > 0 && (
          <div key={s} className="border-b px-3 py-3 last:border-0">
            <p className="mb-1.5 px-2 text-xs text-foreground-lighter">{SUBJECT_LABEL[s]}</p>
            <ul className="flex flex-col gap-px">
              {list.map((c) => {
                const n = roster[c.id].length;
                return (
                  <li key={c.id}>
                    <button onClick={() => setSel(c.id)} aria-current={sel === c.id}
                      className={clsx("flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-sm", sel === c.id ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200 hover:text-foreground")}>
                      <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", subjectTint[c.subject].dot)} />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className={clsx("tabular text-xs", n > c.capacity ? "text-destructive-600" : "text-foreground-muted")}>{n}/{c.capacity}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1000px] space-y-6 px-4 py-6 sm:px-6 xl:px-10">
          <div className="md:hidden">
            <Select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="반 선택">
              {seed.map((c) => <option key={c.id} value={c.id}>{c.name} ({roster[c.id].length}/{c.capacity})</option>)}
            </Select>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="heading-title">{cls.name}</h1>
              <p className="mt-1 text-sm text-foreground-light">{teacherOf(cls.teacherId).name} · {cls.level} · 정원 {cls.capacity}명</p>
            </div>
            <div className="flex items-center gap-2">
              <Button disabled={!log.length} onClick={() => { setRoster(fresh()); setWait(WAITLIST); setLog([]); }}>되돌리기</Button>
              <Button variant="primary" disabled={!log.length || overCount > 0}>저장</Button>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Meter value={(ids.length / cls.capacity) * 100} tone={ids.length > cls.capacity ? "destructive" : ids.length / cls.capacity >= 0.9 ? "warning" : "brand"} className="flex-1" />
            <span className="tabular text-sm text-foreground-light">{ids.length}/{cls.capacity}명</span>
            {ids.length > cls.capacity ? <Badge tone="destructive">{ids.length - cls.capacity}명 초과</Badge> : <Badge tone="success">여유 {cls.capacity - ids.length}</Badge>}
          </div>
          {overCount > 0 && <Admonition type="warning" title={`정원 초과 ${overCount}개 반`} />}

          <Card>
            <CardHeader title={`학생 ${ids.length}`} />
            <ul className="divide-y">
              {ids.map((sid) => {
                const p = person(sid);
                return (
                  <li key={sid} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-foreground">{p.name}{p.isNew && <Badge tone="brand" className="ml-2">신규</Badge>}</p>
                      <p className="text-xs text-foreground-lighter">{p.meta}</p>
                    </div>
                    {siblings.length > 0 && (
                      <Select aria-label={`${p.name} 다른 반으로 이동`} value="" onChange={(e) => e.target.value && move(sid, e.target.value)} className="h-[26px] w-[120px] text-xs">
                        <option value="">이동</option>
                        {siblings.map((c) => <option key={c.id} value={c.id}>{c.name} ({roster[c.id].length}/{c.capacity})</option>)}
                      </Select>
                    )}
                    <button onClick={() => remove(sid)} className="rounded-md p-1 text-foreground-lighter hover:bg-surface-300 hover:text-destructive-600" aria-label={`${p.name} 반에서 제외`}><X size={14} /></button>
                  </li>
                );
              })}
            </ul>
            {ids.length === 0 && <div className="p-5"><EmptyState title="학생 없음" /></div>}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title={`대기 ${wait.length}`} />
              <ul className="divide-y">
                {wait.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-foreground">{w.name}</p>
                      <p className="text-xs text-foreground-lighter">{w.school} {w.grade} · {SUBJECT_LABEL[w.want]} 희망</p>
                    </div>
                    <Button onClick={() => assign(w.id)}><UserPlus />배정</Button>
                  </li>
                ))}
              </ul>
              {wait.length === 0 && <p className="px-5 py-6 text-center text-sm text-foreground-lighter">없음</p>}
            </Card>
            <Card>
              <CardHeader title="변경" />
              <ul className="space-y-1.5 px-5 py-4 font-mono text-xs text-foreground-light">
                {log.length === 0 ? <li className="font-sans text-sm text-foreground-lighter">없음</li> : log.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
