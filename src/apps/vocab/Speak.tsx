"use client";
import { useRef } from "react";
import { Volume2 } from "lucide-react";
import { audioUrl, voicesOf, type VocabCard } from "@features/vocab";

/** 음성 파일이 있는 카드만 스피커. 누를 때마다 있는 목소리 중 무작위. 브라우저 기본 음성은 쓰지 않는다 */
export function Speak({ card }: { card: VocabCard }) {
  const el = useRef<HTMLAudioElement | null>(null);
  if (!voicesOf(card).length) return null;
  const play = async () => {
    const url = await audioUrl(card);
    if (!url) return;
    el.current?.pause();
    el.current = new Audio(url);
    void el.current.play();
  };
  return (
    <button type="button" aria-label="듣기" onClick={(e) => { e.stopPropagation(); void play(); }}
      className="inline-flex size-9 items-center justify-center rounded-full text-foreground-light transition-colors hover:bg-surface-200 hover:text-foreground">
      <Volume2 size={18} />
    </button>
  );
}
