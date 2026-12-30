import { useQuery, useQueryClient } from "@tanstack/react-query";
import { exampleCount, livePhases, stepsOf, verbCount, verbIn, verbRounds, type Phase } from "./path";
import { confusedOf, openedAt, type PathRun } from "./parts";
import { typeable } from "./senses";
import { isTrial, trial, trialFinish, trialPhase, trialProgress, trialSave, trialStart } from "./trial";
import { today, addDays, changed, fetchAll, must, queryClient, supabase, type Tables } from "@core";

export type VocabCard = Pick<Tables<"vocab_cards">, "id" | "day_id" | "word" | "meaning" | "audio" | "sort" | "examples" | "related">;
export type VocabDay = Pick<Tables<"vocab_days">, "id" | "n" | "title" | "book_id"> & { vocab_books: { title: string; verbs_book_id: number | null; verbs_past: boolean } | null };
export type CardState = Pick<Tables<"vocab_state">, "card_id" | "status" | "hard" | "level" | "debt" | "last_at">;
export type Run = Tables<"vocab_runs">;
/** 학습 세트 = 범위 Day가 붙은 단어시험 */
export type VocabSet = Pick<Tables<"word_tests">, "id" | "class_id" | "date" | "range" | "verbs"> & { days: VocabDay[] };
export type Mode = "flash" | "choice" | "typing" | "example" | "listen" | "irregular";
export type Dir = "en" | "ko";
/** heard: 듣기 회차에서 소리를 듣고 풀었는지(못 들어요면 false, 단계가 덜 오른다) */
export type Result = { card: string; known: boolean; hard: boolean; heard?: boolean; /** 처음 답이 맞음(점수) */ first?: boolean };

export const vocabKeys = {
  sets: (student: string) => ["student", student, "vocab", "sets"] as const,
  set: (test: number, student: string) => ["student", student, "vocab", "set", test] as const,
  books: ["vocab", "books"] as const,
  upcoming: ["vocab", "upcoming"] as const,
  undos: ["vocab", "undo"] as const,
  day: (id: number) => ["vocab", "day", id] as const,
  testDays: (classId: string) => ["vocab", "testDays", classId] as const,
  progress: (classId: string) => ["vocab", "progress", classId] as const,
};

const DAY = "id,n,title,book_id,vocab_books(title,verbs_book_id,verbs_past)";
const PHASE = "test_id,mode,dir,targets,solved,days,opened_at";
const PATH_RUN = "test_id,mode,finished_at,path:summary->>path,missed:summary->missed,solved:summary->solved";
/** 끝난 학습 길 회차. 자유 학습과, 표시를 남기기 전의 회차는 빠진다 */
const pathRuns = (student: string, tests: number[]) => !tests.length ? [] : fetchAll<PathRun>((a, b) => supabase.from("vocab_runs").select(PATH_RUN)
  .eq("student_id", student).in("test_id", tests).not("finished_at", "is", null).not("summary->>path", "is", null).order("id").range(a, b) as never);
const daysOf = (rows: { vocab_days: VocabDay | null }[]) =>
  rows.map((r) => r.vocab_days).filter((d): d is VocabDay => !!d).sort((a, b) => a.book_id - b.book_id || a.n - b.n);

