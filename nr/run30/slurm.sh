#!/bin/bash
#SBATCH --nodes=2
#SBATCH --ntasks=8
#SBATCH --cpus-per-task=1
#SBATCH --ntasks-per-node=4
#SBATCH --mem=32G
#SBATCH --time=04:00:00
# Shared executable, probe, repository and storage are required.
set -euo pipefail
options=()
if [[ "${GW_CHANGE:-0}" == 1 ]]; then options+=(--experiment); fi
if [[ "${GW_DRY:-0}" == 1 ]]; then options+=(--dry-run); fi
python3 -B "${GW_ROOT:?}/nr/run30/launch.py" "${GW_EXE:?}" "${GW_PROBE:?}" "${GW_SEAL:?}" "${GW_OUT:?}" \
  --slurm --nodes "${SLURM_JOB_NUM_NODES:-2}" --ranks "${SLURM_NTASKS:-8}" --chunk "${GW_CHUNK:-50}" \
  --cap "${GW_CAP:-256}" --gb "${GW_GB:-8}" --until "${GW_UNTIL:?}" --tlim "${GW_TLIM:?}" "${options[@]}"
