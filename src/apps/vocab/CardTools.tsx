import clsx from "clsx";
import { ArrowLeftRight, Shuffle, Volume2, VolumeX } from "lucide-react";
import { setPref, usePrefs } from "./prefs";
import { hush } from "./speech";

/** 카드 위 단추 줄(미리보기와 낱말카드 공용): 앞면 언어, 섞기, 자동 발음. 이 기기에 저장 */
export function CardTools({ onMix, onFront }: { onMix: (on: boolean) => void; onFront?: () => void }) {
  const { shuffle, sound, front } = usePrefs();
  const toggle = (on: boolean) => clsx("inline-flex size-10 items-center justify-center rounded-full transition duration-150 active:scale-90 motion-reduce:transform-none", on ? "bg-brand/10 text-brand-600" : "text-foreground-muted hover:bg-surface-200");
  return (
    <div className="flex items-center gap-1.5" onMouseDown={(e) => e.preventDefault()}>
      <button type="button" onClick={() => { hush(); setPref("front", front === "en" ? "ko" : "en"); onFront?.(); }} aria-label="앞면 바꾸기"
        className="mr-auto inline-flex h-10 items-center gap-2 rounded-full border border-default bg-surface-100 px-4 text-sm font-bold text-foreground transition duration-150 hover:border-brand active:scale-95 motion-reduce:transform-none">
        {front === "en" ? "영어" : "한국어"}<ArrowLeftRight size={14} className="text-foreground-lighter" /><span className="font-medium text-foreground-lighter">{front === "en" ? "한국어" : "영어"}</span>
      </button>
      <button type="button" onClick={() => { setPref("shuffle", !shuffle); onMix(!shuffle); }} aria-label="섞기" title="섞기" aria-pressed={shuffle} className={toggle(shuffle)}><Shuffle size={18} /></button>
      <button type="button" onClick={() => { setPref("sound", !sound); hush(); }} aria-label="자동 발음" title="자동 발음" aria-pressed={sound} className={toggle(sound)}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
    </div>
  );
}
