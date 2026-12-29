import clsx from "clsx";
import { Shuffle, Volume2, VolumeX } from "lucide-react";
import { setPref, unmute, type Face, useMuted, usePrefs } from "./prefs";
import { hush } from "./speech";

const FACES: [Face, string][] = [["ko", "한"], ["mix", "한영"], ["en", "영"]];

/** 카드 위 단추 줄(미리보기와 낱말카드 공용): 앞면 언어, 섞기, 자동 발음. 계정에 저장 */
export function CardTools({ onMix, onFront }: { onMix: (on: boolean) => void; onFront?: () => void }) {
  const { shuffle, sound: auto, face } = usePrefs();
  const quiet = useMuted(), sound = auto && !quiet; // 소리를 쉬는 중이면 꺼진 것으로 보이고, 누르면 다시 난다
  const toggle = (on: boolean) => clsx("inline-flex size-10 items-center justify-center rounded-full transition duration-150 active:scale-90 motion-reduce:transform-none", on ? "bg-brand/10 text-brand-600" : "text-foreground-muted hover:bg-surface-200");
  return (
    <div className="flex items-center gap-1.5" onMouseDown={(e) => e.preventDefault()}>
      <div role="group" aria-label="앞면" className="relative mr-auto inline-flex h-10 items-center rounded-full bg-surface-200 p-1 text-sm font-bold">
        <span aria-hidden className="absolute left-1 top-1 h-8 w-11 rounded-full bg-brand transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `translateX(${FACES.findIndex(([x]) => x === face) * 100}%)` }} />
        {FACES.map(([x, label]) => (
          <button key={x} type="button" aria-pressed={face === x} onClick={() => { if (face === x) return; hush(); setPref("face", x); onFront?.(); }}
            className={clsx("relative inline-flex h-8 w-11 items-center justify-center rounded-full transition-colors duration-200", face === x ? "text-white" : "text-foreground-lighter hover:text-foreground")}>{label}</button>
        ))}
      </div>
      <button type="button" onClick={() => { setPref("shuffle", !shuffle); onMix(!shuffle); }} aria-label="섞기" title="섞기" aria-pressed={shuffle} className={toggle(shuffle)}><Shuffle size={18} /></button>
      <button type="button" onClick={() => { if (!sound) unmute(); setPref("sound", !sound); hush(); }} aria-label="자동 발음" title="자동 발음" aria-pressed={sound} className={toggle(sound)}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
    </div>
  );
}
