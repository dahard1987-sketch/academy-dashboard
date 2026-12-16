# features/notes

반 상담: 학생별 연락처(아버님/어머님/기타+직접 기입, 주상담 ★)와 상담·특이사항 기록.
연락처 카드를 누르면 그 대상으로 상담이 시작되고 시각(contacted_at)이 기록된다.

- 공개: `NotesBoard({ students, me })`, `useNotes(ids)`, `contactName`, `RELATION`
- 테이블: student_contacts(직원만), counseling_notes(+contact_id, target, target_label, contacted_at), profiles
- 마이그레이션: supabase/migrations/002_contacts_counseling.sql
