import { Fragment } from "react";
import { ONEHOUR } from "@/lib/handout";

const asset = (p: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${p}`;

export const OneHour = () => <img className="oh" src={asset("/brand/onehour.png")} alt="1hour" />;

/** 독서 플랫폼 로고. Bookr만 로고가 있고 나머지는 이름을 쓴다 */
export function ReadingMark({ platform }: { platform: string }) {
  if (platform !== "Bookr") return <span className="rp">{platform}</span>;
  return (
    <span className="bk">
      <img className="bm" src={asset("/brand/bookr-mark.png")} alt="" />
      <img className="bw" src={asset("/brand/bookr-word.png")} alt="BOOKR" />
    </span>
  );
}
export const BookrMascot = () => <img className="goal" src={asset("/brand/bookr-mark.png")} alt="" />;

/** 숙제 문구 — 원아워 자리에 로고를 넣는다 */
export function HwText({ text }: { text: string }) {
  const parts = text.split(ONEHOUR);
  return <>{parts.map((p, i) => <Fragment key={i}>{p}{i < parts.length - 1 && <OneHour />}</Fragment>)}</>;
}
