# NR29 · 双黑洞 MPI 续跑 / MPI continuation of a binary black hole pilot

[结果与指纹 / Results](results.json) · [原生数据复核 / Native audit](report.py) · [重启保护 / Restart guard](guard.py)

## 科学边界 / Scope

本次在一台机器使用 MPICH 5.0.3、Kokkos Serial、双精度 CPU Z4c，六进程从 NR28 已核对的第 542 步续跑至 876 步，即 26.016 → 42.048 M，墙钟 1005.04 秒。最细网格间距 0.15 M。17 帧包含初始检查点，只取实际输出，不插补缺帧。位置采用更新后的穿刺点坐标，间距依赖坐标规范。尚未完成全旋近、收敛检验或共同视界求解。不要拿它替换 SXS 或 H1/L1 数据。

Six MPI processes continued the [NR28 pilot](../run28/) on one host. This is a coarse execution test. Concurrency affected timing. In the long comparison row, wallSec covers the **entire** job, while the common NR28 comparison ends at cycle 605 (29.040 M). The field differences mix 22 variables and carry no direct waveform accuracy interpretation. The 16- and 32-process tests used mesh construction only, with 1240 initial blocks. The memory estimates cover selected arrays at ideal initial load. Allocation caps, communication and regridding can increase peak memory. The 3000 M archive estimate assumes a 50 M cadence and three checkpoint generations.

## 重启试验 / Restart experiments

[补丁](patch.py)沿用 NR28 在重划分前、后分别标记检查点的逻辑。原生 RST 保存细网格，MPI-IO 按全局块号保存活跃粗网格和重划分龄期。第 167→209 步的两进程连续跑与 188 步中断后同进程数恢复的结果，在两条追踪轨迹、22 个 FP32 内部场、FP64 细网格含幽灵区及附加文件上逐位一致。个例通过无法证明长期恒等。

At cycle 188 a 2→4 rank handoff without evolution preserves both checkpoint payloads. After one step (806→792 blocks), fine and coarse FP64 interiors agree, while their ghost cells differ. At cycle 190, differences reach the interiors. The probe counts numerical inequalities in FP64. FP32 dump comparisons count bit differences. The probes localize the discrepancy in time and storage, without isolating a unique cause. Changing the decomposition remains experimental. The guard defaults to the original rank count. File hashes detect edits after sealing. They cannot establish initial authenticity.

## 复现 / Reproduction

使用固定版本 [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2)、[TwoPuncturesC](https://github.com/computationalrelativity/twopuncturesc/tree/166b0d01f9c26bd4a6fef0680d0407359eae3f72)、[GW150914 初值教程](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b)和[参数转换脚本](../amr27/long_plan.py)。参考 [AthenaK NR 方法](https://arxiv.org/abs/2409.10383)。原始检查点和体数据保留在实验机，公开文件提供摘要与复算方法。

Run from the repository root. Use a pristine source tree and a separate build copy containing Kokkos, TwoPuncturesC headers and its built library. Use an MPI-enabled CPU compiler toolchain and GSL. OLD is a fresh [NR28 reproduction](../run28/reproduce.sh), NEW a non-existing output directory. Use absolute paths. Native comparisons require NumPy and the NR27 reader dependencies. The first verification command uses only standard Python.

```bash
R="$PWD/nr/run29"
python3 -B "$R/verify.py"
python3 -B "$R/patch.py" "$PRISTINE/src/driver/driver.cpp" "$COPY/src/driver/driver.cpp"
cmake -S "$COPY" -B "$BUILD" -DCMAKE_BUILD_TYPE=Release -DAthena_ENABLE_MPI=ON \
  -DKokkos_ENABLE_SERIAL=ON -DPROBLEM=z4c/two_punctures/z4c_two_puncture
cmake --build "$BUILD" -j4
mkdir -p "$OLD/extension"
python3 -B "$R/../run28/checkpoint.py" resume "$OLD/v3/athena-tp" \
  "$OLD/v3/end8/rst/gw28-355-post.json" "$OLD/extension/replay" --threads 4 --until 542
bash "$R/reproduce.sh" "$NEW" "$OLD" "$BUILD/src/athena"
python3 -B "$R/report.py" "$NEW" "$OLD" > "$NEW/rebuilt.json"
cmp "$NEW/summary.json" "$NEW/rebuilt.json"
```

[Slurm](slurm.sh) 是跨节点续跑示例，已完成本地预检，尚未在集群实跑。需共享存储、与 srun 兼容的 MPI 和相同可执行文件。先检查占用与分区配置。预检按分配块数估算数组并留出 50% 余量，磁盘保留三套检查点加 8 GB。长任务另需为体快照配置容量。

For a shared-filesystem continuation, seal the trusted pair once with its original rank count. Export GW_EXE, GW_SEAL (the resulting JSON), GW_OUT (new directory), GW_UNTIL (stop cycle), GW_TLIM (later time limit) and GW_GB (allocated GB per rank, default 8). Match the allocation to the previous decomposition. Set GW_DRY=1 for preflight only. Keep older generations until readback succeeds.

```bash
python3 -B nr/run29/guard.py seal "$GW_EXE" "$RST" "$STATE" --ranks 6
python3 -B nr/run29/guard.py verify "$GW_EXE" "$GW_SEAL"
sbatch nr/run29/slurm.sh
```
