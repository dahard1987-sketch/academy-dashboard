import type { Subject } from "./mock";

// 블록은 불투명 바탕(surface-100) 위에 과목색 10%를 얹어 눈금선이 비치지 않게 한다.
export const subjectTint: Record<Subject, { block: string; dot: string; text: string }> = {
  eng: { block: "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-eng)/0.12),rgb(var(--subject-eng)/0.12))] border-subject-eng/35", dot: "bg-subject-eng", text: "text-subject-eng" },
  math: { block: "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-math)/0.1),rgb(var(--subject-math)/0.1))] border-subject-math/35", dot: "bg-subject-math", text: "text-subject-math" },
  kor: { block: "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-kor)/0.1),rgb(var(--subject-kor)/0.1))] border-subject-kor/35", dot: "bg-subject-kor", text: "text-subject-kor" },
  sci: { block: "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-sci)/0.1),rgb(var(--subject-sci)/0.1))] border-subject-sci/35", dot: "bg-subject-sci", text: "text-subject-sci" },
};
