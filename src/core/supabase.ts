import { createClient } from "@supabase/supabase-js";

// 공개용 키(publishable). 데이터 보호는 DB의 행 단위 보안(RLS)이 맡는다.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wmotpbxzvmgpbpwzeetj.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_Xzbac33RNksQLtZeV2c72A_fCuzIGKg";

/** 굽은 따옴표는 쓰지 않는다. 휴대폰이나 아이패드가 자동으로 바꿔 넣은 것도 저장할 때 곧은 것으로(본문은 JSON 글자) */
const straight = (url: string, body: RequestInit["body"]) =>
  typeof body === "string" && url.includes("/rest/v1/") ? body.replace(/[\u2018\u2019\u201b]/g, "'").replace(/[\u201c\u201d\u201f]/g, '\\"') : body;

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
    const r = await fetch(input, { ...init, body: straight(input instanceof Request ? input.url : String(input), init?.body), signal: limit.signal });
    if (!r.body || [204, 205, 304].includes(r.status)) return r; // 본문이 없는 응답은 다시 만들 수 없다
    // 본문이 오다 멈추는 것도 잡으려고 여기서 끝까지 받는다
    return new Response(await r.arrayBuffer(), { status: r.status, statusText: r.statusText, headers: r.headers });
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
