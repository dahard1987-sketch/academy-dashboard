// 가상 종 기기: bell-sync에 펌웨어 4.0과 같은 요청을 보내고 받은 명령에 응답한다.
// 사용: node scripts/bell/sim-device.mjs <함수 URL> <기기 ID> <토큰> [횟수=1] [간격ms=1000]
const [url, id, token, n = "1", gap = "1000"] = process.argv.slice(2);
const st = { id, boot: process.env.BOOT ?? Math.random().toString(16).slice(2, 10), fw: "4.0.0-sim", muted: false, playing: false, enabled: false, volume: 0, crc: "", rssi: -40 };
let lastSeq = 0, ack;
for (let i = 0; i < Number(n); i++) {
  const t0 = Date.now();
  const r = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ ...st, ack }) });
  if (!r.ok) { console.log(JSON.stringify({ status: r.status, body: await r.text() })); process.exitCode = 1; break; }
  const b = await r.json();
  if (b.plan) st.crc = b.crc;                     // 실제 기기: CRC 확인 후 통째로 교체
  if ("enabled" in b) Object.assign(st, { enabled: b.enabled, volume: b.volume });
  ack = undefined;
  if (b.command && b.command.seq > lastSeq) { lastSeq = b.command.seq; ack = { seq: lastSeq, state: "done" }; }  // 같은 seq는 한 번만 실행
  else if (b.command) ack = { seq: b.command.seq, state: "done" };
  console.log(JSON.stringify({ i, rtt: Date.now() - t0, enabled: b.enabled, volume: b.volume, crc: b.crc, plan: b.plan?.slice(0, 40), command: b.command, played: ack?.seq === lastSeq && b.command ? lastSeq : undefined }));
  if (i + 1 < Number(n)) await new Promise((z) => setTimeout(z, Number(gap)));
}
