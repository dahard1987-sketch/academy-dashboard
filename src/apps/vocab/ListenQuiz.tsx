"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Volume2, VolumeX } from "lucide-react";
import { voicesOf, type VocabCard } from "@features/vocab";
import { typingOk } from "./engine";
import { displayMeaning } from "@features/vocab";
import { muteHour, unmute, useMuted } from "./prefs";
import { hush, say, sayAll } from "./speech";
import { AnswerInput } from "./AnswerInput";
import { QCard, useFeedback } from "./Quiz";

const REPLAYS = 2, GAP = 1200; // 처음 한 번 뒤로 더 들려주는 횟수와 간격(ms)
/** 듣기 문제 아래: 소리 없이 풀기와 다시 듣고 풀기. 같은 자리에서 오간다 */
export function HearSwitch({ off }: { off?: boolean }) {
  const quiet = useMuted(), Icon = quiet ? Volume2 : VolumeX;
  return (
    <button type="button" disabled={off} onClick={quiet ? unmute : muteHour}
      className={clsx("inline-flex h-10 items-center gap-2 self-center rounded-lg px-3 text-sm font-semibold hover:bg-surface-200", quiet ? "text-brand-600" : "text-foreground-light hover:text-foreground", off && "invisible")}>
      <Icon size={16} />{quiet ? "이제 들을 수 있어" : "지금은 못 들어"}
    </button>
  );
}
export const hasAudio = (c: VocabCard) => voicesOf(c).length > 0;

/** 듣기: 발음만 듣고 철자를 쓴다. 열리면 한 번, 간격을 두고 2번 더 저절로 들려주며 남은 횟수를 줄인다(누르면 기다리지 않고 바로). 목소리는 매번 무작위. 뜻은 답한 뒤에 */
export function ListenQuiz({ card, onAnswer }: { card: VocabCard; onAnswer: () => void }) {
  const { ok, setOk, next } = useFeedback(onAnswer, (right) => (right ? undefined : sayAll(card)), true); // 맞히면 방금 들은 말이라 틀렸을 때만
  const [text, setText] = useState("");
  const [left, setLeft] = useState(REPLAYS);
  const rest = useRef(REPLAYS), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const [plays, setPlays] = useState(0);
  const stop = () => { clearTimeout(timer.current); rest.current = 0; };
  const play = () => {
    clearTimeout(timer.current);
    void say(card, () => { if (rest.current > 0) timer.current = setTimeout(again, GAP); }).then((ok) => { if (ok) setPlays((n) => n + 1); });
  };
  const again = () => { setLeft(--rest.current); play(); };
  useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { rest.current = REPLAYS; play(); return () => { stop(); hush(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const replay = () => { if (ok !== null) play(); else if (rest.current > 0) again(); input.current?.focus({ preventScroll: true }); };
  const submit = () => { if (ok === null && text.trim()) { stop(); setOk(typingOk(text, card.word)); } };

  return (
    <div className="flex flex-col gap-4">
      <QCard card={card} done={ok !== null} typed>
        <div className="flex flex-col items-center gap-3 py-6 touch:gap-2 touch:py-1">
          <button type="button" onClick={replay} disabled={left === 0 && ok === null} aria-label="다시 듣기"
            className="relative inline-flex size-20 items-center touch:size-16 desk:size-28 justify-center rounded-full bg-brand text-white hover:bg-brand-hover disabled:opacity-40">
            {plays > 0 && <span key={plays} aria-hidden className="vocab-wave pointer-events-none absolute inset-0 rounded-full bg-brand" />}
            <Volume2 size={34} className="relative" />
            <span className="tabular absolute -right-1 -top-1 inline-flex size-6 items-center justify-center rounded-full border border-default bg-surface-100 text-xs font-bold text-foreground-light">{left}</span>
          </button>
          <span aria-hidden={ok === null} className={clsx("text-center text-base text-foreground-light desk:text-2xl", ok === null && "invisible")}>{displayMeaning(card.meaning)}</span>
        </div>
        <AnswerInput value={text} onChange={setText} onSubmit={submit} ok={ok} inputRef={input} answer={card.word} onCopied={next} />
      </QCard>
      <HearSwitch off={ok !== null} />
    </div>
  );
}
