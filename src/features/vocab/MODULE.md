# features/vocab

단어 학습 데이터와 직원 화면(013). 학생 학습 화면은 `src/apps/vocab`(`/learn/vocab?test=`).

- 세트 = 범위 Day가 붙은 단어시험(word_tests + word_test_days). 대상은 그 반 현재 수강생
- 공개: `StudentVocab({ id, learn })`(숙제 목록 위), `DaysPicker({ classId, test })`(단어시험 패널), `VocabBar`(단어시험 칸 진도), `CardEditor`(`/vocab` 단어장), 데이터 훅과 RPC 래퍼
- 테이블: vocab_books, vocab_days, vocab_cards(원래 단어 앱 id 유지, pron.ipa, audio{m,f}), word_test_days, vocab_state(학생x카드 learning|known, hard 누적), vocab_stars, vocab_runs(회차, state, version)
- 쓰기는 RPC만: vocab_start, vocab_save(버전 다르면 40001), vocab_finish(재전송은 그대로), vocab_star. 직원 진도 vocab_class_progress
- 채점은 브라우저(참고 기록). 몰라요나 오답이 한 번이라도 있으면 hard
- 교재 단어는 저장소에 없다: `node scripts/vocab/import.mjs`(.local/vocab-export → seed.sql), `--fake`는 시험용 단어
- 음성: 비공개 버킷 vocab-audio `<card>/<m|f>.mp3`. `scripts/vocab/tts.mjs gen|upload`(키는 .local/google-tts.env). 파일 없으면 스피커 없음
