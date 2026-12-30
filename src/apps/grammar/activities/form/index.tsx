import { choice, Marked } from "../../choice";
import { FORM_EASY, FORM_MID, POS, ROLE_ALL, ROLE_EASY, ROLE_MID, SENTENCES } from "./data";
import { formOf, markOf, PartsLine, srcOf, wordsOf, type Src } from "./words";

export { parts } from "./Paint";

const ROLE_OPTS = [
  { value: "S", label: "주어", sub: "S" }, { value: "V", label: "동사", sub: "V" }, { value: "O", label: "목적어", sub: "O" },
  { value: "C", label: "보어", sub: "C" }, { value: "M", label: "수식어", sub: "M" },
];
const FORM_OPTS = [
  { value: "sv", label: "1형식", sub: "SV" }, { value: "svc", label: "2형식", sub: "SVC" }, { value: "svo", label: "3형식", sub: "SVO" },
  { value: "svoo", label: "4형식", sub: "SVOO" }, { value: "svoc", label: "5형식", sub: "SVOC" },
];
const POS_OPTS = [
  { value: "noun", label: "명사" }, { value: "pronoun", label: "대명사" }, { value: "verb", label: "동사" },
  { value: "adjective", label: "형용사" }, { value: "adverb", label: "부사" }, { value: "preposition", label: "전치사" },
];
const pick = <T extends { value: string }>(opts: T[], answers: string[]) => opts.filter((o) => answers.includes(o.value));
type Item = { id: string; src: Src; answer: string; marked: string; level?: string };
const base = { contentVersion: 1, prompt: (x: Item) => <Marked text={x.marked} />,
  explain: (x: Item): [string, React.ReactNode][] => [["성분", <PartsLine key="p" words={wordsOf(x.src)} />], ["해석", x.src[1]]] };

const roleItems = (level: string, p: string, refs: [number, number, number, string][]): Item[] =>
  refs.map(([s, a, b, answer]) => { const src = srcOf(s); return { id: `${p}-${s}-${a}`, level, src, answer, marked: markOf(wordsOf(src), a, b) }; });
const formItems = (level: string, p: string, ss: number[]): Item[] =>
  ss.map((s) => { const src = srcOf(s); return { id: `${p}-${s}`, level, src, answer: formOf(wordsOf(src)), marked: markOf(wordsOf(src)) }; });

/** 난이도: 문장과 표시한 곳, 보기가 함께 달라진다 */
const leveled = { defaults: { params: { level: "1" } }, only: (p: Record<string, unknown> | undefined, x: Item) => x.level === (p?.level ?? "1") };
const ROLES_BY: Record<string, string[]> = { "1": ["S", "V", "O"], "2": ["S", "V", "O", "C"] };
export const role = choice<Item>({ ...base, ...leveled, key: "role", label: "문장 성분", pool: [...roleItems("1", "re", ROLE_EASY), ...roleItems("2", "rm", ROLE_MID), ...roleItems("3", "r", ROLE_ALL)],
  options: (x) => { const some = ROLES_BY[x.level ?? ""]; return some ? pick(ROLE_OPTS, some) : ROLE_OPTS; } });
export const five = choice<Item>({ ...base, ...leveled, key: "five", label: "5형식", pool: [...formItems("1", "fe", FORM_EASY), ...formItems("2", "fm", FORM_MID), ...formItems("3", "f", SENTENCES.map((_, i) => i))],
  options: (x) => (x.level === "1" ? pick(FORM_OPTS, ["sv", "svo", "svoo"]) : FORM_OPTS) });
export const pos = choice({ ...base, key: "pos", label: "품사 고르기", options: POS_OPTS,
  pool: POS.map(([s, at, answer]) => { const src = srcOf(s); return { id: `p-${s}-${at}`, src, answer, marked: markOf(wordsOf(src), at, at + 1) }; }) });
