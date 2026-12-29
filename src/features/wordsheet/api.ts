import { useQuery } from "@tanstack/react-query";
import { changed, fetchAll, must, quizSentence, supabase, tellsAnswer, type Tables } from "@core";
import { meaningItems } from "@features/vocab";
import type { Seg, Sheet, Word } from "./engine";
import type { PastSheet } from "./irregular";

export type SheetRow = Pick<Tables<"word_test_sheets">, "id" | "code" | "kind" | "book_id" | "day_from" | "day_to" | "created_at"> & { sheet: Sheet };
export type Book = Pick<Tables<"vocab_books">, "id" | "title" | "verbs_book_id" | "verbs_past">;
/** 시험지를 만들 때 필요한 것: 시험, 반, 그 시험의 Day, 교재(시험에 고른 Day의 교재, 없으면 시험일 기준 반의 단어장), 만든 시험지 */
export type SheetContext = {
  test: Pick<Tables<"word_tests">, "id" | "class_id" | "date" | "range" | "verbs">;
  className: string; books: Book[]; bookId: number | null;
  days: { n: number; book_id: number }[]; sheets: SheetRow[];
  /** 그 반이 그날까지 본 시험의 반 시험지(최근 것부터). 불규칙동사가 이미 나왔는지 본다 */
  past: PastSheet[];
};
export const sheetKeys = { ctx: (test: number) => ["wordsheet", test] as const, book: (id: number) => ["wordsheet-book", id] as const };

export const useSheetContext = (testId: number) => useQuery({
  queryKey: sheetKeys.ctx(testId),
  enabled: testId > 0,
  queryFn: async (): Promise<SheetContext | null> => {
    const found = await supabase.from("word_tests").select("id,class_id,date,range,verbs").eq("id", testId).maybeSingle();
    if (found.error) throw new Error(found.error.message);
    const test = found.data as SheetContext["test"] | null;
    if (!test) return null; // 지워졌거나 없는 시험
    const [cls, books, uses, days, sheets, past] = await Promise.all([
      supabase.from("classes").select("name").eq("id", test.class_id).single(),
      supabase.from("vocab_books").select("id,title,verbs_book_id,verbs_past").eq("kind", "words").order("sort"),
      supabase.from("textbook_uses").select("vocab_book_id,start_date,end_date").eq("class_id", test.class_id).is("student_id", null)
        .not("vocab_book_id", "is", null).lte("start_date", test.date).order("start_date", { ascending: false }),
      supabase.from("word_test_days").select("vocab_days(n,book_id)").eq("test_id", testId),
      supabase.from("word_test_sheets").select("id,code,kind,book_id,day_from,day_to,created_at,sheet").eq("test_id", testId).order("created_at", { ascending: false }),
      supabase.from("word_test_sheets").select("test_id,book_id,exam:sheet->exam,irregular:sheet->irregular,word_tests!inner(class_id,date)")
        .eq("kind", "class").eq("word_tests.class_id", test.class_id).lte("word_tests.date", test.date).order("created_at", { ascending: false }),
    ]);
    type PastRow = { test_id: number; book_id: number; exam: Sheet["exam"]; irregular: Sheet["irregular"] | null; word_tests: { date: string } };
    const use = must<{ vocab_book_id: number | null; end_date: string | null }[]>(uses).find((u) => !u.end_date || u.end_date >= test.date);
    const d = must<{ vocab_days: { n: number; book_id: number } | null }[]>(days).map((r) => r.vocab_days).filter((x): x is { n: number; book_id: number } => !!x);
    return {
      test, className: must<{ name: string }>(cls).name, books: must<Book[]>(books), sheets: must<SheetRow[]>(sheets),
      past: must<PastRow[]>(past).map((r) => ({ test: r.test_id, date: r.word_tests.date, book: r.book_id, exam: r.exam, irregular: r.irregular ?? undefined })),
      bookId: d[0]?.book_id ?? use?.vocab_book_id ?? null, days: d,
    };
  },
});

type CardRow = Pick<Tables<"vocab_cards">, "no" | "word" | "meaning" | "senses" | "examples" | "related" | "sort"> & { vocab_days: { n: number } | null };

/** 교재 전체 단어(출제는 교재 전체를 보고 헷갈리는 뜻을 피한다) */
export const useBookWords = (bookId: number | null) => useQuery({
  queryKey: sheetKeys.book(bookId ?? 0),
  enabled: !!bookId,
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<Word[]> => {
    const rows = await fetchAll<CardRow>((a, b) => supabase.from("vocab_cards")
      .select("no,word,meaning,senses,examples,related,sort,vocab_days!inner(n,book_id)").eq("vocab_days.book_id", bookId!).eq("active", true)
      .order("id").range(a, b));
    return rows.filter((r) => r.vocab_days)
      .sort((x, y) => x.vocab_days!.n - y.vocab_days!.n || x.sort - y.sort)
      .map((r) => {
        const senses = (r.senses as { pos: string; items: string[] }[] | null) ?? [{ pos: "", items: meaningItems(r.meaning) }];
        return {
          n: r.no ?? "", d: r.vocab_days!.n, w: r.word,
          s: senses.map((x) => ({ p: x.pos, items: x.items })),
          ex: ((r.examples as { en: Seg[]; ko: Seg[] }[] | null) ?? []).map(quizSentence).filter((e) => !tellsAnswer(e.en)),
          rel: (r.related as { w: string; m: string[] }[] | null) ?? [],
        };
      });
  },
});

/** 만든 시험지 저장. 실패하면 이유 글자 */
export function useSaveSheet(testId: number) {
  return async (kind: "class" | "retest", bookId: number, s: Sheet) => {
    const { error } = await supabase.from("word_test_sheets").insert({
      test_id: testId, code: s.code, kind, book_id: bookId, day_from: s.exam.from, day_to: s.exam.to, sheet: s as never,
    });
    void changed.sheets();
    return error ? (error.code === "23505" ? "같은 코드가 이미 있음" : error.message) : null;
  };
}
