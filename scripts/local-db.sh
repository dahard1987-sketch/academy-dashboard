#!/usr/bin/env bash
# 로컬 DB: Postgres(54322) + PostgREST(54323) + 게이트웨이(54321)
# 사용: scripts/local-db.sh init|start|stop|reset|env
set -euo pipefail
cd "$(dirname "$0")/.."
L=.local; D=$L/pg; R=$L/run; H=scripts/local-db
case "$(uname)" in
  MINGW*|MSYS*) # Windows는 Git Bash에서. initdb가 한글 경로를 못 읽어 켜져 있는 동안만 P: 로 연결한다
    WIN=1; LOC=C; export PGCLIENTENCODING=UTF8 LC_MESSAGES=C
    case "${1:-}" in init|start) [ -d /p/pgsql ] || MSYS_NO_PATHCONV=1 subst P: "$(cygpath -w "$PWD/$L")" ;; esac
    [ -d /p/ ] && ! [ /p/ -ef "$L" ] && { echo "P: 를 다른 폴더가 쓰고 있음"; exit 1; }
    D=P:/pg; PG_BIN=/p/pgsql/bin ;;
  *) WIN=; LOC=C.UTF-8 ;;
esac
PG_BIN=${PG_BIN:-$( [ -d /usr/lib/postgresql/16/bin ] && echo /usr/lib/postgresql/16/bin || dirname "$(command -v pg_ctl)")}
POSTGREST=${POSTGREST:-$( command -v postgrest || echo $L/bin/postgrest )}
AS=(); [ "$(id -u)" = 0 ] && AS=(runuser -u postgres --)
PSQL=(psql -h 127.0.0.1 -p 54322 -U postgres -v ON_ERROR_STOP=1 -q)
export PATH="$PG_BIN:$PATH"  # 게이트웨이도 psql을 쓴다
mkdir -p "$R"

pg_start() {
  "${AS[@]}" "$PG_BIN/pg_ctl" -D "$D" -l "$D/pg.log" -w start \
    -o "-p 54322 -c listen_addresses=127.0.0.1 -c unix_socket_directories=" >/dev/null
}
bg() { local n=$1; shift; nohup "$@" >"$R/$n.log" 2>&1 & echo $! >"$R/$n.pid"; }
get_postgrest() {
  [ -x "$POSTGREST" ] && return; mkdir -p $L/bin
  [ -n "$WIN" ] && { echo "postgrest.exe를 $L/bin에 두세요"; exit 1; }
  local os=linux-static-x86-64; [ "$(uname)" = Darwin ] && os=macos-$( [ "$(uname -m)" = arm64 ] && echo aarch64 || echo x86-64 )
  curl -sL "https://github.com/PostgREST/postgrest/releases/download/v12.2.12/postgrest-v12.2.12-$os.tar.xz" | tar xJ -C $L/bin
}

case "${1:-}" in
  init)
    [ -f "$D/PG_VERSION" ] && { echo "이미 있음: $D (reset 사용)"; exit 1; }
    mkdir -p "$D"; [ ${#AS[@]} -gt 0 ] && chown postgres "$D"
    "${AS[@]}" "$PG_BIN/initdb" -D "$D" -U postgres --auth=trust -E UTF8 --locale=$LOC >/dev/null
    pg_start
    "${PSQL[@]}" -c "create database mpick"
    for f in $H/bootstrap.sql supabase/schema.sql $H/grants.sql; do "${PSQL[@]}" -d mpick -f "$f"; done
    if [ -d $L/snapshot ]; then node $H/seed.mjs && "${PSQL[@]}" -d mpick -f $L/seed.sql; else "${PSQL[@]}" -d mpick -f $H/fixture.sql; echo "스냅샷 없음: 가짜 데이터(fixture.sql)"; fi
    for f in supabase/migrations/*.sql; do [ -f "$f" ] && "${PSQL[@]}" -d mpick -1 -f "$f" >/dev/null; done  # 데이터 적재 후
    echo "init 완료" ;;
  start)
    "${AS[@]}" "$PG_BIN/pg_ctl" -D "$D" status >/dev/null 2>&1 || pg_start
    get_postgrest; bg postgrest "$POSTGREST" "$H/postgrest.conf"
    bg gateway node $H/gateway.mjs
    sleep 1; echo "로컬 DB 실행: http://127.0.0.1:54321" ;;
  stop)
    for p in $R/*.pid; do [ -f "$p" ] && kill "$(cat "$p")" 2>/dev/null; rm -f "$p"; done
    "${AS[@]}" "$PG_BIN/pg_ctl" -D "$D" -m fast stop >/dev/null 2>&1 || true; [ -n "$WIN" ] && MSYS_NO_PATHCONV=1 subst P: /d >/dev/null 2>&1 || true; echo "중지" ;;
  reset) "$0" stop; rm -rf "$L/pg"; "$0" init ;;
  env)
    echo "NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321"
    echo "NEXT_PUBLIC_LISTENING_URL=http://127.0.0.1:54321/listening"
    echo "NEXT_PUBLIC_SUPABASE_KEY=$(node $H/gateway.mjs --anon-key)" ;;
  *) echo "사용: $0 init|start|stop|reset|env"; exit 1 ;;
esac
