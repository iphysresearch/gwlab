#!/usr/bin/env bash
# Native macOS release experiment. Supply new output, NR29 data, NR28 data and patched executable.
set -euo pipefail
R=$(cd "$(dirname "$0")" && pwd)
mkdir "$1"
V=$(cd "$1" && pwd)
B=$(cd "$2" && pwd)
A=$(cd "$3" && pwd)
cp "$4" "$V/athena"
cd "$V"
mpicc "$R/transport.c" -o transport
mpiexec -n 4 ./transport >normal.json
MPIR_CVAR_NOLOCAL=1 FI_PROVIDER=tcp FI_LOG_LEVEL=info mpiexec -n 4 ./transport >transport.json 2>transport.log

run_case() {
    local dir="$1" np="$2" until="$3" folder="${4:-$B/split}" end="${5:-188}"
    local seed
    seed=$(ls "$folder"/rst/*.rst | tail -1)
    shift 3
    if (( $# >= 2 )); then shift 2; fi
    mkdir "$dir"
    (cd "$dir"
     export GWLAB_AMR_STATE="$folder/rst/gw29-$end-post.state"
     /usr/bin/time -l mpiexec -n "$np" "$V/athena" -r "$seed" time/tlim=100 "$@" time/nlim="$until" \
         mesh_refinement/max_nmb_per_rank="$((1600/np))" >run.log 2>&1)
}
run_case probe2 2 189
run_case probe4 4 189
run_case trace2 2 190
MPIR_CVAR_NOLOCAL=1 FI_PROVIDER=tcp FI_LOG_LEVEL=info run_case trace4 4 190
run_case fixed2 2 209
run_case fixed4 4 209
seed=$(ls trace2/rst/*.rst|tail -1)
python3 -B "$R/../run29/guard.py" seal ./athena "$seed" trace2/rst/gw29-190-post.state --ranks 2
python3 -B "$R/launch.py" ./athena ./transport ./trace2/rst/gw29-190-post.json restart \
    --nodes 1 --ranks 4 --chunk 10 --until 209 --tlim 100 --cap 400 --gb 3 --experiment >restart.json
mkdir wide
(cd wide
 sed -E 's/^(nx[123]) = 24$/\1 = 32/g;s/^(nx[123]) = 6$/\1 = 8/g;s/max_nmb_per_rank = 1600/max_nmb_per_rank = 800/' "$A/v3/ref/input" >input
 /usr/bin/time -l mpiexec -n 2 "$V/athena" -i input time/nlim=5 time/tlim=100 >run.log 2>&1)
run_case wide2 2 8 "$V/wide" 5
run_case wide4 4 8 "$V/wide" 5
run_case stress2 2 9 "$V/wide" 5 z4c/co_0_radius=2.1
run_case stress4 4 9 "$V/wide" 5 z4c/co_0_radius=2.1
run_case pilot 6 1042 "$B/long" 876
python3 -B "$R/report.py" "$V" "$B" >summary.json
python3 -B "$R/verify.py" --file summary.json
