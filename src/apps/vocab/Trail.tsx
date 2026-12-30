import clsx from "clsx";
import { Check } from "lucide-react";
import { isPart, modeLabel, type Course } from "@features/vocab";
import { ModeIcon } from "./ModeIcon";

/** 세트의 길: 묶음은 번호 동그라미, 그 뒤 예문, 불규칙, 틀린 단어는 그림. 테두리가 한 만큼 찬다. 지금 것만 누를 수 있다 */
export function Trail({ course, onPick }: { course: Course; onPick?: () => void }) {
  const sum = (xs: { total: number; left: number }[]) => { const t = xs.reduce((a, s) => a + s.total, 0); return t ? 1 - xs.reduce((a, s) => a + s.left, 0) / t : 1; };
  const rest = course.steps.filter((s) => !isPart(s.mode)), next = course.at < 0 ? rest.find((s) => s.left) : undefined;
  const stops = [
    ...course.parts.map((p, i) => ({ key: `${i + 1}`, name: `묶음 ${i + 1}`, done: sum(p.steps), here: i === course.at, face: <span className="tabular text-base font-bold">{i + 1}</span> })),
    ...rest.map((s) => ({ key: s.mode, name: modeLabel[s.mode], done: sum([s]), here: s === next, face: <ModeIcon mode={s.mode} size={20} /> })),
  ];
  return (
    <ol className="flex flex-wrap justify-center gap-x-3 gap-y-4 lg:gap-x-4">
      {stops.map((x) => {
        const whole = x.done >= 1;
        return (
          <li key={x.key}>
            <button type="button" disabled={!onPick || !x.here} onClick={onPick} aria-label={`${x.name} ${Math.round(x.done * 100)}%`} aria-current={x.here ? "step" : undefined}
              style={whole ? undefined : { background: `conic-gradient(rgb(var(--brand)) ${x.done * 360}deg, rgb(var(--surface-300)) 0)` }}
              className={clsx("inline-flex size-12 items-center justify-center rounded-full p-1 transition duration-150 enabled:active:scale-90 motion-reduce:transform-none", whole && "bg-success", x.here && "shadow-[0_0_0_4px_rgb(var(--brand)/0.2)]")}>
              <span className={clsx("inline-flex size-full items-center justify-center rounded-full", whole ? "text-white" : x.here ? "bg-brand text-white" : "bg-surface-100 text-foreground-light")}>
                {whole ? <Check size={22} strokeWidth={3} /> : x.face}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
