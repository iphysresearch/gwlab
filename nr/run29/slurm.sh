#!/bin/bash
#SBATCH --nodes=2
#SBATCH --ntasks-per-node=3
#SBATCH --cpus-per-task=1
#SBATCH --mem-per-cpu=8G
#SBATCH --time=01:00:00
set -euo pipefail
# Submit from the repository root. All paths must be on a shared filesystem.
cd "${SLURM_SUBMIT_DIR:?}"
: "${SLURM_NTASKS:?}" "${GW_EXE:?}" "${GW_SEAL:?}" "${GW_OUT:?}" "${GW_UNTIL:?}" "${GW_TLIM:?}"
# The default refuses to change rank count. Set the memory request with sbatch.
args=("$GW_EXE" "$GW_SEAL" "$GW_OUT" --ranks "$SLURM_NTASKS" --slurm
      --gb "${GW_GB:-8}" --until "$GW_UNTIL" --tlim "$GW_TLIM")
python3 -B nr/run29/guard.py resume "${args[@]}" --dry-run
if [[ "${GW_DRY:-0}" != 1 ]]; then
    python3 -B nr/run29/guard.py resume "${args[@]}"
fi
