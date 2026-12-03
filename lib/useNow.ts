"use client";
import { useEffect, useState } from "react";

/** 현재 시각(분). 1분마다 갱신 */
export function useNowMin() {
  const get = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const [m, setM] = useState(get);
  useEffect(() => { const t = setInterval(() => setM(get()), 60_000); return () => clearInterval(t); }, []);
  return m;
}
