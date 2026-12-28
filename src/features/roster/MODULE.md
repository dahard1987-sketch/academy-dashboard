# features/roster

반 명단(enrollments) 바꾸기와 새 학기 편성.

- 공개: `useRoster(classIds)`, `useRosterActions()`(place, move, remove, setStatus), `addStudent`, `Placement`
- 새 학생은 `student_add`(032): 번호는 시퀀스라 다시 쓰지 않고, 학생과 수강을 한 번에. 학생 행 직접 삭제는 막혀 있다(원장 함수 `student_remove`만)
- 같은 학기 안 이동은 행을 옮긴다(담임 표시 함께). 이력은 DB 트리거(`enrollment_history`)가 남긴다
- 새 학기 편성: 지난 학기 반별로 아직 안 넣은 학생. 이어가기(`prev_class_id`로 이어진 반) 또는 반 고르기. 담임 표시는 원래 행에서 이어받는다. 학생마다 학기별 담임반 하나(DB 트리거, `homeroom_taken`)
- 마이그레이션: supabase/migrations/011_terms_textbooks.sql
