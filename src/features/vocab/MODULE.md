# features/vocab

단어 학습 데이터와 직원 화면(013). 학생 학습 화면은 `src/apps/vocab`(`/learn/vocab?test=`).

- 세트 = 범위 Day가 붙은 단어시험(word_tests + word_test_days). 대상은 그 반 현재 수강생
- 공개: `StudentVocab({ id, learn, staff })`(숙제 목록 위, 학생 옆 패널), `DaysPicker({ classId, test })`(단어시험 패널), `ProgressReset`(단어시험 칸 진도 막대, 누르면 그 학생만 리셋), `TestHub`(`/vocab` 첫 탭: 지난 7일부터 앞으로 28일 반 단어시험, 범위, 학습 진도, 시험지. RPC `vocab_upcoming`, 016), `CardEditor`(`/vocab?tab=cards`), 데이터 훅과 RPC 래퍼
- `VocabShelf({ student })`: 학생 홈의 단어장 탭. 볼 시험과 지난 시험의 단어
- 테이블: vocab_books, vocab_days, vocab_cards(원래 단어 앱 id 유지, pron.ipa, audio{m,f}), word_test_days, vocab_state(학생x카드 learning|known, hard 누적), vocab_stars, vocab_runs(회차, state, version)
- 해 보기(`trial.ts`, `/learn/vocab?day=`): 직원이 시험 없이 Day 하나를 푼다. 시험 번호 자리에 Day의 음수, 진도는 메모리에만(화면을 떠나면 없어진다). 단계 규칙은 vocab_finish와 같게 유지한다. `DayCatalog`는 `/learn?tab=vocab`(Day마다 어느 반 시험인지)
- 개인 단어 과제는 없다: 회차, 단계, 리셋, 시험지가 모두 word_tests에 묶여 있어 학습 세트를 먼저 떼어 내야 한다
- 쓰기는 RPC만: vocab_start, vocab_save(버전 다르면 40001), vocab_finish(재전송은 그대로), vocab_star. 직원 진도 vocab_class_progress, 학생 한 명 리셋 vocab_reset(029, 되돌리기 vocab_unreset 030: 지운 것을 vocab_undo에 7일 보관, 한 번. 반 전체는 vocab_reset_class와 vocab_unreset_class 031, 표 맨 아랫줄 막대. 상태, 단계, 하던 회차만 지움. 하던 학생은 다음 저장에서 세트 화면으로 돌아간다)
- 채점은 브라우저(참고 기록). 몰라요나 오답이 한 번이라도 있으면 hard
- 학습 부채(017): vocab_state.level 0에서 3(3이면 known), debt 0에서 2. 처음에 바로 맞히면 부채를 먼저 갚고 남는 만큼 단계가 오른다(듣기는 2, heard:false면 1, 그 밖 1). 처음에 틀리면 단계 -1, 부채 +1. 다시 나와 맞히면 변화 없음. 낱말카드는 부채를 못 갚고 부채 0일 때 단계 1까지만
- 교재 단어는 저장소에 없다: `node scripts/vocab/import.mjs`(.local/vocab-export → seed.sql), `--fake`는 시험용 단어
- 음성: 비공개 버킷 vocab-audio, audio jsonb `{목소리: 경로}`(us-m, us-f, uk-m, uk-f). `scripts/vocab/tts.mjs gen|upload <supabase url>`(키는 .local/google-tts.env, 카드 목록은 그 DB에서 읽음, 발음이 둘인 단어는 `heteronyms.mjs`). 재생은 있는 목소리 중 무작위. 파일 없으면 스피커 없음

## 카드 자료 (015)
- `vocab_cards.no`(교재 번호), `senses`(품사별 뜻), `examples`(예문, `[0|1, 글자]` 조각, 1은 문제 칸), `related`(관련어: `{w, m[]}` 파생어, `t:"유"|"반"` 유의어와 반의어, `of` 그 파생어에 딸린 것).. `CardEditor`에서 뜻을 고치면 senses는 비워지고 시험지가 뜻에서 다시 나눈다
- 가져오기: `node scripts/vocab/examples.mjs <data.json> "<교재 제목>"` → `.local/vocab-export/examples.sql`. Day와 Day 안 순서(sort)로 대응, 단어가 다르면 멈춤. 천일문은 단어시험지 data.json(1000).
- 더블보카 Core(표제어 960, Day 40): `.local/doublevoca/book.json`과 새로 쓴 예문 `.local/doublevoca/ex`(형식은 해커스와 같음) → `scripts/vocab/book.mjs`. 카드 id가 고정이라 로컬과 원격이 같다.
- 능률VOCA 고등 기본 2025개정(표제어 1200, Day 40, M1_L1_Inter): 출판사 어휘리스트 docx → `.local/neungyule/book.json`과 `ex` → `scripts/vocab/book.mjs`. 뜻은 원본 글자 그대로, 파생어는 related에 저장(학생 화면에는 안 나옴). 첫 뜻에 따라 발음이 갈리는 단어는 `heteronyms.mjs`의 "단어|첫 뜻".
- 능률VOCA 중등 고난도(표제어 1200, Day 40, M1_L2_Inter): 어휘리스트 docx 2개 → `.local/nv-high/book.json`(품사별 줄을 한 카드로)과 `ex` → `scripts/vocab/book.mjs`. 숙어 표기(`to-v`, `...`)는 원본대로 두고 채점은 `typingOk`, 읽기는 `tts.mjs`가 맡는다. 음성은 단어만.
- 해커스: 교재 예문은 쓰지 않는다(교재 PDF는 2차 활용 금지). 예문은 단어와 뜻만 보고 새로 쓴 것: `.local/vocab-export/hk-ex/*.txt`(Day|순서|영어{빈칸}|우리말{굵게}) → `node scripts/vocab/examples-text.mjs <폴더> <words.tsv> <교재 id>`. 우리말 굵은 부분이 시제와 형태 힌트. 번호는 `scripts/vocab/day-numbers.sql`(Day-순번, 01-03).
