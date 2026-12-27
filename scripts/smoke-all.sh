#!/usr/bin/env bash
# smoke.mjs를 역할과 조각으로 나눠 동시에. 사용: scripts/smoke-all.sh .local/smoke/s1 [--compare .local/smoke/base]
out=${1:?out 폴더}; shift
mkdir -p "$out"
parts=("director 1/4" "director 2/4" "director 3/4" "director 4/4" "teacher 1/1" "student 1/1" "parent 1/1")
pids=()
for i in "${!parts[@]}"; do
  read -r role shard <<<"${parts[$i]}"
  node scripts/smoke.mjs --out "$out" --role "$role" --shard "$shard" "$@" >"$out/log-$i.txt" 2>&1 & pids+=($!)
done
fail=0
for p in "${pids[@]}"; do wait "$p" || fail=1; done
grep -hE '^✗|^    console|Error' "$out"/log-*.txt
grep -h '통과' "$out"/log-*.txt | awk -F'[/ ]' '{a+=$1; b+=$2} END {print a "/" b " 통과"}'
exit $fail
