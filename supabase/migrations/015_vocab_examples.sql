-- 015: 단어 카드에 교재 번호, 품사별 뜻, 예문, 관련어 (단어시험지와 단어 학습이 같은 카드를 쓴다)
-- senses   [{"pos": "명", "items": ["무릎"]}]
-- examples [{"en": [[0, "This skirt goes below my "], [1, "knees"], [0, "."]], "ko": [[0, "..."], [1, "무릎"], ...]}]  1 = 굵게(문제 칸)
-- related  [{"w": "put arms around one's shoulders", "m": ["어깨동무를 하다"]}]
alter table public.vocab_cards
  add column if not exists no text,
  add column if not exists senses jsonb,
  add column if not exists examples jsonb,
  add column if not exists related jsonb;

alter table public.vocab_cards
  add constraint vocab_cards_senses_array check (senses is null or jsonb_typeof(senses) = 'array'),
  add constraint vocab_cards_examples_array check (examples is null or jsonb_typeof(examples) = 'array'),
  add constraint vocab_cards_related_array check (related is null or jsonb_typeof(related) = 'array');

-- 학습 방식 "예문 빈칸 쓰기"(example): 예문의 굵은 부분을 쓴다
alter table public.vocab_runs drop constraint if exists vocab_runs_mode_check,
  add constraint vocab_runs_mode_check check (mode in ('flash', 'choice', 'typing', 'example'));
