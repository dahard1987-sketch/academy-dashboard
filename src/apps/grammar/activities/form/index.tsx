import { choice, Marked } from "../../choice";
import { FORM_EASY, FORM_MID, POS, ROLE_ALL, ROLE_EASY, ROLE_MID, SENTENCES } from "./data";
import { formOf, markOf, PartsLine, translationOf, wordsOf } from "./words";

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
type Item = { id: string; s: number; answer: string; marked: string };
const base = { contentVersion: 1, prompt: (x: Item) => <Marked text={x.marked} />,
  explain: (x: Item): [string, React.ReactNode][] => [["성분", <PartsLine key="p" words={wordsOf(x.s)} />], ["해석", translationOf(x.s)]] };

const roleItems = (p: string, refs: [number, number, number, string][]): Item[] =>
  refs.map(([s, a, b, answer]) => ({ id: `${p}-${s}-${a}`, s, answer, marked: markOf(wordsOf(s), a, b) }));
const formItems = (p: string, ss: number[]): Item[] =>
  ss.map((s) => ({ id: `${p}-${s}`, s, answer: formOf(wordsOf(s)), marked: markOf(wordsOf(s)) }));

export const roleEasy = choice({ ...base, key: "role-easy", label: "문장 성분 쉬움", pool: roleItems("re", ROLE_EASY), options: pick(ROLE_OPTS, ["S", "V", "O"]) });
export const roleMid = choice({ ...base, key: "role-mid", label: "문장 성분 중간", pool: roleItems("rm", ROLE_MID), options: pick(ROLE_OPTS, ["S", "V", "O", "C"]) });
export const role = choice({ ...base, key: "role", label: "문장 성분 어려움", pool: roleItems("r", ROLE_ALL), options: ROLE_OPTS });
export const formEasy = choice({ ...base, key: "form-easy", label: "5형식 쉬움", pool: formItems("fe", FORM_EASY), options: pick(FORM_OPTS, ["sv", "svo", "svoo"]) });
export const formMid = choice({ ...base, key: "form-mid", label: "5형식 중간", pool: formItems("fm", FORM_MID), options: FORM_OPTS });
export const form = choice({ ...base, key: "form", label: "5형식 어려움", pool: formItems("f", SENTENCES.map((_, i) => i)), options: FORM_OPTS });
export const pos = choice({ ...base, key: "pos", label: "품사 고르기", options: POS_OPTS,
  pool: POS.map(([s, at, answer]) => ({ id: `p-${s}-${at}`, s, answer, marked: markOf(wordsOf(s), at, at + 1) })) });
