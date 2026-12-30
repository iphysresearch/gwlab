# NR30 · 变更 MPI 分区与续算 / MPI repartition and continuation

[结果 / Evidence](results.json) · [一致性检查 / Checks](verify.py) · [原生复核 / Native audit](report.py) · [分段运行 / Segments](launch.py)

## 重网格实验 / Regridding

使用 [NR29](../run29/) 的第 188 步双进程检查点。旧版在第 189 步首次观察到细网格幽灵区 6,272,266 个数值差异，第 190 步内部已有 3,509,362 个差异。第 209 步内部 22 个 FP32 输出场有 3,073,797 项位模式不同，最大绝对差 0.00471678。详见[旧版原始统计](../run29/results.json)。

[补丁](patch.py)保留原有细、粗网格及重划分龄期。对于保留的网格块，跨进程时按全局目标块顺序在独立通信域内转移两组完整数组，先逐行比对原生精细内部值，再补齐幽灵区。同进程内重排时两组数组一起移动。变层块没有原样保留的前身，先用限制后的近邻值初始化外层存储，再调用原生边界条件。6³ 块限制后宽度为 3，小于幽灵区宽度 4，执行两轮边界更新。8³ 使用一轮。仅用于这里的双精度、CPU、Kokkos Serial、真空 Z4c 配置。

The patch carries both fine and restricted arrays across rank boundaries for surviving blocks, checks the native fine interiors, and consistently initializes padding on level changes. This is an experimental numerical choice. Against NR29 at fixed rank count 2, the new method changes 2,671,048 FP32 values at cycle 209, with maximum absolute difference 0.00444133 across unlike variables. The maximum coordinate displacement of the trackers is 9.66 × 10⁻⁸ M. These diagnostics measure sensitivity to the method. Physical accuracy requires independent resolution, boundary and constraint studies.

| Test | Cycles | Block side | 操作 / Operation |
|---|---:|---:|---|
| probe | 188→189 | 6 | 806→792 blocks |
| trace | 188→190 | 6 | TCP on the 4-rank branch |
| replay | 188→209 | 6 | 7 and 9 surviving blocks changed owner at 189 and 207 |
| restart | 190→200→209 | 6 | 2→4 then 4→4, compared with the uninterrupted 2-rank run |
| wide | 5→8 | 8 | 32³ root mesh, 652 blocks, no regrid |
| stress | 5→9 | 8 | First tracker's refinement radius 1→2.1 M, 652→1,492 blocks at 6, no surviving blocks moved across ranks |

上述六项末态的精细与粗化 FP64 数组含幽灵区、龄期及 22 个 FP32 内部场均逐位一致，两个穿刺点逐步记录也一致。只核对表列终点的体数据。更大块压力试验主动改变加密半径，独立于原轨道续算。方法改变造成的旧版与新版差异仍在，不能用重分区零差异推断物理收敛。

The six tests compare 2 and 4 ranks, including bitwise checks of both FP64 field payloads, AMR ages and FP32 interiors at the listed endpoints. Both tracker files agree at every overlapping step. The 4-rank MPICH 5.0.3 TCP test uses MPIR_CVAR_NOLOCAL=1 and FI_PROVIDER=tcp. A separate 2 MiB per rank ring exchange passed, the MPI shared group shrank from four to one, and the solver log recorded 12 FI_CONNECTED events. The processor-name count remained one. No inter-host bandwidth or cluster execution claim follows.

## 续算 / Continuation

单机 6 秩从第 876 步的 NR29 检查点继续 166 步，42.048→50.016 M，最细步长 0.15 M，墙钟 511.39 秒。第 966、990、997、1027 步重网格。末态 932 块。共 8 个不同时间的体输出，含起点。未补插第 876 与 917 步之间的帧，同一步重复输出在比对一致后合并。轨迹采用更新后的穿刺点坐标。坐标间距依赖规范。长段本身只跑了 6 秩，未对该段进行另一分区对照。