/** 학생의 세트 목록과 세트별 카드 수, 알고 있음 수, 학습 길의 단계 */
export const useMySets = (student: string) => useQuery({
  queryKey: vocabKeys.sets(student),
  queryFn: async () => {
    const classes = must<{ class_id: string }[]>(await supabase.from("enrollments").select("class_id").eq("student_id", student)).map((e) => e.class_id);
    if (!classes.length) return [];
    const tests = await fetchAll<Pick<Tables<"word_tests">, "id" | "class_id" | "date" | "range" | "verbs"> & { word_test_days: { vocab_days: VocabDay | null }[] }>((a, b) =>
      supabase.from("word_tests").select(`id,class_id,date,range,verbs,word_test_days!inner(vocab_days(${DAY}))`).in("class_id", classes).order("date").order("id").range(a, b));
    const sets: VocabSet[] = tests.map(({ word_test_days, ...t }) => ({ ...t, days: daysOf(word_test_days) }));
    const dayIds = [...new Set(sets.flatMap((s) => s.days.map((d) => d.id)))];
    if (!dayIds.length) return [];
    const cards = await fetchAll<{ id: string; day_id: number; word: string; meaning: string; ex: unknown }>((a, b) => supabase.from("vocab_cards").select("id,day_id,word,meaning,ex:examples->0->en->0->0").in("day_id", dayIds).eq("active", true).order("id").range(a, b));
    const state = await fetchAll<{ card_id: string; status: string; debt: number }>((a, b) => supabase.from("vocab_state").select("card_id,status,debt").eq("student_id", student).order("card_id").range(a, b));
    const seen = new Set(state.map((x) => x.card_id)), known = new Set(state.filter((x) => x.status === "known").map((x) => x.card_id));
    const weak = new Set(state.filter((x) => x.debt > 0).map((x) => x.card_id)), words = new Set(cards.map((c) => c.id));
    const phases = await fetchAll<Phase>((a, b) => supabase.from("study_phases").select(PHASE).eq("student_id", student).in("test_id", sets.map((s) => s.id)).order("test_id").order("mode").order("dir").range(a, b));
    // 헷갈린 단어는 앞으로 볼 시험만 센다(지난 세트는 외움 수만 보인다)
    const runs = await pathRuns(student, sets.filter((s) => s.date >= today()).map((s) => s.id));
    const live = new Map(sets.map((s) => [s.id, livePhases(phases.filter((p) => p.test_id === s.id), s.days)]));
    const confused = new Map(sets.map((s) => [s.id, confusedOf(runs.filter((r) => r.test_id === s.id), openedAt(live.get(s.id)!))]));
    const other = [...new Set([...weak, ...[...confused.values()].flatMap((x) => [...x])])].filter((id) => !words.has(id));
    const weakVerbs = await fetchDays(sets.some((s) => s.verbs) ? other : []);
    return sets.map((s) => {
      const ids = new Set(s.days.map((d) => d.id));
      const mine = cards.filter((c) => ids.has(c.day_id));
      const inSet = new Set(mine.map((c) => c.id));
      const k = mine.filter((c) => known.has(c.id)).length;
      const typing = typeable(mine), canType = new Set(typing.map((c) => c.id)), ex = mine.filter((c) => c.ex != null), rounds = verbRounds(s.verbs ? s.days : []);
      const book = s.days.find((d) => d.vocab_books?.verbs_book_id)?.vocab_books?.verbs_book_id;
      const mixed = confused.get(s.id)!, shaky = (id: string) => weak.has(id) || mixed.has(id);
      const steps = stepsOf(live.get(s.id)!,
        { typing: [...canType], unknown: mine.length - k, examples: exampleCount(ex.length, ex.filter((c) => !canType.has(c.id)).length), verbs: verbCount(rounds),
          weak: mine.filter((c) => shaky(c.id)).length + weakVerbs.filter((d) => shaky(d.id) && rounds.now.length && d.book_id === book && verbIn(rounds, d.n)).length },
        (id, mode) => (mode === "irregular" ? s.verbs : inSet.has(id)));
      return { ...s, total: mine.length, known: k, steps, some: mine.some((c) => seen.has(c.id)) || phases.some((p) => p.test_id === s.id) };
    });
  },
});

/** 카드마다 들어 있는 Day */
async function fetchDays(ids: string[]) {
  const out: { id: string; book_id: number; n: number }[] = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...must<{ id: string; vocab_days: { book_id: number; n: number } | null }[]>(await supabase.from("vocab_cards").select("id,vocab_days(book_id,n)").in("id", ids.slice(i, i + 100))).flatMap((c) => (c.vocab_days ? [{ id: c.id, ...c.vocab_days }] : [])));
  return out;
}

