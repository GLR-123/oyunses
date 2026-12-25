#!/usr/bin/env bash
# OyunSes otomatik testleri. Linux'ta xvfb ile, Windows/macOS'ta doğrudan çalışır.
# İlk kez: npm ci && npm i --no-save playwright-core peer ws
cd "$(dirname "$0")/.."
run() { if command -v xvfb-run >/dev/null; then xvfb-run -a -s "-screen 0 1400x900x24" node "$@"; else node "$@"; fi; }
fail=0
for t in test17 test11 test12 test14 test18 test19 test20 test21 test22 test23; do
  rm -rf /tmp/ud*-a /tmp/ud*-b /tmp/ud*-c 2>/dev/null
  echo "=== $t"
  out=$(run "test/$t.js" 2>&1)
  echo "$out" | grep -E "^[0-9]+\)|PASS|FAIL|PAGEERROR|no errors" | head -60
  if echo "$out" | grep -qE "FAIL|PAGEERROR"; then fail=1; echo ">>> $t BAŞARISIZ"; fi
done
[ $fail = 0 ] && echo "TÜM TESTLER GEÇTİ" || { echo "BAZI TESTLER BAŞARISIZ"; exit 1; }
