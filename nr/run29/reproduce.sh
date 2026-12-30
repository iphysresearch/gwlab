#!/bin/bash
# Explicitly includes experiments changing MPI rank count.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=1
py=${PYTHON:-python3}
r=$(cd "$(dirname "$0")" && pwd)
v=${1:?new absolute output directory}
old=${2:?absolute NR28 run directory with extension/replay}
exe=${3:?absolute patched MPI executable}
[[ $v = /* && $old = /* && $exe = /* ]]
mkdir "$v"
cd "$v"
cp "$exe" athena
case $(uname -s) in
 Darwin) timer=(/usr/bin/time -l);;
 Linux) timer=(/usr/bin/time -f '%e real elapsed');;
 *) exit 2;;
esac
"$py" "$r/guard.py" convert athena "$old/v3/ref/rst/binary.00001.rst" "$old/v3/ref/rst/gw28-167-pre.state" seed167
"$py" "$r/guard.py" convert athena "$old/extension/replay/rst/binary.00004.rst" "$old/extension/replay/rst/gw28-542-post.state" seed542
for i in 128 192;do
    ranks=16
    [[ $i = 128 ]] || ranks=32
    mkdir "mesh$i"
    (cd "mesh$i"; mpiexec -n "$ranks" "$v/athena" -m -i "$old/long/N$i/input" mesh_refinement/max_nmb_per_rank=100 >partition.log 2>&1)
done
run_case(){
    local name=$1 n=$2 end=$3 restart=$4 state=$5
    local override=()
    if [[ $name != long ]];then override=("mesh_refinement/max_nmb_per_rank=$((1600/n))");fi
    mkdir "$name"
    (cd "$name"; export GWLAB_AMR_STATE="$v/$state"
     "${timer[@]}" mpiexec -n "$n" "$v/athena" -r "$v/$restart" time/tlim=70 time/nlim="$end" "${override[@]}" >run.log 2>&1)
    grep -q "GW29 save $end " "$name/run.log"
}
run_case serial 1 188 seed167/input.rst seed167/input.state
run_case split 2 188 seed167/input.rst seed167/input.state
run_case ref 2 209 seed167/input.rst seed167/input.state
resume_case(){
    run_case "$@" split/rst/binary.00002.rst split/rst/gw29-188-post.state
}
resume_case handoff 4 188
for n in 2 4;do
    resume_case "probe$n" "$n" 189
    resume_case "trace$n" "$n" 190
done
resume_case same 2 209
resume_case change 4 209
run_case long 6 876 seed542/input.rst seed542/input.state
"$py" "$r/report.py" "$v" "$old" >summary.json