const CARD = "id,day_id,word,meaning,audio,sort,examples,related";
/** 그 범위에서 볼 불규칙동사: 이번 회(now)와 앞 회(past) */
async function fetchVerbs(days: VocabDay[]) {
  const { now, past } = verbRounds(days), book = days.find((d) => d.vocab_books?.verbs_book_id)?.vocab_books?.verbs_book_id;
  if (!now.length || !book) return { now: [], past: [] };
  const rows = must<{ id: number; n: number; vocab_cards: VocabCard[] }[]>(await supabase.from("vocab_days").select(`id,n,vocab_cards(${CARD})`).eq("book_id", book).lte("n", now[now.length - 1]));
  return { now: rows.filter((r) => now.includes(r.n)).flatMap((r) => r.vocab_cards), past: rows.filter((r) => past && r.n < now[0]).flatMap((r) => r.vocab_cards) };
}

/** 세트 하나: 카드, 불규칙동사, 내 상태, 별표, 단계, 끝나지 않은 회차. 해 보기(trial)면 진도는 메모리에서 */
export const useSet = (test: number, student: string) => useQuery({
  queryKey: vocabKeys.set(test, student),
  queryFn: async () => {
    const t = isTrial(test) ? await trialSet(test) : must<(Pick<Tables<"word_tests">, "id" | "class_id" | "date" | "range" | "verbs"> & { word_test_days: { vocab_days: VocabDay | null }[] }) | null>(
      await supabase.from("word_tests").select(`id,class_id,date,range,verbs,word_test_days(vocab_days(${DAY}))`).eq("id", test).maybeSingle());
    if (!t) return null;
    const { word_test_days, ...rest } = t;
    const days = daysOf(word_test_days);
    const order = new Map(days.map((d, i) => [d.id, i]));
    const cards = (await fetchAll<VocabCard>((a, b) => supabase.from("vocab_cards").select(CARD)
      .in("day_id", days.map((d) => d.id)).eq("active", true).order("id").range(a, b)))
      .sort((a, b) => order.get(a.day_id)! - order.get(b.day_id)! || a.sort - b.sort);
    const verbs = await fetchVerbs(rest.verbs ? days : []);
    if (isTrial(test)) { const x = trial(test); return { set: { ...rest, days } as VocabSet, cards, verbs, state: [...x.state.values()], stars: [...x.stars], phases: livePhases(x.phases, days), open: [...x.runs], confused: confusedOf(x.done, openedAt(x.phases)) }; }
    const ids = new Set([...cards, ...verbs.now, ...verbs.past].map((c) => c.id));
    const state = (await fetchAll<CardState>((a, b) => supabase.from("vocab_state").select("card_id,status,hard,level,debt,last_at").eq("student_id", student).order("card_id").range(a, b))).filter((s) => ids.has(s.card_id));
    const stars = must<{ card_id: string }[]>(await supabase.from("vocab_stars").select("card_id").eq("student_id", student)).map((s) => s.card_id).filter((id) => ids.has(id));
    const open = must<Run[]>(await supabase.from("vocab_runs").select("*").eq("student_id", student).eq("test_id", test).is("finished_at", null).order("started_at", { ascending: false }).limit(12));
    const phases = livePhases(must<Phase[]>(await supabase.from("study_phases").select(PHASE).eq("student_id", student).eq("test_id", test)), days);
    const confused = confusedOf(phases.length ? await pathRuns(student, [test]) : [], openedAt(phases));
    return { set: { ...rest, days } as VocabSet, cards, verbs, state, stars, phases, open, confused };
  },
});

async function trialSet(test: number) {
  const day = must<VocabDay | null>(await supabase.from("vocab_days").select(DAY).eq("id", -test).maybeSingle());
  return day && { id: test, class_id: "", date: "", range: null, verbs: true, word_test_days: [{ vocab_days: day }] };
}

const rpc = async <T>(fn: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
};
export const startRun = async (id: string, test: number, mode: Mode, dir: Dir, cards: string[]) =>
  isTrial(test) ? trialStart(id, test, mode, dir, cards) : rpc<Run>("vocab_start", { p_id: id, p_test: test, p_mode: mode, p_dir: dir, p_cards: cards });
