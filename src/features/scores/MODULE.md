# features/scores

성취도 평가 성적: 과목별 정답, 학생의 문항별 답 입력, 채점, 결과표.

- 공개: `ScoreBoard({ classId, students, focus })`, `useExams(classId)`, `useAnswers(exam)`, `scoreOf(items, answer)`
- 테이블(036): exam_papers(평가의 과목), exam_items(정답, 배점, 영역 `topic`), exam_answers(학생 답). 평가 자체는 `assessments`
- 점수는 저장하지 않는다. `grade.ts`의 `scoreOf`가 하나뿐인 채점 규칙이고 성적표도 이것을 쓴다. 정답을 고치면 다시 채점된다
- 객관식은 고른 번호만 저장(무응답은 줄은 있고 response가 null), 서술형은 판정과 쓴 답. 줄이 없으면 입력 전
- 부분 점수는 정하기 전이면 null이고 총점은 △와 함께 흐리게 나온다. 평균은 점수가 다 정해진 학생만
- 직원만 읽는다. 학생, 학부모 공개는 성적표를 만들 때 정한다
- 시험 정답은 저장소에 넣지 않는다(공개 저장소). DB에만 둔다
