import { useQuery } from "@tanstack/react-query";
import { fetchAll, supabase, type Student } from "@core";

/** 수강 행 하나(반 명단의 한 줄) */
export type RosterRow = { class_id: string; student_id: string; is_homeroom: boolean; students: Student };

const fetchRoster = (ids: string[]) =>
  fetchAll<RosterRow>((a, b) => supabase.from("enrollments").select("class_id,student_id,is_homeroom,students(*)")
    .in("class_id", ids).order("class_id").order("student_id").range(a, b));

const rosterQuery = (ids: string[]) => ({ queryKey: ["roster", ...ids], queryFn: () => fetchRoster(ids), enabled: ids.length > 0 });
/** 여러 반의 명단. 반 편성, 반 화면, 원장 홈, 인쇄가 함께 쓴다 */
export const useRoster = (ids: string[]) => useQuery(rosterQuery(ids));

/** 반 하나의 학생(이름순). homeroom_class_id는 이 반 수강 행의 담임 표시로 채운다(학기마다 다르다) */
const studentsOf = (rows: RosterRow[]) => rows.map((r) => ({ ...r.students, homeroom_class_id: r.is_homeroom ? r.class_id : null }))
  .sort((a, b) => a.name_ko.localeCompare(b.name_ko, "ko"));
export const useClassStudents = (classId: string) => useQuery({ ...rosterQuery(classId ? [classId] : []), select: studentsOf });
