#!/bin/sh
# 전체 시험을 한꺼번에. 남이 만든 사이트 시험은 상자(captain-lab)가 떠 있을 때만
cd "$(dirname "$0")"; O=$(mktemp -d)
timeout 55 node attack.mjs > $O/1 2>&1 & timeout 55 node test.mjs > $O/2 2>&1 & timeout 55 node learn.test.mjs > $O/3 2>&1 &
for w in woo juice vampi; do [ "$1" = all ] && timeout 58 node lab/real.mjs $w > $O/$w 2>&1 & done; wait
for f in $O/*; do echo "== $(basename $f)"; grep -vE '^   |^==|내 정보|질문' $f; done
