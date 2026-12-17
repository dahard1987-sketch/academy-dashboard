import { createClient } from "@supabase/supabase-js";

// 공개용 키(publishable). 데이터 보호는 DB의 행 단위 보안(RLS)이 맡는다.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wmotpbxzvmgpbpwzeetj.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_Xzbac33RNksQLtZeV2c72A_fCuzIGKg";

/**
 * 답이 오지 않는 요청을 30초 뒤 실패로 끝낸다. 그러지 않으면 저장 중인 화면이 계속 잠긴다.
 * 시간 초과 오류에는 code가 있어 서버가 거절한 것처럼 보이므로, code 없는 오류(저장됐는지 모름)로 바꿔 던진다.
 */
const limited: typeof fetch = async (input, init) => {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), 30_000);
  const stop = () => limit.abort();
  init?.signal?.addEventListener("abort", stop);
  try {
    return await fetch(input, { ...init, signal: limit.signal });
  } catch (e) {
    throw limit.signal.aborted && !init?.signal?.aborted ? new TypeError("응답 없음") : e;
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener("abort", stop);
  }
};

export const supabase = createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "mpick-auth" },
  global: { fetch: limited },
});

/** 아이디 → 로그인용 내부 이메일 */
export const loginEmail = (id: string) => `${id.trim().toLowerCase()}@mpick.local`;
