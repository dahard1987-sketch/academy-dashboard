import { Fragment } from "react";

/** 문항 글: <u>는 밑줄, ___는 빈칸, 화살표는 SUIT 모양이 달라 따로, 줄바꿈은 그대로. 그 밖의 태그는 글자로 나온다 */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/(<u>.*?<\/u>|___|→|\n)/).map((t, i) => (
    t === "___" ? <span key={i} className="bl" /> : t === "→" ? <span key={i} className="ar">→</span> : t === "\n" ? <br key={i} /> : t.startsWith("<u>") ? <u key={i}>{t.slice(3, -4)}</u> : <Fragment key={i}>{t}</Fragment>
  ))}</>;
}
