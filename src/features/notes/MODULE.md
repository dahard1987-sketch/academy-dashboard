# features/notes

반 상담: 학생별 연락처(아버님/어머님/기타+직접 기입, 주상담 ★)와 상담·특이사항 기록.
연락처 카드를 누르면 그 대상으로 상담이 시작되고 시각(contacted_at)이 기록된다.

- 공개: `NotesBoard({ students, me })`, `useNotes(ids)`, `contactName`, `RELATION`
- 테이블: student_contacts(직원만), counseling_notes(+contact_id, target, target_label, contacted_at), profiles
- 쓰던 글, 상담 대상, 시작 시각은 `note|학생|종류` 초안으로 남는다(브라우저 메모리). 응답을 못 받은 글은 다시 저장할 때 대조해 중복을 막는다
- 주상담은 학생마다 하나(DB 제약). 내용 저장, 기존 해제, 새 지정 순서이고 마지막이 실패하면 기존 주상담을 되돌린다
- 마이그레이션: supabase/migrations/002_contacts_counseling.sql
