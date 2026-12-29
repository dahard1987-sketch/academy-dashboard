# features/wordsheet

단어시험지(옛 voca-test를 옮김). 단어 30(뜻 쓰기 15, 철자 쓰기 15) + 예문 10, 문제지와 정답지. DB `016_word_test_sheets.sql`.

| 파일 | 내용 |
|---|---|
| `engine.ts` | 출제(화면 없음). 코드가 씨앗, 교재 전체를 보고 헷갈리는 뜻과 서로 힌트가 되는 문항을 피함. 철자 쓰기에 보이는 뜻은 하나(헷갈리면 둘), 정답지의 뜻은 셋까지 |
| `irregular.ts` | 불규칙동사 140개(7개씩 20회, 이틀에 한 회)와 섞는 교재(`vocab_books.verbs_book_id`). `verbs_past`면 누적 출제: 이번 회 4, 앞 회 전체에서 1, 그 반 시험에 아직 안 나온 앞 회 동사 2(지난 시험의 마지막 반 시험지로 안다). 재시험지는 같은 시험의 반 시험지에 나온 동사를 다시. 누적이 아닌 교재(능률VOCA 중등 고난도)는 이번 회 7개. `word_tests.verbs`가 false인 시험에는 내지 않는다. 섞는 교재는 단어 23, 불규칙 7, 예문 10 |
| `render.ts` | 시험지 HTML과 A4 맞춤(띄어 쓴 설명 괄호는 문제지에서 작게, 정답지에서 뺌. 붙은 괄호는 그대로. 긴 뜻 줄이기, 빈칸 너비, 줄 간격 단계). 특집 모양은 뺌 |
| `api.ts` | `useSheetContext`(시험, 반, 시험의 Day, 시험일 기준 반의 단어 교재 `textbook_uses.vocab_book_id`, 만든 시험지), `useBookWords`(교재 전체 카드 → 출제 단어), `useSaveSheet` |
| `SheetMaker.tsx` | `/print/words?test=`: 교재, Day, 반/재시험, 새로 만들기, 인쇄(문제지는 반 인원수만큼, 재시험지는 한 장, 장수는 고칠 수 있음. 정답지 한 장), 만든 시험지 목록 |

- 인쇄면 스타일은 `app/print/words/words.css`(`.ws-root` 아래). 예문이 없는 카드(해커스)는 예문 문항 없이 단어만.
- 만든 시험지는 `word_test_sheets.sheet`에 그대로 저장해서 카드를 고쳐도 같은 시험지를 다시 인쇄한다.
