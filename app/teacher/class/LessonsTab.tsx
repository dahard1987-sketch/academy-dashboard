"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { to } from "@core";
import { LessonCheckPanel, useHomeworkRecords } from "@features/homework";
import { LessonsBoard, useLessons } from "@features/lessons";
import { LoadError } from "@ui";
import type { TabProps } from "./types";

/** 진도 표와 교재 숙제 확인 패널을 잇는다. 주소의 lesson은 그 줄로 가서 패널까지 연다 */
export function LessonsTab(props: TabProps) {
  return <Inner key={props.cls.id} {...props} />;
}

function Inner({ cls, students, me }: TabProps) {
  const router = useRouter();
  const param = useSearchParams().get("lesson");
  const linked = param ? Number(param) || -1 : undefined;
  const [picked, setPicked] = useState<number>();
  const lessons = useLessons(cls.id);
  const records = useHomeworkRecords(cls.id, students.map((s) => s.id));
  const id = picked ?? linked;
  const item = lessons.data?.find((i) => i.id === id && i.homework);
  const close = () => {
    setPicked(undefined);
    if (param) router.replace(to.class(cls.id, { tab: "lessons" }));
  };
  return (
    <>
      {records.isError && !records.data && <LoadError onRetry={() => void records.refetch()} />}
      <LessonsBoard classId={cls.id} students={students} lessons={lessons} count={records.count} onOpen={(i) => setPicked(i.id)} focus={linked} />
      {id && lessons.data && !(lessons.isFetching && !item) && <LessonCheckPanel inUrl={!!param} item={item} students={students} records={records} me={me.user_id} onClose={close} />}
    </>
  );
}
