// 옮길 교재와 회차. src는 받아 둔 원본(.local/listening/src), key는 바꾸지 않는다: 출판사와 회차 수(판), 레벨, 회차
const n = (count, f) => Array.from({ length: count }, (_, i) => f(i + 1));
const two = (i) => String(i).padStart(2, "0");
const round = (dir, prefix) => (kind, letter, name) => (i) => ({ key: `${prefix}-${letter}${two(i)}`, id: `${kind}-${i}`, files: [`${dir}/${kind}-${i}.js`], title: `${name} ${i}회`, version: 1 });

const ne = round("nl", "ne22-l1");
const visang = (level) => {
  const r = round(`v${level}`, `vs24-l${level}`);
  return { book: `비상 중학영어 듣기모의고사 24회 Level ${level}`, rounds: [...n(20, r("practice", "p", "실전모의고사")), ...n(2, r("advanced", "a", "고난도 실전모의고사")), ...n(2, r("final", "f", "Final Test"))] };
};
export const BOOKS = [
  { book: "능률 중학영어 듣기 모의고사 22회 Level 1",
    // 17회만 대본과 음원이 따로 있다
    rounds: [...n(18, ne("practice", "p", "실전모의고사")), ...n(2, ne("advanced", "a", "고난도 실전모의고사"))].map((r) => (r.id === "practice-17" ? { ...r, files: ["nl/script-data.js", "nl/audio-data.js"] } : r)) },
  visang(1), visang(2),
];