Six ranks continued the existing coarse trajectory for 166 cycles. Its eight distinct snapshots include the inherited initial frame. Tracker separation is coordinate dependent. Full inspiral, common horizons, multi-host scaling and convergence remain untested here. The N=128 and N=192 estimates in the JSON come from NR29 partition calculations. The run does not replace SXS results or detector observations.

## 复现 / Reproduction

Follow the [NR29 build and seed procedure](../run29/README.md) with the pinned [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2), [TwoPuncturesC](https://github.com/computationalrelativity/twopuncturesc/tree/166b0d01f9c26bd4a6fef0680d0407359eae3f72), [GW150914 tutorial](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b) and [AthenaK NR methods](https://arxiv.org/abs/2409.10383). In a new copy with the NR29 driver patch, apply the NR30 mesh patch before building. Use the same compiler, precision and MPI environment on all ranks. The measured build used -mcpu=native and -ffp-contract=fast. Use a common CPU target when building for a heterogeneous system.

```bash
R="$PWD/nr/run30"
python3 -B "$R/verify.py"
python3 -B "$R/patch.py" "$PRISTINE/src/mesh/mesh_refinement.cpp" "$COPY/src/mesh/mesh_refinement.cpp"
cmake -S "$COPY" -B "$BUILD" -DCMAKE_BUILD_TYPE=Release -DAthena_ENABLE_MPI=ON \
    -DKokkos_ENABLE_SERIAL=ON -DPROBLEM=z4c/two_punctures/z4c_two_puncture
cmake --build "$BUILD" -j4
bash "$R/reproduce.sh" "$NEW" "$NR29" "$NR28" "$BUILD/src/athena"
python3 -B "$R/report.py" "$NEW" "$NR29" > "$NEW/recomputed.json"
cmp "$NEW/summary.json" "$NEW/recomputed.json"
```

公开检查只依赖 Python 标准库。复算需要 NumPy、旧版原生检查点、macOS 的 /usr/bin/time -l、MPICH 与 libfabric TCP。原始实验机可运行下列命令复核公布的哈希和耗时。不同机器重跑应比对各自的 summary.json，时钟及程序哈希会改变。

```bash
python3 -B nr/run30/verify.py --native "$NR30_ARCHIVE" "$NR29_ARCHIVE"
```

## 集群准备 / Cluster preparation

[Slurm 示例](slurm.sh)已完成本地预检。分段器已实际完成单机 190→200→209。需在共享文件系统放置同一程序、Python、仓库及检查点，MPI 须支持 srun。每段先检查分配、磁盘、块数和每秩内存预算，实跑时验证处理器名称数量、环形消息及每台主机读取的输入。每段完成后复核文件再原子更新 verified.json。中断后用最后验证成功的输出清单从新目录继续。变更分区须显式指定 GW_CHANGE=1。

Build the [transport probe](transport.c) with the solver's MPI. Seal a trusted, post-AMR checkpoint using the original rank count. Export GW_ROOT, GW_EXE, GW_PROBE, GW_SEAL, GW_OUT, GW_UNTIL and GW_TLIM. The time limit must allow the final requested cycle. GW_CAP is a per-rank block ceiling and GW_GB the allocated decimal GB per rank. Preflight adds space for simultaneous incoming and outgoing migration buffers and 50% headroom to the estimated array floor. Disk checks reserve three pairs plus 8 GB. Size the full archive separately because all segments are retained.

```bash
mpicc "$GW_ROOT/nr/run30/transport.c" -o "$GW_PROBE"
python3 -B "$GW_ROOT/nr/run29/guard.py" seal "$GW_EXE" "$RST" "$STATE" --ranks 6
export GW_CHANGE=1
GW_DRY=1 bash "$GW_ROOT/nr/run30/slurm.sh"
sbatch "$GW_ROOT/nr/run30/slurm.sh"
```
