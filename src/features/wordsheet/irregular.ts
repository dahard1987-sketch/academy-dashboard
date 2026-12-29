// 불규칙동사 140개(헷갈리는 규칙동사 lie, hang, found, wound 포함)를 7개씩 20회로 나눈 표. 1회는 Day 1과 2 … 20회는 Day 39와 40.
// 번호 V001에서 V140은 이 순서다. 배포용 표와 같으므로 순서를 바꾸지 않는다. 괄호는 원형이 같은 동사를 가르는 뜻.
import { makeRng, shuffle, type Exam, type Sheet, type Verb } from "./engine";

/** 누적 교재(verbs_past)는 시험지마다 7문항: 이번 회에서 4, 앞 회 전체에서 아무거나 1, 앞 회에서 그 반 시험에 아직 안 나온 것 2(누적). 1회는 모두 이번 회. 누적이 아니면 이번 회 7개 그대로 */
const N = 7, N_NOW = 4, N_ANY = 1;
const SETS = [
  "be|was/were|been; have|had|had; do|did|done; put|put|put; go|went|gone; come|came|come; get|got|gotten/got",
  "make|made|made; see|saw|seen; say|said|said; let|let|let; take|took|taken; know|knew|known; give|gave|given",
  "think|thought|thought; eat|ate|eaten; run|ran|run; read|read|read; find|found|found; tell|told|told; write|wrote|written",
  "buy|bought|bought; leave|left|left; begin|began|begun; cut|cut|cut; feel|felt|felt; speak|spoke|spoken; drink|drank|drunk",
  "bring|brought|brought; drive|drove|driven; keep|kept|kept; hit|hit|hit; hear|heard|heard; swim|swam|swum; send|sent|sent",
  "sing|sang|sung; break|broke|broken; meet|met|met; set|set|set; become|became|become; sleep|slept|slept; build|built|built",
  "fly|flew|flown; lose|lost|lost; sit|sat|sat; cost|cost|cost; choose|chose|chosen; win|won|won; teach|taught|taught",
  "grow|grew|grown; stand|stood|stood; pay|paid|paid; hurt|hurt|hurt; forget|forgot|forgotten/forgot; catch|caught|caught; fall|fell|fallen",
  "spend|spent|spent; draw|drew|drawn; hold|held|held; shut|shut|shut; wear|wore|worn; sell|sold|sold; ride|rode|ridden",
  "mean|meant|meant; show|showed|shown/showed; throw|threw|thrown; quit|quit/quitted|quit/quitted; fight|fought|fought; understand|understood|understood; wake|woke|woken",
  "hide|hid|hidden; lead|led|led; steal|stole|stolen; spread|spread|spread; feed|fed|fed; rise|rose|risen; lend|lent|lent",
  "bite|bit|bitten; hang(걸다, 매달다)|hung|hung; shake|shook|shaken; split|split|split; shoot|shot|shot; blow|blew|blown; ring|rang|rung",
  "deal|dealt|dealt; freeze|froze|frozen; stick|stuck|stuck; burst|burst|burst; lie(거짓말하다)|lied|lied; bend|bent|bent; tear|tore|torn",
  "light|lit|lit; forgive|forgave|forgiven; dig|dug|dug; bet|bet|bet; lie(눕다, 놓여 있다)|lay|lain; strike|struck|struck; beat|beat|beaten",
  "seek|sought|sought; sink|sank|sunk; shine|shone|shone; upset|upset|upset; overcome|overcame|overcome; sweep|swept|swept; lay|laid|laid",
  "arise|arose|arisen; slide|slid|slid; swear|swore|sworn; broadcast|broadcast|broadcast; bleed|bled|bled; breed|bred|bred; swing|swung|swung",
  "shrink|shrank|shrunk; overtake|overtook|overtaken; bear|bore|borne/born; cast|cast|cast; flee|fled|fled; forbid|forbade|forbidden; spin|spun|spun",
  "sew|sewed|sewn/sewed; bind|bound|bound; found|founded|founded; bid|bid|bid; kneel|knelt/kneeled|knelt/kneeled; weave|wove|woven; wind|wound|wound",
  "spring|sprang|sprung; creep|crept|crept; speed|sped/speeded|sped/speeded; shed|shed|shed; weep|wept|wept; stink|stank|stunk; grind|ground|ground",
  "swell|swelled|swollen/swelled; sting|stung|stung; hang(교수형에 처하다)|hanged|hanged; spit|spat/spit|spat/spit; sow|sowed|sown/sowed; cling|clung|clung; wound|wounded|wounded",
].map((s, i) => s.split("; ").map((v, j): Verb => { const [w, p, pp] = v.split("|"); return { n: `V${String(i * 7 + j + 1).padStart(3, "0")}`, w, p: p.split("/"), pp: pp.split("/") }; }));