/** 단계 열기. 이미 열려 있으면 그 대상이 온다 */
export const openPhase = async (test: number, mode: Mode, dir: Dir, cards: string[]) => isTrial(test) ? trialPhase(test, mode, dir, cards) : rpc<Phase>("study_open", { p_test: test, p_mode: mode, p_dir: dir, p_cards: cards });
/** 버전이 다르면 code 40001(다른 탭이 먼저 저장) */
export const saveRun = async (run: string, version: number, state: object) => trialSave(run, state) ?? rpc<number>("vocab_save", { p_run: run, p_version: version, p_state: state });
export const finishRun = async (run: string, version: number, results: Result[], summary: object) =>
  trialFinish(run, results, summary) ?? rpc<Run>("vocab_finish", { p_run: run, p_version: version, p_results: results, p_summary: summary });
export const setStar = (card: string, on: boolean) => rpc<null>("vocab_star", { p_card: card, p_on: on });
/** 교직원 학습자 키(학생 진도와 따로 쌓인다) */
export const staffLearner = (userId: string) => `staff:${userId}`;
/** 교직원만: 범위(cards)의 내 진도를 지우거나(reset) 모두 외움으로(pass) */
export const staffProgress = async (test: number, kind: "reset" | "pass", cards: string[]) => isTrial(test) ? trialProgress(test, kind, cards) : rpc<null>(`vocab_staff_${kind}`, { p_test: test });
/** 학생: 내 암기도를 처음으로. test가 없으면 내 세트 모두(040). 선생님이 7일 안에 되돌릴 수 있다 */
export const myReset = (test?: number) => rpc<null>("vocab_my_reset", { p_test: test ?? null });
/** 원장, 강사: 학생 한 명(없으면 반 전체, 031)의 그 시험 진도를 지운다(029). 별표, 끝낸 회차, 점수는 남는다 */
export const resetProgress = (test: number, student?: string) =>
  student ? rpc<null>("vocab_reset", { p_test: test, p_student: student }) : rpc<null>("vocab_reset_class", { p_test: test });
/** 그 리셋을 되돌린다(030, 7일 안, 한 번) */
export const undoReset = (test: number, student?: string) =>
  student ? rpc<null>("vocab_unreset", { p_test: test, p_student: student }) : rpc<null>("vocab_unreset_class", { p_test: test });
/** 되돌릴 수 있는 리셋. 값은 `${시험}:${학생}`, 반 전체 리셋은 `${시험}:*` */
export const useUndos = () => useQuery({
  queryKey: vocabKeys.undos,
  queryFn: async () => new Set(must<{ test_id: number; student_id: string; batch: string | null }[]>(
    await supabase.from("vocab_undo").select("test_id,student_id,batch").gte("made_at", new Date(Date.now() - 7 * 86400_000).toISOString())).flatMap((r) => [`${r.test_id}:${r.student_id}`, ...(r.batch ? [`${r.test_id}:*`] : [])])),
});

/** 다시 읽기가 실패해도 방금 한 리셋은 되돌릴 수 있게 먼저 적어 둔다 */
export const markUndo = (key: string, on: boolean) => queryClient.setQueryData<Set<string>>(vocabKeys.undos, (old) => {
  const s = new Set(old); if (on) s.add(key); else s.delete(key); return s;
});

/** 음성 파일 주소(비공개 버킷, 1시간). 파일이 없으면 null */
/** 카드에 있는 음성(미국 남녀, 영국 남녀) 중 하나 */
export const voicesOf = (card: VocabCard) => Object.keys((card.audio as Record<string, string> | null) ?? {});
export const randomVoice = (card: VocabCard) => { const v = voicesOf(card); return v[Math.floor(Math.random() * v.length)] ?? null; };
/** voice를 안 주면 무작위 */
export async function audioUrl(card: VocabCard, voice: string | null = randomVoice(card)) {
  const path = voice ? (card.audio as Record<string, string> | null)?.[voice] : null;
  if (!path) return null;
  const { data } = await supabase.storage.from("vocab-audio").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/** 여러 카드의 음성 주소를 한 번에(경로 → 주소) */
export const audioUrls = (cards: VocabCard[]) => signAudio(cards.flatMap((c) => Object.values((c.audio as Record<string, string> | null) ?? {})));
export async function signAudio(paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data } = await supabase.storage.from("vocab-audio").createSignedUrls(paths, 3600);
  return new Map((data ?? []).filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl]));
}

