#!/bin/bash
# Local single-rank validation using four prebuilt binaries. Pass absolute paths.
set -eu
if [ "$#" -ne 7 ]; then
  echo "Usage: bash reproduce.sh WORK UNPATCHED GHOST COARSE PATCHED NR27_STEP334 TUTORIAL_INPUT" >&2
  exit 2
fi
for item in "$@"; do
  case "$item" in /*) ;; *) echo "Use absolute paths" >&2; exit 2;; esac
done
r=$(cd "$(dirname "$0")" && pwd)
python=${PYTHON:-python3}
mkdir "$1"
cd "$1"
export OMP_PROC_BIND=false
mkdir -p primary v3/ref
cp "$2" primary/athena-tp
cp "$5" v3/athena-tp
"$python" "$r/../amr27/orbit.py" 30 >primary/input
cp primary/input v3/ref/
case $(uname -s) in
  Darwin) timer=(/usr/bin/time -l) ;;
  Linux) timer=(/usr/bin/time -f $'%e real\n%M maximum resident set size KiB') ;;
  *) echo 'Requires macOS or GNU time on Linux' >&2; exit 2 ;;
esac
(cd primary && OMP_NUM_THREADS=8 "${timer[@]}" ./athena-tp -i input >run.log 2>&1)
(cd v3/ref && OMP_NUM_THREADS=6 "${timer[@]}" ../athena-tp -i input time/nlim=355 >run.log 2>&1)
e="$1/v3/athena-tp"
for cycle in 167 334;do
  "$python" "$r/checkpoint.py" seal "$e" "v3/ref/rst/binary.0000$((cycle/167)).rst" "v3/ref/rst/gw28-$cycle-pre.state"
done
"$python" "$r/checkpoint.py" resume "$e" v3/ref/rst/gw28-167-pre.json v3/across --until 188
"$python" "$r/checkpoint.py" resume "$e" v3/across/rst/gw28-188-post.json v3/next --until 209
for t in 6 8;do
  "$python" "$r/checkpoint.py" resume "$e" v3/ref/rst/gw28-334-pre.json "v3/end$t" --until 355 --threads "$t"
done
for version in v1 v2;do
  mkdir -p "$version/short" "$version/part" "$version/cont"
  if [ "$version" = v1 ];then exe=$3;else exe=$4;fi
  cp "$exe" "$version/athena-tp"
  export OMP_NUM_THREADS=4
  (cd "$version/short" && ../athena-tp -r "$6" time/nlim=338 >run.log 2>&1)
  (cd "$version/part" && GW_SAVE=tmp.bin ../athena-tp -r "$6" time/nlim=336 >run.log 2>&1)
  (cd "$version/cont" && GW_LOAD=../part/tmp.bin ../athena-tp -r ../part/rst/binary.00003.rst time/nlim=338 >run.log 2>&1)
done
"$python" "$r/../amr27/long_plan.py" "$7" "$e" long >long-mesh.json
"$python" "$r/report.py" "$1" sparse >summary.json
