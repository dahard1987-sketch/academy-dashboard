# features/report

중등 월간 리포트. 학생마다 첫 쪽은 요약, 다음 쪽부터 틀린 문항. 저장하지 않고 매번 새로 만든다.

- 공개: `useReport(classId, from, to)`, `ReportDoc({ r, student })`, `monthOfRange`
- 자료: DB 함수 `monthly_report`(042). 문항 내용은 `exam_items.content`(043)
- `model.ts` 규칙: 보완 유형(2개 이상 틀리고 70% 미만, 과목마다 두 개까지), 단어시험 결과, 숙제와 출결 표
- 강조(먹 바탕)는 보완 유형과 통과 기록이 없는 단어시험 두 곳에만. 보라는 학생 막대에만
- 지문은 문항에 필요한 문장만 넣고, 한 지문에서 실린 문장의 합이 절반을 넘지 않게 한다(저작권). 주제, 제목, 요지는 지문 없이. 전문과 문항 내용은 저장소에 올리지 않는다
- `WrongPages`는 높이를 재서 번호순으로 왼쪽 단부터 채운다. 모양은 `app/print/report/report.css`