// --- 직원 ---
export type Book = Pick<Tables<"vocab_books">, "id" | "title" | "hidden"> & { vocab_days: Pick<Tables<"vocab_days">, "id" | "n" | "title">[] };
export const useBooks = () => useQuery({
  queryKey: vocabKeys.books,
  queryFn: async () => must<Book[]>(await supabase.from("vocab_books").select("id,title,hidden,vocab_days(id,n,title)").eq("kind", "words").order("sort").order("n", { referencedTable: "vocab_days" })),
  staleTime: 5 * 60_000,
});

/** Day마다 그 Day가 범위인 반 단어시험(지난 90일부터) */
export const useDayTests = () => useQuery({
  queryKey: [...vocabKeys.upcoming, "days"],
  queryFn: async () => (await fetchAll<{ test_id: number; day_id: number; word_tests: Pick<Tables<"word_tests">, "id" | "class_id" | "date"> }>((a, b) => supabase.from("word_test_days")
    .select("test_id,day_id,word_tests!inner(id,class_id,date)").gte("word_tests.date", addDays(today(), -90)).order("test_id").order("day_id").range(a, b)))
    .sort((a, b) => a.word_tests.date.localeCompare(b.word_tests.date)),
});

/** 반 단어시험별 범위 Day id */
export const useTestDays = (classId: string) => useQuery({
  queryKey: vocabKeys.testDays(classId),
  queryFn: async () => {
    const rows = must<{ test_id: number; day_id: number }[]>(await supabase.from("word_test_days").select("test_id,day_id,word_tests!inner(class_id)").eq("word_tests.class_id", classId));
    const m = new Map<number, number[]>();
    for (const r of rows) m.set(r.test_id, [...(m.get(r.test_id) ?? []), r.day_id]);
    return m;
  },
});

export function useTestDayActions(classId: string) {
  return async (test: number, day: number, on: boolean) => {
    const { error } = on ? await supabase.from("word_test_days").insert({ test_id: test, day_id: day })
      : await supabase.from("word_test_days").delete().eq("test_id", test).eq("day_id", day);
    void changed.wordTests(classId);
    return error?.message;
  };
}

export type Progress = { total: number; seen: number; known: number };
/** 반의 시험×학생 학습 진도. 키 `${test}:${student}` */
export const useClassProgress = (classId: string) => useQuery({
  queryKey: vocabKeys.progress(classId),
  queryFn: async () => {
    const { data, error } = await supabase.rpc("vocab_class_progress" as never, { p_class: classId } as never);
    if (error) throw new Error(error.message);
    const m = new Map<string, Progress>();
    for (const r of (data ?? []) as ({ test_id: number; student_id: string } & Progress)[]) m.set(`${r.test_id}:${r.student_id}`, { total: r.total, seen: r.seen, known: r.known });
    return m;
  },
});

export type EditCard = Pick<Tables<"vocab_cards">, "id" | "word" | "meaning" | "pron" | "active" | "sort" | "audio">;
export const useDayCards = (dayId: number) => useQuery({
  queryKey: vocabKeys.day(dayId),
  queryFn: async () => must<EditCard[]>(await supabase.from("vocab_cards").select("id,word,meaning,pron,active,sort,audio").eq("day_id", dayId).order("sort")),
});
/** 뜻을 고치면 시험지용으로 나눠 둔 뜻(senses)은 비운다: 시험지도 고친 뜻에서 다시 나눈다 */
export function useCardSave(dayId: number) {
  const qc = useQueryClient();
  return async (id: string, patch: Partial<EditCard>) => {
    const { error } = await supabase.from("vocab_cards").update({ ...patch, ...(patch.meaning === undefined ? {} : { senses: null }), updated_at: new Date().toISOString() } as never).eq("id", id);
    if (!error) {
      qc.setQueryData<EditCard[]>(vocabKeys.day(dayId), (xs) => xs?.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      void changed.cards();
    }
    return error?.message;
  };
}
