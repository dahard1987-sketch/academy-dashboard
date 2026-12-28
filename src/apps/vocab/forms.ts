// 같은 단어의 다른 형태 가리기(화면 없음). 예문 빈칸에서 "operate"를 썼는데 정답이 "operated"인 경우를 찾는다.
// 규칙 변화(-s, -ed, -ing, -er, -est, -ly)는 접미사를 떼어 기본형 후보를 만들고, 불규칙 변화는 표로 찾는다.
// 두 낱말의 기본형 후보가 겹치면 같은 단어로 본다. 오타는 같은 단어가 아니다.

const IRREGULAR: Record<string, string> = {
  be: "am is are was were been being", have: "has had having", do: "does did done doing", go: "goes went gone going",
  arise: "arose arisen", awake: "awoke awoken", bear: "bore born borne", beat: "beaten", become: "became", begin: "began begun",
  bend: "bent", bind: "bound", bite: "bit bitten", bleed: "bled", blow: "blew blown", break: "broke broken", breed: "bred",
  bring: "brought", build: "built", burn: "burnt", buy: "bought", catch: "caught", choose: "chose chosen", cling: "clung",
  come: "came", creep: "crept", deal: "dealt", dig: "dug", draw: "drew drawn", dream: "dreamt", drink: "drank drunk",
  drive: "drove driven", eat: "ate eaten", fall: "fell fallen", feed: "fed", feel: "felt", fight: "fought", find: "found",
  flee: "fled", fly: "flew flown flies", forbid: "forbade forbidden", forget: "forgot forgotten", forgive: "forgave forgiven",
  freeze: "froze frozen", get: "got gotten", give: "gave given", grind: "ground", grow: "grew grown", hang: "hung",
  hear: "heard", hide: "hid hidden", hold: "held", keep: "kept", kneel: "knelt", know: "knew known", lay: "laid",
  lead: "led", lean: "leant", leap: "leapt", learn: "learnt", leave: "left", lend: "lent", lie: "lay lain lying",
  light: "lit", lose: "lost", make: "made", mean: "meant", meet: "met", mislead: "misled", mistake: "mistook mistaken",
  overcome: "overcame", overtake: "overtook overtaken", pay: "paid", prove: "proven", ride: "rode ridden", ring: "rang rung",
  rise: "rose risen", run: "ran", say: "said", see: "saw seen", seek: "sought", sell: "sold", send: "sent", sew: "sewn",
  shake: "shook shaken", shine: "shone", shoot: "shot", show: "shown", shrink: "shrank shrunk", sing: "sang sung",
  sink: "sank sunk", sit: "sat", sleep: "slept", slide: "slid", speak: "spoke spoken", speed: "sped", spend: "spent",
  spin: "spun", spit: "spat", split: "split", spoil: "spoilt", spread: "spread", spring: "sprang sprung", stand: "stood",
  steal: "stole stolen", stick: "stuck", sting: "stung", stink: "stank stunk", strike: "struck", strive: "strove striven",
  swear: "swore sworn", sweep: "swept", swim: "swam swum", swing: "swung", take: "took taken", teach: "taught",
  tear: "tore torn", tell: "told", think: "thought", throw: "threw thrown", undergo: "underwent undergone",
  understand: "understood", undertake: "undertook undertaken", wake: "woke woken", wear: "wore worn", weave: "wove woven",
  weep: "wept", win: "won", wind: "wound", withdraw: "withdrew withdrawn", write: "wrote written", seize: "seized",
  good: "better best", well: "better best", bad: "worse worst", ill: "worse worst", many: "more most", much: "more most",
  little: "less least", far: "farther further farthest furthest", child: "children", person: "people", man: "men",
  woman: "women", foot: "feet", tooth: "teeth", mouse: "mice", goose: "geese", analysis: "analyses", crisis: "crises",
  phenomenon: "phenomena", criterion: "criteria", medium: "media", datum: "data", i: "me my mine", we: "us our ours",
  he: "him his", she: "her hers", they: "them their theirs", one: "one's oneself", oneself: "myself yourself himself herself itself ourselves yourselves themselves",
};
const BACK = new Map<string, string[]>();
for (const [base, forms] of Object.entries(IRREGULAR)) for (const f of forms.split(" ")) BACK.set(f, [...(BACK.get(f) ?? []), base]);

