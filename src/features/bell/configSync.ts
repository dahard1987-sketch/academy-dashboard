// 종 설정 저장 순서. 화면 밖에 하나만 두어 탭이나 화면을 옮겨도 이어지고, 다시 그려져도 옛 값으로 돌아가지 않는다.
// 고치면 0.6초 묶어 저장, 끊기면 보관했다가 10초마다 재시도, 다른 곳에서 먼저 바뀌었으면 합쳐서 다시 저장한다.
import type { BellConfig } from "./types.ts";
import type { SaveResult } from "./api.ts";
import { validateConfig } from "./schedule.ts";
import { mergeConfig, same } from "./merge.ts";

export type Saved = { revision: number; config: BellConfig };
type Sent = { saveId: string; config: BellConfig };
/** 브라우저 보관본(계정과 탭마다 하나). from은 고치기 시작한 설정, 다시 열었을 때 합치는 기준 */
type Kept = { from: BellConfig; config: BellConfig };
export type SaveState = "saved" | "saving" | "offline";
export type Snapshot = { draft?: BellConfig; state: SaveState; notice: string };
type Deps = {
  save: (config: BellConfig, base: number, saveId: string) => Promise<SaveResult>;
  load: () => Promise<Saved>;
  past: (revision: number) => Promise<BellConfig | undefined>; // 저장 이력의 한 리비전
  store: { list: (prefix: string) => [key: string, value: string][]; set: (key: string, value: string) => void; remove: (key: string) => void };
  wait?: { edit: number; retry: number; clash: number };
};

const newId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, "");

export class ConfigSync {
  private snap: Snapshot = { state: "saved", notice: "" };
  private base?: Saved;           // 서버에 있다고 확인한 마지막 설정
  private sent?: Sent;            // 보냈지만 결과를 확인하지 못한 저장. 같은 내용, 같은 ID로만 다시 보낸다
  private late?: Saved;           // 저장할 것이 있을 때 도착한 조회 결과
  private running?: object;
  private timer?: ReturnType<typeof setTimeout>;
  private tab = newId();
  private user = "";
  private listeners = new Set<() => void>();
  private deps: Deps;
  private wait: NonNullable<Deps["wait"]>;

  constructor(deps: Deps) { this.deps = deps; this.wait = deps.wait ?? { edit: 600, retry: 10_000, clash: 300 }; }

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.snap;
  private set(p: Partial<Snapshot>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((f) => f()); }

  private get dirty() { return !!this.sent || (!!this.base && !same(this.snap.draft, this.base.config)); }

  private keep() {
    if (!this.base || !this.snap.draft) return;
    const k: Kept = { from: this.base.config, config: this.snap.draft };
    try { this.deps.store.set(`${this.user}:${this.tab}`, JSON.stringify(k)); } catch { /* 보관하지 못해도 저장은 계속한다 */ }
  }

  /** 이 계정이 지난번에 못 보낸 수정을 서버 설정 위에 얹는다. 그 사이 바뀐 값은 서버 쪽을 둔다 */
  private restore(server: BellConfig) {
    let config = server;
    const dropped: string[] = [];
    for (const [key, value] of this.deps.store.list(`${this.user}:`)) {
      try { const k = JSON.parse(value) as Kept, m = mergeConfig(k.from, k.config, config, "theirs"); config = m.config; dropped.push(...m.dropped); } catch { /* 읽을 수 없는 보관본 */ }
      this.deps.store.remove(key);
    }
    return { config, dropped };
  }
  private lost = (names: string[]) => (names.length ? { notice: `다른 곳에서 바뀐 내용과 맞지 않아 저장하지 못함: ${names.join(", ")}` } : {});

  /** 조회 결과. 저장할 것이 없고 더 새것일 때만 화면에 넣는다 */
  receive(server: Saved, user: string) {
    if (this.user !== user) { this.reset(); this.user = user; }
    if (!this.base) {
      const r = this.restore(server.config);
      this.base = server; this.set({ draft: r.config, ...this.lost(r.dropped) });
      if (this.dirty) { this.keep(); void this.flush(); }
      return;
    }
    if (server.revision <= this.base.revision) return;
    if (this.dirty || this.running) { this.late = server; return; }
    this.base = server; this.set({ draft: server.config });
  }

  /** 고칠 내용을 함수로 받는다. 검사에 걸리면 반영하지 않고 이유를 보여 준다 */
  update = (f: (d: BellConfig) => BellConfig | void) => {
    if (!this.snap.draft) return;
    const copy = structuredClone(this.snap.draft), next = f(copy) ?? copy;
    try { validateConfig(next); } catch (e) { this.set({ notice: (e as Error).message }); return; }
    this.set({ draft: next, state: "saving", notice: "" });
    this.keep(); this.later(this.wait.edit);
  };
  dismiss = () => this.set({ notice: "" });

  /** 로그아웃. 못 보낸 것은 그 계정의 보관본에 남고, 진행 중이던 요청의 결과는 버린다 */
  reset() {
    clearTimeout(this.timer);
    this.base = this.sent = this.late = this.running = undefined;
    this.snap = { state: "saved", notice: "" }; this.listeners.forEach((f) => f());
  }

  private later(ms: number) { clearTimeout(this.timer); this.timer = setTimeout(() => void this.flush(), ms); }

  /** 저장할 것이 없어졌을 때 */
  private settle() {
    this.deps.store.remove(`${this.user}:${this.tab}`);
    const late = this.late; this.late = undefined;
    if (late && late.revision > this.base!.revision) { this.base = late; this.set({ draft: late.config }); }
    this.set({ state: "saved" });
  }

  private async flush() {
    if (this.running || !this.base) return; // 한 번에 하나만 보낸다(리비전 순서 유지)
    const run = (this.running = {});
    clearTimeout(this.timer);
    let clashes = 0;
    while (this.dirty) {
      this.set({ state: "saving" });
      const base: Saved = this.base;
      const sent: Sent = (this.sent ??= { saveId: newId(), config: this.snap.draft! });
      this.keep();
      const r: SaveResult = await this.deps.save(sent.config, base.revision, sent.saveId).catch((e: unknown) => ({ error: String(e) }));
      if (this.running !== run) return;
      if ("revision" in r) { this.base = { revision: r.revision, config: sent.config }; this.sent = undefined; this.keep(); continue; }
      if ("conflict" in r) {
        if (clashes) await new Promise((z) => setTimeout(z, this.wait.clash * clashes));
        // 응답만 잃었을 뿐 실은 저장됐고 그 뒤 남이 또 고쳤을 수 있다. 그때는 내 저장을 기준으로 합쳐야 남의 수정을 되돌리지 않는다
        const got = ++clashes > 5 ? undefined : await Promise.all([this.deps.load(), this.deps.past(base.revision + 1)]).catch(() => undefined);
        if (this.running !== run) return;
        if (got) {
          const [now, mine] = got, from = mine && same(mine, sent.config) ? sent.config : base.config;
          const m = mergeConfig(from, this.snap.draft!, now.config, "mine");
          this.base = now; this.sent = undefined;
          this.set({ draft: m.config, ...this.lost(m.dropped) });
          this.keep(); continue;
        }
      }
      this.running = undefined; this.set({ state: "offline" }); this.later(this.wait.retry);
      return;
    }
    this.running = undefined; this.settle();
  }
}
