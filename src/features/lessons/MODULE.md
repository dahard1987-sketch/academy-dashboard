# features/lessons

반 LP 표(계획과 실제 진도), LP 줄 추가, 내신 대비 기간, 평가 점수.

- 공개: `useLessons(classId)`, `LessonsBoard({ classId, students, lessons, count, onOpen, focus })`
- 테이블: lesson_items, class_exam_periods, assessments, assessment_results
- 숙제 확인은 `features/homework`의 일이다. 서로 import하지 않고 `app/teacher/class/LessonsTab.tsx`가 기록 수와 패널을 잇는다
- lesson_items에는 created_at이 없어 추가할 때 updated_at을 제출 시각으로 쓴다. class_exam_periods는 시각 열이 없어 날짜로 대조한다
