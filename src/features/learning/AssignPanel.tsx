"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { LoadError, Skeleton, Admonition, Button, Card, CardHeader } from "@ui";
import { AssignForm, type Target } from "./AssignForm";
import { GivenItem } from "./GivenItem";
import { idOf, useGiven, useRemoveGiven, type ActivityOption } from "./api";

/** 온라인 과제 목록과 새 과제. 반이면 그 반 과제, 학생들이면 그 학생들의 개인 과제 */
export function AssignPanel({ target, activities }: { target: Target; activities: ActivityOption[] }) {
  const q = useGiven("classId" in target ? target : { students: target.students.map((s) => s.id) });
  const [adding, setAdding] = useState(false);
  const { remove, err } = useRemoveGiven();
  return (
    <Card>
      <CardHeader title="온라인 과제" action={<Button size="tiny" aria-label="과제 추가" onClick={() => setAdding((x) => !x)}><Plus size={14} /></Button>} />
      {err && <Admonition type="destructive" title={err} className="m-4" />}
      {adding && activities.length > 0 && <AssignForm activities={activities} target={target} onDone={() => setAdding(false)} />}
      {q.isPending ? <div className="p-4"><Skeleton rows={2} /></div> : !q.data ? <LoadError onRetry={() => void q.refetch()} /> : (
        <ul className="divide-y">
          {q.data.map((a) => <GivenItem key={a.id} a={a} label={activities.find((x) => idOf(x) === idOf({ app: a.app, key: a.activity }))?.label} onRemove={remove} />)}
        </ul>
      )}
    </Card>
  );
}