const base = (v: Verb) => v.w.split("(")[0];
/** 한 시험지에 함께 내면 답이 보이는 짝: found와 find, lay와 lie, take와 overtake */
const clash = (a: Verb, b: Verb) => {
  const x = base(a), y = base(b);
  return x !== y && ([...b.p, ...b.pp].includes(x) || [...a.p, ...a.pp].includes(y) || x.endsWith(y) || y.endsWith(x));
};

/** 불규칙동사를 내지 않는 시험(word_tests.verbs = false) */
export const NO_VERBS = { verbs_book_id: null, verbs_past: false };

/** 전에 만든 시험지에서 필요한 것 */
export type PastSheet = { test: number; date: string; book: number } & Pick<Sheet, "exam" | "irregular">;
const daysOf = (e: Exam) => (e.only ?? Array.from({ length: e.to - e.from + 1 }, (_, i) => e.from + i)).join();

/**
 * 그 교재, 그 Day 범위의 불규칙 문항. 섞지 않는 교재면 빈 목록.
 * sheets는 그 반의 반 시험지(최근 것부터, 재시험지 빼고). 재시험은 같은 시험, 같은 Day의 반 시험지에 나온 동사를 다시 낸다.
 */
export function pickVerbs(rule: { verbs_book_id: number | null; verbs_past: boolean }, exam: Exam, code: string, o: { test: number; book: number; retest: boolean; sheets: PastSheet[] }): Verb[] {
  if (!rule.verbs_book_id) return [];
  const mine = o.sheets.filter((s) => s.book === o.book);
  if (o.retest) {
    const again = mine.find((s) => s.test === o.test && daysOf(s.exam) === daysOf(exam))?.irregular;
    if (again?.length) return shuffle(again, makeRng(`${code}/irregular`));
  }
  // 이번 시험일보다 앞선 시험마다 마지막 시험지 한 장만 본 것으로 친다
  const last = new Map<number, PastSheet>();
  for (const s of mine) if (s.date < exam.date && !last.has(s.test)) last.set(s.test, s);
  const seen = new Set([...last.values()].flatMap((s) => (s.irregular ?? []).map((v) => v.n)));
  const inExam = (d: number) => (exam.only ? exam.only.includes(d) : d >= exam.from && d <= exam.to);
  const isNow = SETS.map((_, i) => inExam(i * 2 + 1) || inExam(i * 2 + 2));
  const rng = makeRng(`${code}/irregular`);
  const now = shuffle(SETS.filter((_, i) => isNow[i]).flat(), rng);
  if (!rule.verbs_past) return now.slice(0, N);
  const past = shuffle(SETS.slice(0, isNow.indexOf(true)).flat(), rng);
  const out: Verb[] = [];
  const take = (from: Verb[], upTo: number) => { for (const v of from) if (out.length < upTo && !out.includes(v) && !out.some((o) => clash(o, v))) out.push(v); };
  take(now, past.length ? N_NOW : N);
  if (past.length) take(past, N_NOW + N_ANY);
  take(past.filter((v) => !seen.has(v.n)), N);
  take(past, N);
  take(now, N);
  return shuffle(out, rng);
}
