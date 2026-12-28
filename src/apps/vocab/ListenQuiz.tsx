"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { audioUrl, randomVoice, voicesOf, type VocabCard } from "@features/vocab";
import { typingOk } from "./engine";
import { displayMeaning } from "./senses";
import { AnswerInput, Continue, Fix, QCard, useFeedback } from "./Quiz";

const MUTE_KEY = "vocab-mute-until";
const REPLAYS = 2;

/** "지금은 못 들어요"로 1시간 듣기 문제를 쉰다(이 기기만) */
export const muted = () => { try { return Number(localStorage.getItem(MUTE_KEY) ?? 0) > Date.now(); } catch { return false; } };
const muteHour = () => { try { localStorage.setItem(MUTE_KEY, String(Date.now() + 36e5)); } catch { /* 저장 못 해도 이번 회차는 쉰다 */ } };
export const hasAudio = (c: VocabCard) => voicesOf(c).length > 0;

/** 듣기: 발음만 듣고 철자를 쓴다. 목소리는 문제마다 무작위(다시 듣기는 같은 목소리), 다시 듣기 2번. 뜻은 답한 뒤에 */
export function ListenQuiz({ card, onAnswer, onMute }: { card: VocabCard; onAnswer: () => void; onMute: () => void }) {
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [text, setText] = useState("");
  const [left, setLeft] = useState(REPLAYS);
  const input = useRef<HTMLInputElement>(null);
  const el = useRef<HTMLAudioElement | null>(null);
  const [plays, setPlays] = useState(0);
  const [voice] = useState(() => randomVoice(card));
  const play = async () => {
    const url = await audioUrl(card, voice);
    if (!url) return;
    el.current?.pause();
    el.current = new Audio(url);
    void el.current.play().then(() => setPlays((n) => n + 1), () => undefined);
  };
  useEffect(() => { input.current?.focus(); void play(); return () => el.current?.pause(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const replay = () => { if (left > 0) { setLeft(left - 1); void play(); } input.current?.focus(); };
  const submit = () => { if (ok === null && text.trim()) setOk(typingOk(text, card.word)); };

  return (
    <div className="flex flex-col gap-4">
      <QCard card={card} done={ok !== null}>
        <div className="flex flex-col items-center gap-3 py-6">
          <button type="button" onClick={replay} disabled={left === 0 && ok === null} aria-label="다시 듣기"
            className="relative inline-flex size-20 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover disabled:opacity-40">
            {plays > 0 && <span key={plays} aria-hidden className="vocab-wave pointer-events-none absolute inset-0 rounded-full bg-brand" />}
            <Volume2 size={34} className="relative" />
            <span className="tabular absolute -right-1 -top-1 inline-flex size-6 items-center justify-center rounded-full border border-default bg-surface-100 text-xs font-bold text-foreground-light">{left}</span>
          </button>
          {ok !== null && <span className="text-base text-foreground-light">{displayMeaning(card.meaning)}</span>}
        </div>
        {ok === false ? <Fix mine={text.trim()} answer={card.word} /> : <AnswerInput value={text} onChange={setText} onSubmit={submit} ok={ok} inputRef={input} />}
        {ok === false && <Continue onNext={next} />}
      </QCard>
      {ok === null && (
        <button type="button" onClick={() => { muteHour(); onMute(); }}
          className="inline-flex h-10 items-center gap-2 self-center rounded-lg px-3 text-sm font-semibold text-foreground-light hover:bg-surface-200 hover:text-foreground">
          <VolumeX size={16} />지금은 못 들어요
        </button>
      )}
    </div>
  );
}
