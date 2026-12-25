# features/textbooks

직원용 교재 사용 이력(`/books`). 학기·반·학생·선생님 필터와 추가·수정·삭제를 제공한다.

- 공개: `TextbookBoard({ filters, me, baseTeachers })`, `BookFilters`
- 테이블: textbook_uses, enrollment_history, classes, students, teachers
- `vocab_book_id`(016): 그 교재의 단어장. 시험에 Day를 고르지 않았을 때 단어시험지가 시험일 기준으로 쓴다.
- 학생 필터는 개인 교재와 수강 기간에 겹친 반 교재를 보여 준다. 수강 기간의 끝은 반 학기 종료일을 넘지 않는다.
- 추가는 `useFormDraft`와 `insertOnce`로 제출 시각을 보존해 응답 유실 뒤 다시 대조한다.
