import type { QueryKey } from "@tanstack/react-query";
import { queryClient } from "./query";

/**
 * 무엇이 바뀌면 어떤 조회를 다시 읽는지 한 곳에 모은 표. 저장에 성공한 뒤 부른다.
 * 보이는 조회만 바로 다시 읽고, 나머지는 다음에 열 때 읽는다. 저장한 화면 자신의 목록은 그 모듈이 직접 고친다.
 */
const drop = (...keys: QueryKey[]) => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(() => undefined);
/** 학생 하나에 딸린 조회는 ["student", id, ...]. 누구인지 모르면 모든 학생 */
const students = (ids?: string[]): QueryKey[] => (ids ? [...new Set(ids)].map((id) => ["student", id]) : [["student"]]);

export const changed = {
  /** 반 명단, 학생 상태, 새 학생 */
  roster: () => drop(["roster"], ["student-index"], ["class-peek"], ["dashboard"], ["vocab", "progress"], ["vocab", "upcoming"], ["learning", "given"], ["textbooks", "uses"], ...students()),
  /** 출결 */
  attendance: (ids: string[]) => drop(["attendance"], ["dashboard"], ...students(ids)),
  /** 학생 기록(숙제 확인, 단어시험 점수, 독서, 원아워, 크레딧, 상담) */
  records: (ids?: string[]) => drop(["dashboard"], ["credits"], ["reading"], ["notes"], ["personal-homework"], ...students(ids)),
  /** 학생의 단어 학습 진도(리셋, 되돌리기) */
  vocabProgress: (id?: string) => drop(["vocab", "progress"], ["vocab", "undo"], ["vocab", "upcoming"], ...students(id ? [id] : undefined)),
  /** 반 진도와 숙제 */
  lessons: (classId: string) => drop(["class-peek", classId], ["lessons", classId], ["handout", classId], ["dashboard"], ...students()),
  /** 시간표. 시간표로 날짜를 정하는 숙제까지 */
  timetable: () => drop(["timetable_slots"], ["class-peek"], ["dashboard"], ["class-homework"], ["handout"], ...students()),
  /** 단어시험과 시험 범위 Day */
  wordTests: (classId: string) => drop(["class-peek", classId], ["vocab", "testDays", classId], ["vocab", "progress", classId], ["vocab", "upcoming"],
    ["wordsheet"], ["class-homework", classId], ["handout", classId], ["dashboard"], ...students()),
  /** 단어 카드 */
  cards: () => drop(["wordsheet-book"], ["vocab", "progress"], ["vocab", "upcoming"], ...students()),
  /** 만든 시험지 */
  sheets: () => drop(["wordsheet"], ["vocab", "upcoming"]),
  /** 교재 사용 이력. 시험지가 고르는 교재도 여기서 나온다 */
  textbooks: () => drop(["textbooks"], ["wordsheet"], ["handout"]),
  /** 학생, 학부모 계정 삭제 */
  accounts: () => drop(["accounts"]),
  /** 선생님 추가와 삭제(담임과 시간표 칸도 바뀐다) */
  teachers: () => drop(["base"], ["accounts"], ["teacher"], ["class-peek"], ["timetable_slots"], ["dashboard"], ["handout"], ...students()),
  /** 새 학기(반과 시간표 복사) */
  terms: () => drop(["base"], ["terms"], ["class-terms"], ["timetable_slots"]),
};
