# 移动加密与共同视界候选复算 | Moving AMR and common MOTS

**Scope.** Three short BY25 plunges were evolved to 16 M with tracker-based AMR, and two were compared with static grids. The wider binary was evolved separately to 18 M from the published GW150914 tutorial parameters. Only the initial meshes of the two 3000 M runs were checked. The surface search does not establish outermostness, and none of these runs certifies a GW150914 waveform.

- [结果与快照 SHA-256](results.json) · [共同面系数、双向光膨胀和失败记录](audit/) · [3000 M 网格预检](long-mesh.json)
- [原始初值与演化方程](../README.md) · [静态对照](../STUDY.md) · [共同边缘外俘获面求解方法及参考文献](../MOTS.md)

## 同一轨道的定量对照

短程 BY25 穿刺点初始间距 2.8 M。取 G=c=1，M 为初始两穿刺点内部 ADM 端质量之和，坐标距离和时间以 M 计。所有短程组复用同一份 Bowen–York 初值修正，SHA-256 为 `0b472d6cac2bdc4fe57bab55ce76155b96bcf3382eb5c82591c2f95532094f9d`。域为 ±25.6 M，RK3，CFL 0.32，四级加密。移动组先把最细层沿双星连线从 ±1.6 M 扩至 ±3.2 M，横向仍为 ±1.6 M，再按两穿刺点的坐标位置以 0.85 M 搜索半径动态调整网格，同时保留中心精细区。加密检查间隔为 6 步。初始最细块数从 64 增至 128，穿刺点到低一层网格的最短距离从 0.06 增至 1.60 M。随内落回收外侧块，约 7 M 时恢复 64 个最细块。两项改动一同施加，不能单独归因。

在 T=16 M 的共同有效区域比较，最后一列是在候选面上换用另一种空间插值与求导得到的外向光膨胀 RMS。前三列数值单位依次为 M⁻²、M⁻²、M²。

| 网格及最细步长 | Hamiltonian 绝对值 P90 | 动量约束范数 P90 | 共同 MOTS 面积 | 复核 RMS / M⁻¹ |
| --- | ---: | ---: | ---: | ---: |
| 静态 2/15 M | 0.22140 | 0.13554 | 30.6693 | 0.02462 |
| 静态 1/10 M | 0.06940 | 0.04222 | 35.5961 | 0.01373 |
| 移动 1/5 M | — | — | 31.5717 | 0.04217 |
| 移动 2/15 M | 0.04538 | 0.02315 | 39.8042 | 0.01768 |
| 移动 1/10 M | 0.01194 | 0.00745 | 42.2407 | 0.00790 |

