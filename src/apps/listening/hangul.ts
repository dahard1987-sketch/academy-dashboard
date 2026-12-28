/** 한글 자판으로 친 글자를 같은 자리의 영어로(한/영을 안 바꾸고 친 답) */
const CONS = "r R s e E f a q Q t T d w W c z x v g".split(" ");
const VOW = "k o i O j p u P h hk ho hl y n nj np nl b m ml l".split(" ");
const FIN = " r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g".split(" ");
const JAMO = new Map<string, string>([
  ...[..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"].map((c, i) => [c, CONS[i]] as const),
  ...[..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"].map((c, i) => [c, VOW[i]] as const),
  ...[..."ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ"].map((c, i) => [c, ["rt", "sw", "sg", "fr", "fa", "fq", "ft", "fx", "fv", "fg", "qt"][i]] as const),
]);
export const toEnglish = (s: string) => s.normalize("NFC").replace(/[가-힣ㄱ-ㅣ]/g, (c) => {
  const n = c.charCodeAt(0) - 0xac00;
  return JAMO.get(c) ?? CONS[Math.floor(n / 588)] + VOW[Math.floor(n / 28) % 21] + FIN[n % 28];
});