const VOWEL = /[aeiou]/;
/** 낱말 하나의 기본형 후보(자기 자신 포함). 3글자 미만 후보는 버린다 */
export function lemmasOf(word: string): Set<string> {
  const w = word.toLowerCase().replace(/\u2019/g, "'");
  const out = new Set<string>([w, ...(BACK.get(w) ?? [])]);
  const add = (s: string) => { if (s.length >= 3 || BACK.has(w)) out.add(s); };
  const undouble = (s: string) => (/([b-df-hj-np-tv-z])\1$/.test(s) ? s.slice(0, -1) : s);
  for (const [suf, reps] of [
    ["ies", ["y"]], ["ves", ["f", "fe"]], ["es", ["", "e"]], ["s", [""]], ["'s", [""]],
    ["ied", ["y"]], ["ed", ["", "e"]], ["d", [""]],
    ["ying", ["ie", "y"]], ["ing", ["", "e"]],
    ["ier", ["y"]], ["iest", ["y"]], ["er", ["", "e"]], ["est", ["", "e"]], ["r", [""]], ["st", [""]],
    ["ily", ["y"]], ["ly", [""]], ["ally", ["al", ""]], ["ness", [""]],
  ] as [string, string[]][]) {
    if (!w.endsWith(suf)) continue;
    const stem = w.slice(0, -suf.length);
    if (!VOWEL.test(stem)) continue;
    for (const r of reps) { add(stem + r); add(undouble(stem) + r); }
  }
  for (const l of [...out]) for (const b of BACK.get(l) ?? []) out.add(b);
  return out;
}

/** 기본형에서 규칙 변화로 만들 수 있는 형태(불규칙 포함) */
function formsOf(l: string): Set<string> {
  const out = new Set<string>([l, ...(IRREGULAR[l]?.split(" ") ?? [])]);
  const cy = /[^aeiou]y$/.test(l), e = l.endsWith("e"), dbl = /[^aeiou][aeiou][b-df-hj-np-tv-z]$/.test(l) && !/[wxy]$/.test(l);
  const base = cy ? l.slice(0, -1) + "i" : l;
  out.add(cy ? base + "es" : /(s|x|z|ch|sh|o)$/.test(l) ? l + "es" : l + "s");
  out.add(e ? l + "d" : base + "ed");
  out.add(e ? l + "r" : base + "er"); out.add(e ? l + "st" : base + "est");
  out.add(l.endsWith("ie") ? l.slice(0, -2) + "ying" : e && !l.endsWith("ee") ? l.slice(0, -1) + "ing" : l + "ing");
  if (dbl) { const d = l + l.slice(-1); out.add(d + "ed"); out.add(d + "ing"); out.add(d + "er"); out.add(d + "est"); }
  out.add(cy ? base + "ly" : l.endsWith("le") ? l.slice(0, -1) + "y" : l.endsWith("ic") ? l + "ally" : l + "ly");
  if (/(f|fe)$/.test(l)) out.add(l.replace(/fe?$/, "ves"));
  out.add(l + "'s");
  return out;
}

/** 같은 단어의 다른 형태인가: 두 낱말 모두 같은 기본형에서 만들어지는 형태여야 한다(오타는 아님) */
export const sameWord = (a: string, b: string) => {
  const la = lemmasOf(a);
  return [...lemmasOf(b)].some((x) => la.has(x) && formsOf(x).has(a.toLowerCase()) && formsOf(x).has(b.toLowerCase()));
};

const tokens = (t: string) => t.toLowerCase().normalize("NFKC").replace(/[\u2019\u2018`]/g, "'").replace(/[^a-z' -]/g, " ").split(/[\s-]+/).filter(Boolean);

/**
 * 빈칸 답 판정. ok: 정확히 같음(공백, 대소문자, 따옴표 모양 무시)
 * form: 낱말 수가 같고 낱말마다 같거나 같은 단어의 다른 형태(하나 이상 다름). 예: operate / operated, be busy / was busy
 * wrong: 그 밖(오타 포함)
 */
export function checkForm(input: string, answer: string): "ok" | "form" | "wrong" {
  const a = tokens(input), b = tokens(answer);
  if (!a.length) return "wrong";
  if (a.join(" ") === b.join(" ")) return "ok";
  if (a.length !== b.length) return "wrong";
  return a.every((x, i) => x === b[i] || sameWord(x, b[i])) ? "form" : "wrong";
}
