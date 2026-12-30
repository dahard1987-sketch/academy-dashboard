const flat = (t: string) => t.normalize("NFKC").replace(/[\u2018\u2019`]/g, "'").toLowerCase();

/** 흐린 정답을 앞에서부터 어디까지 채웠나. 맞지 않는 글자는 없던 것으로 친다(휴대폰 자판은 친 글자를 되돌릴 수 없어서). 띄어쓰기와 붙임표는 안 쳐도 넘어간다.
 *  miss: 마지막에 친 글자가 맞지 않았다 */
export function trace(answer: string, typed: string): { n: number; miss: boolean } {
  const want = [...answer];
  let n = 0, miss = false;
  for (const c of typed) {
    const skip = want[n] && /[\s-]/.test(want[n]) && want[n + 1] !== undefined && flat(c) === flat(want[n + 1]);
    if (skip) n += 2; else if (want[n] !== undefined && flat(c) === flat(want[n])) n++; else { miss = n < want.length && !!c.trim(); continue; }
    miss = false;
  }
  return { n, miss };
}
