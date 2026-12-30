import clsx from "clsx";

const SRC = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/mpick-mark.png`;

/** 디자인시트의 M-Pick 마크 원본. 화면 머리와 중등부 인쇄물 머리줄에 쓴다. 색과 비율을 바꾸지 않고 둘레를 높이의 1/4 이상 비운다 */
export const LogoMark = ({ className }: { className?: string }) => <img src={SRC} alt="" aria-hidden="true" className={clsx("shrink-0 object-contain", className)} />;
