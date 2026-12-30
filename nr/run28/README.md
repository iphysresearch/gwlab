# NR28 · 断点重启与计算规模 / Restart fidelity and capacity

[机器可读结果 / Results](results.json) · [NR27 对照 / Control](../amr27/restart.json) · [输入 / Pilot input](../amr27/orbit.py) · [复算 / Reproduction](reproduce.sh)

## 实际计算范围 / What ran

宽距双穿刺点先导沿用 [Radice 等公开教程](https://doi.org/10.1088/1361-6382/adfffa)的[物理参数](https://github.com/dradice/athenak-tutorial-gw150914/blob/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/assets/gw150914.athinput)，采用 [TwoPunctures 初值](https://arxiv.org/abs/gr-qc/0404056)和 [AthenaK Z4c](https://arxiv.org/abs/2409.10383)。原版求解器从头跑到 30 M，包含 NR27 的 18 M 区间。外边界 ±57.6 M，最细网格 0.15 M，初始坐标间距 12.25 M。M 使用教程的几何单位。轨迹和距离依赖坐标规范。[穿刺点更新顺序](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/z4c/z4c_tasks.cpp)决定第 n 步切片读取第 n−1 行更新后坐标。末步以实际步号配对，避免浮点余步错位。每张切片检查网格覆盖和 22 个场的有限性。最小 lapse 与最大绝对 Θ 仅作运行诊断。

The continuous 30 M pilot starts from the same wide-separation input as NR27. Its coarse moving mesh tests execution, tracking and restart fidelity. Coordinate separation may increase. This short evolution does not establish a physical inspiral rate, a converged GW150914 waveform or a common horizon. We keep these data separate from SXS, the short plunge and the H1/L1 measurements. The time and memory measurements in `resources` refer only to the continuous eight-thread pilot. Concurrent jobs affected throughput.

## 可检验的重启修复 / Restart experiments

固定 [AthenaK d59a54b](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2) 和 [TwoPuncturesC](https://github.com/computationalrelativity/twopuncturesc/tree/166b0d01f9c26bd4a6fef0680d0407359eae3f72)。[原生 RST](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/outputs/restart.cpp) 已含细网格幽灵区。[驱动补丁](patch.py)避免重复做初始边界交换，补存粗网格插值数组 `coarse_u0`、[每块重划分龄期](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/mesh/mesh_refinement.cpp)和当前步 AMR 的执行状态。[驱动循环](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/driver/driver.cpp)在 AMR 前写定期检查点，在 AMR 后写停机检查点。恢复时只补做尚未执行的 AMR。

- NR27 旧版从第 334 步恢复至第 355 步，同一网格上 4,561,920 个 float32 值有 4,179,285 个不同。
- [控制实验](ablate.py)使用同一 NR27 第 334 步 RST 作为两边共同起点，在第 336 步再分段，比较第 338 步。只跳过重复边界交换仍有 3,030,118 个不同值。再保存粗网格数组后差异为零。这只隔离了这一短窗口内粗网格状态的影响。
- 完整补丁从初值连续演化至第 355 步作为对照。分别验证 167 → 188 → 209 两次续跑与 334 → 355 的 6 和 8 线程续跑。首段跨越 652 → 806 块的变化。第 355 步另与未打补丁的连续计算核对。

[The reader](report.py) checks physical times, cycle numbers, logical block IDs, extents and all 22 active fields before comparing float32 data byte for byte. Both puncture positions are checked at every intervening step. For the two final 355-step runs and the ablation, `fineSHA256` also compares the original float64 field payload including ghost cells. All 960 active blocks also match in the companion file, including refinement ages and the coarse interpolation array. Previously used slots 960–987 in the inactive allocation differ. A future activation of those slots after a new regrid remains to be tested. Header and output counter differences can change whole-file digests. Checkpoint manifests separately identify each native file, companion file and executable. Results apply to the tested single-rank, little-endian, host-accessible double-precision vacuum build. MPI, GPU, binary portability, cross-compiler identity and long-term convergence remain untested.

第 355 步的附加文件中，960 个活跃块的龄期和粗网格数组均逐位相同。未激活的预分配槽位 960–987 有差异，整份附加文件的摘要因此不同。尚未验证未来再次启用这些槽位后的长程行为。

## 容量规划 / Storage and memory

[网格构造](../amr27/long_plan.py)仅执行 `athena -m`。3000 M 的两个全尺寸网格都没有开始演化。按初始 1240 块固定计数，块边长 b，含四层幽灵区的网格体积 F = (b+8)³，C = (b/2+8)³。每块 22 个 float32 体变量需 88 b³ 字节。原生细网格与附加粗网格双精度数据合计 176 (F+C) 字节。按 [Z4c](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/z4c/z4c.cpp) 和 [ADM](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/coordinates/adm.cpp) 分配的数组估算，每块至少需要 8 (88 F + 24 C) 字节。实际峰值还受预分配上限、负载不均、重划分、通信、初值求解、I/O 影响。

[Capacity calculator](capacity.py) uses decimal GB. An illustrative 50 M cadence gives 61 field snapshots over 3000 M plus three checkpoint generations. This is a fixed-block storage scenario, not a measured peak. The current driver saves all allocated coarse slots for safety. The full-size mesh inspection overrides the per-rank capacity only for mesh construction. Do not launch a distributed run from these inputs. It needs a rank-aware writer, a memory test and restart tests on the target hardware first.

The pilot archive keeps native snapshots at indices 0, 8, 16, 24 and the final index, plus every tracker sample. The report re-reads their digests. Dense originals stay in the local working directory. For long runs, reduce the solver's binary output cadence before starting. Every-step tracking and checkpoint cadence remain independent.

## 本地复算 / Local reproduction

在 [NR27 构建步骤](../amr27/README.md)的固定版本上准备专用 CPU 可执行文件。在独立工作副本替换驱动文件并重新编译。原始无补丁版本保留作基线。预留至少 25 GB 空闲磁盘和 32 GB 可用内存，仅在此先导规模测试。源代码与数据均使用原项目许可证和引用约定。

Build the unmodified binary and three driver variants in separate disposable trees. The old checkpoint is generated by the NR27 orbit example with a limit of 18 M. The report requires the same Python dependencies as NR27. Use absolute paths and a new working directory. Reproducing the complete experiment runs each job sequentially. The original jobs overlapped.

```bash
R="$PWD/nr/run28"
python3 "$R/ablate.py" "$ATHENAK/src/driver/driver.cpp" "$DRIVERS"
python3 "$R/patch.py" "$ATHENAK/src/driver/driver.cpp" "$DRIVERS/driver.cpp"
# Build GHOST from v1, COARSE from v2, PATCHED from driver.cpp.
bash "$R/reproduce.sh" "$NEW" "$UNPATCHED" "$GHOST" "$COARSE" "$PATCHED" "$NR27_STEP334" "$TUTORIAL_INPUT"
python3 "$R/report.py" "$NEW" "$NEW/sparse" > "$NEW/rebuilt.json"
cmp "$NEW/summary.json" "$NEW/rebuilt.json"
python3 "$R/verify.py" "$NEW"
python3 "$R/capacity.py" --duration 3000 --cadence 50 --copies 3
```

[Monitor](monitor.py) reports log progress, data volume, free disk, partial files and sealed generations. Use [checkpoint.py](checkpoint.py) with pairs from the same run. Verify the executable and both file hashes before resuming. The wrapper refuses to overwrite a segment or to proceed below an 8 GB local disk reserve. Cycle zero restarts from input. A seal detects subsequent changes but cannot authenticate the origin of untrusted files. A periodic checkpoint requires the matching `pre` state. The end of a segment requires its `post` state. Retain previous verified generations during all writes. No tool automatically removes old data.

```bash
cd "$NEW"
E="$PWD/v3/athena-tp"
python3 "$R/monitor.py" v3/ref --verify-with "$E"
python3 "$R/checkpoint.py" seal "$E" v3/ref/rst/binary.00001.rst v3/ref/rst/gw28-167-pre.state
python3 "$R/checkpoint.py" resume "$E" v3/ref/rst/gw28-167-pre.json trial --until 188 --threads 6
python3 "$R/checkpoint.py" resume "$E" trial/rst/gw28-188-post.json second --until 209 --threads 6
```
