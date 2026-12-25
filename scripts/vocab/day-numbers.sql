-- 교재 번호가 Day마다 01부터 시작하는 교재(해커스 보카 고등 기본)의 카드 번호: "Day-순번"(01-03).
-- 카드 순서(sort)는 교재 표제어 순서와 같다(PDF 표제어 1200개와 대조). 이미 번호가 있는 카드는 그대로.
-- psql -v book_id=2 -f scripts/vocab/day-numbers.sql   (교재 id)
update public.vocab_cards c set no = lpad(x.n::text, 2, '0') || '-' || lpad(x.k::text, 2, '0')
from (
  select c2.id, d.n, row_number() over (partition by c2.day_id order by c2.sort) k
  from public.vocab_cards c2 join public.vocab_days d on d.id = c2.day_id
  join public.vocab_books b on b.id = d.book_id where b.id = :book_id
) x
where x.id = c.id and c.no is null;
