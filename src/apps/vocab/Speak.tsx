"use client";
import { Volume2 } from "lucide-react";
import { voicesOf, type VocabCard } from "@features/vocab";
import { say } from "./speech";

/** 음성 파일이 있는 카드만 스피커. 브라우저 기본 음성은 쓰지 않는다 */
export function Speak({ card }: { card: VocabCard }) {
  if (!voicesOf(card).length) return null;
  return (
    <button type="button" aria-label="듣기" onClick={(e) => { e.stopPropagation(); void say(card); }}
      className="inline-flex size-9 items-center justify-center rounded-full text-foreground-light transition-colors hover:bg-surface-200 hover:text-foreground">
      <Volume2 size={18} />
    </button>
  );
}