- `comparison` 给出 0 至 16 M 共 17 个整时刻。先用各组原生最细层作四阶中心差分，再对约束的绝对值及范数作三线性插值，使用 r ≤ 1.2 M、z ≥ 0、步长 0.1 M 的共同笛卡尔点集。要求采样点 lapse α ≥ 0.35，所有有非零权重的插值角点 α ≥ 0.27（权重误差容限 10⁻⁹）。在相邻快照间线性插值，两端且四组均通过才保留。16 M 时共 1581 点。`sensitivity040` 将前一阈值提至 0.40，剩 672 点。`runs[].frames` 是各帧自身掩膜，仅用于查看各次演化。最粗的 `stress` 组缺少同等空间差分余量，仅验证共同面搜索。
- `rects` 为 z=0⁺ 处各最细块的平面边界，`minBuffer` 为两穿刺点至所有非最细块的最小欧氏坐标距离。AthenaK 在本步跟踪更新之后写出仍标本步起始时刻的坐标，读出切片采用上一步更新后的坐标。首帧用速度与首个步长反推。详见 [Z4c 任务顺序](https://github.com/IAS-Astrophysics/athenak/blob/d59a54baf7f35275998458672bd62e8eb62f19d2/src/z4c/z4c_tasks.cpp)。
- 各组从第 8 至第 32 帧独立求解实球谐 L=16 的共同 MOTS。按 [既有 RMS 判据](../mots.py)筛选，保留另一组角点、另一种空间求导及内向光膨胀检查。面积只在相邻有效帧之间插值。失败表示求解器没有获得通过判据的面。第三档压力测试的首次检出为 13.056 M，其余两档为 8.0213 和 8.0000 M。初次成功的时间无法确定形成时刻。最粗档出现约 1.11 M² 的面积回落，中档也有回落。面积差距缩小、局部约束改善，但网格步长比不等、重划分时刻不同，无法据此给出可靠的收敛阶、连续极限或最外性证明。不能将候选称为已确认的表观视界或事件视界。

## 较长初始间距的独立先导

依据 [Radice 等的公开算例](https://doi.org/10.1088/1361-6382/adfffa)和[固定版本的初值输入](https://github.com/dradice/athenak-tutorial-gw150914/blob/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/assets/gw150914.athinput)，用 [TwoPunctures](https://arxiv.org/abs/gr-qc/0404056) 生成相距 12.25 M 的旋转双黑洞初值。这里严格取输入文件的二倍 `par_b=6.125`，与论文正文描述的 11.8 M 有出入。沿用输入文件标度，直接输入裸质量 0.51363 与 0.40207，两个轴向角动量 0.09963 与 −0.08932。先导使用 28×28×16 谱点、±57.6 M 域、最细步长 0.15 M 和 RK3，数值设置与论文有差异。实际积分至 18 M，共 19 帧，块数从 652 变至 806、988 和 960。这个区间不足一圈，未进入共同面阶段，不参加 BY25 对照，不拼接为 GW150914 长时程轨道。

[长程预检](long_plan.py)把原算例转换为当前 [AthenaK 实现](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2) 的输入格式，分别使用 128³ 和 192³ 根网格，最细间距为 1/64 M 与 1/96 M，外边界 ±2048 M。两份 3000 M 配置仅执行了 `-m` 建网。初始均为 1240 块，单帧仅 22 个 float32 体变量就约 28.6 GB 与 96.5 GB，不含幽灵区、积分中间量、检查点或后续 AMR 扩张。实际演化还需规划 MPI 进程、单进程块容量、内存和存储，在独立的多分辨率长程演化中比较轨道相位、约束、波形与候选面。算法背景见 [Zhu 等，AthenaK 数值相对论](https://arxiv.org/abs/2409.10383)。

### 检查点续算检验

[重启复核](restart.json)从 16.032 M 的检查点分别以 6 和 8 线程再演化 21 步至 17.040 M。两次续算的输出 SHA-256 相同，且与未中断算例的 960 块布局一致。但与未中断演化相比，4,561,920 个单精度场值中有 4,179,285 个不同，Z4 变量 Θ 的最大绝对差约 0.00598，穿刺点位置最大漂移约 1.76×10⁻⁷ M。穿刺点轨迹接近不足以证明场值可无缝拼接。该测试没有隔离重启时场量重建、边界处理等潜在原因，尚未通过逐值一致性检验。公开的 19 帧全部来自未中断的一次运行。

## 复算 | Reproduction

仓库根目录运行 `python3 nr/amr27/verify.py` 可离线核验摘要、输入摘要值与候选记录。原生复算需 NumPy、SciPy 和上级 [构建说明](../README.md) 的依赖。先按该说明准备 `run/build`、`run/correction.bin`、`run/plunge`，并按[静态对照](../STUDY.md)准备 `run/coarse`。原生数据应留在本地计算目录。

```sh
cd run
export OMP_NUM_THREADS=5 OMP_PROC_BIND=false OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
P=../nr/amr27
for n in 16 24 32; do
  mkdir "by$n"
  python3 "$P/input.py" "$n" 16 > "by$n/input"
  (cd "by$n" && ln -s ../correction.bin . && ../build/src/athena -i input)
done

# Dedicated TwoPunctures build with GSL installed
git clone https://github.com/computationalrelativity/twopuncturesc.git athenak/twopuncturesc
git -C athenak/twopuncturesc checkout 166b0d01f9c26bd4a6fef0680d0407359eae3f72
(
  cd athenak/twopuncturesc
  mkdir -p obj lib
  for f in src/*.c; do
    case "$f" in *TwoPuncturesRun.c) continue ;; esac
    cc -O3 -std=c99 -Iinclude $(gsl-config --cflags) -c "$f" -o "obj/$(basename "$f" .c).o"
  done
  ar rcs lib/libTwoPunctures.a obj/TP_*.o obj/TwoPunctures.o
)
cmake -S athenak -B build-tp -DPROBLEM=z4c/two_punctures/z4c_two_puncture -DAthena_ENABLE_OPENMP=ON -DKokkos_ENABLE_SERIAL=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build-tp -j 5
mkdir orbit
python3 "$P/orbit.py" 18 > orbit/input
(cd orbit && OMP_NUM_THREADS=6 ../build-tp/src/athena -i input)
mkdir restart-match restart-check
(cd restart-match && OMP_NUM_THREADS=6 ../build-tp/src/athena -r ../orbit/rst/binary.00002.rst time/nlim=355)
(cd restart-check && OMP_NUM_THREADS=8 ../build-tp/src/athena -r ../orbit/rst/binary.00002.rst time/nlim=355)
python3 "$P/restart.py" . > restart.json

python3 "$P/common.py" by16 by16.mots.json
python3 "$P/common.py" by24 by24.refined.json
python3 "$P/common.py" by32 by32.mots.json
python3 "$P/common.py" coarse static24.refined.json
python3 "$P/common.py" plunge static32.refined.json
python3 "$P/summarize.py" . coarse plunge results.json

# Download the pinned upstream input linked above before this mesh-only check
python3 "$P/long_plan.py" gw150914.athinput build-tp/src/athena long > long-mesh.json
```

本次短程先导复用同版本已编译的 AthenaK 公共目标文件，替换专用初值源并链接 [TwoPuncturesC](https://github.com/computationalrelativity/twopuncturesc/tree/166b0d01f9c26bd4a6fef0680d0407359eae3f72) 静态库和 GSL。上面的独立构建避免覆盖 BY25 可执行文件。原生 SHA-256 用于核对具体存档，跨构建复算应另行比较数值容差。
