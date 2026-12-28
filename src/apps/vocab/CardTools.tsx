import clsx from "clsx";
import { Shuffle, Volume2, VolumeX } from "lucide-react";
import { setPref, unmute, useMuted, usePrefs } from "./prefs";
import { hush } from "./speech";

/** 카드 위 단추 줄(미리보기와 낱말카드 공용): 앞면 언어, 섞기, 자동 발음. 계정에 저장 */
export function CardTools({ onMix, onFront }: { onMix: (on: boolean) => void; onFront?: () => void }) {
  const { shuffle, sound: auto, front } = usePrefs();
  const quiet = useMuted(), sound = auto && !quiet; // 소리를 쉬는 중이면 꺼진 것으로 보이고, 누르면 다시 난다
  const toggle = (on: boolean) => clsx("inline-flex size-10 items-center justify-center rounded-full transition duration-150 active:scale-90 motion-reduce:transform-none", on ? "bg-brand/10 text-brand-600" : "text-foreground-muted hover:bg-surface-200");
  return (
    <div className="flex items-center gap-1.5" onMouseDown={(e) => e.preventDefault()}>
      <button type="button" onClick={() => { hush(); setPref("front", front === "en" ? "ko" : "en"); onFront?.(); }} aria-label="앞면 바꾸기" aria-pressed={front === "ko"}
        className="relative mr-auto inline-flex h-10 items-center rounded-full bg-surface-200 p-1 text-base font-bold transition-transform duration-150 active:scale-95 motion-reduce:transform-none">
        <span aria-hidden className={clsx("absolute left-1 top-1 size-8 rounded-full bg-brand transition-transform duration-200 motion-reduce:transition-none", front === "ko" && "translate-x-8")} />
        {(["en", "ko"] as const).map((x) => <span key={x} className={clsx("relative inline-flex size-8 items-center justify-center transition-colors duration-200", front === x ? "text-white" : "text-foreground-lighter")}>{x === "en" ? "A" : "가"}</span>)}
      </button>
      <button type="button" onClick={() => { setPref("shuffle", !shuffle); onMix(!shuffle); }} aria-label="섞기" title="섞기" aria-pressed={shuffle} className={toggle(shuffle)}><Shuffle size={18} /></button>
      <button type="button" onClick={() => { if (!sound) unmute(); setPref("sound", !sound); hush(); }} aria-label="자동 발음" title="자동 발음" aria-pressed={sound} className={toggle(sound)}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
    </div>
  );
}
