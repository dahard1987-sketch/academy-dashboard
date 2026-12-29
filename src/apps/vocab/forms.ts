// 예문 빈칸 답 판정(화면 없음). "operate"를 썼는데 정답이 "operated"인 경우를 찾는다
import { sameWord } from "@core";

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
