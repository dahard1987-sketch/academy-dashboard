// 종 소리: 이름(bell_sounds), PC 미리듣기(Web Audio). 기기와 같은 음량 균형(gain)을 써서 비슷하게 들린다.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@core";

export type Sound = { id: string; name: string; notes: [number, number][][] | null; audio: string | null };
export const soundKeys = { all: ["bell", "sounds"] as const };

async function fetchSounds() {
  const { data, error } = await supabase.from("bell_sounds").select("id, name, notes, audio");
  if (error) throw new Error(error.message);
  const order = (id: string) => (id === "PREVOICE" ? 99 : Number(id.slice(5)));
  return ((data ?? []) as unknown as Sound[]).sort((a, b) => order(a.id) - order(b.id));
}

export function useSounds() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: soundKeys.all, queryFn: fetchSounds, staleTime: Infinity });
  return {
    ...q,
    rename: async (id: string, name: string) => {
      const { error } = await supabase.from("bell_sounds").update({ name, updated_at: new Date().toISOString() }).eq("id", id);
      await qc.invalidateQueries({ queryKey: soundKeys.all });
      return error?.message;
    },
  };
}

/**
 * 음높이별 음량(0~1). 작은 스피커는 낮은 음이 약하고 높은 음이 거칠게 들려서 낮은 음은 그대로, 높은 음은 줄인다.
 * 펌웨어 player.h의 noteGain과 같은 값이어야 한다. 악보(음높이, 길이)는 바꾸지 않는다.
 */
export function noteGain(midi: number) {
  if (midi <= 72) return 1;
  if (midi <= 84) return 1 - ((midi - 72) / 12) * 0.25;   // C5~C6: 1 → 0.75
  return Math.max(0.5, 0.75 - ((midi - 84) / 16) * 0.25);  // C6 위: 0.75 → 0.5
}
/** 동시에 울리는 성부가 많을수록 각 성부를 줄여 합쳐도 찢어지지 않게 */
export const voiceHeadroom = (voices: number) => (voices >= 3 ? 0.55 : voices === 2 ? 0.7 : 1);

let ctx: AudioContext | null = null, active: { stop: () => void } | null = null;

export function stopPreview() { active?.stop(); active = null; }

/** 미리듣기. 끝나면 onEnd. 다른 소리를 틀면 앞의 것은 멈춘다 */
export function preview(s: Sound, volume = 0.6, onEnd?: () => void) {
  stopPreview();
  ctx ??= new AudioContext();
  const ac = ctx, out = ac.createGain(), t0 = ac.currentTime + 0.05;
  out.gain.value = volume;
  out.connect(ac.destination);
  let end = t0, stopped = false;
  const stops: (() => void)[] = [];
  if (s.audio) {
    const el = new Audio(`data:audio/mpeg;base64,${s.audio}`);
    el.volume = volume; el.onended = () => onEnd?.(); void el.play();
    active = { stop: () => { el.pause(); onEnd?.(); } };
    return;
  }
  const room = voiceHeadroom(s.notes?.length ?? 1);
  for (const voice of s.notes ?? []) {
    let t = t0;
    for (const [midi, ms] of voice) {
      const len = ms / 1000;
      if (midi) {
        const o = ac.createOscillator(), g = ac.createGain(), peak = 0.3 * noteGain(midi) * room, d = Math.max(0.02, len - 0.012);
        o.type = "sine";
        o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.008);
        g.gain.setValueAtTime(peak, t + d - 0.01);
        g.gain.linearRampToValueAtTime(0, t + d);
        o.connect(g).connect(out);
        o.start(t); o.stop(t + d + 0.01);
        stops.push(() => { try { o.stop(); } catch { /* 이미 끝남 */ } });
      }
      t += len;
    }
    end = Math.max(end, t);
  }
  const timer = setTimeout(() => { if (!stopped) onEnd?.(); }, (end - ac.currentTime) * 1000 + 100);
  active = { stop: () => { stopped = true; clearTimeout(timer); stops.forEach((f) => f()); out.disconnect(); onEnd?.(); } };
}
