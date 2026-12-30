#!/bin/bash
# Runs three independent small CPU controls in a new directory.
# Arguments: fresh directory, patched NR30 executable, CCE dir, SXS dir.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
mkdir "$1"
native=$(cd "$1" && pwd)
exe=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
for n in 40 48 56; do
  mkdir "$native/N$n"
  (cd "$native/N$n"
   python3 -B "$here/input.py" "$n" 12 >input
   /usr/bin/time -l mpiexec -n 8 "$exe" -i input >run.log 2>&1)
done
python3 -B "$here/generate.py" "$native" "$3" "$4" "$exe" "$native/results.json"
python3 -B "$here/verify.py" --record "$native/results.json"
