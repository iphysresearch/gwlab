# NR31 · 数值相对论里程碑 / Numerical relativity milestone

[实验页](https://iphysresearch.github.io/gwlab/nr/) · [计算记录](results.json) · [自动核验](verify.py) · [提取脚本](generate.py)

## 结论

三组数据分别回答辐射相位、余留黑洞和数值约束问题。它们的初值、坐标、参考时钟各异，不能拼接。NR31 冻结这组证据，**没有证明全时段物理收敛，没有给出连续极限误差界**。

### 长时程辐射

我们重新读取 Radice 等发布的两份 [AthenaK GW150914 CCE HDF5 文件](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data)，见[模拟论文](https://doi.org/10.1088/1361-6382/adfffa)和[提取方法综述](https://doi.org/10.1007/s41114-016-0001-9)。使用发布说明勘误后的最细间距 0.015625 M 与 0.0104167 M。原始模拟由论文作者完成。本站工作包括原生采样复核、相位比较、32 个模式的能量积分及独立差分检查。波形数据许可为 CC0-1.0。

- 在各自的 superrest 系中按相同推迟时间 u/M 比较复应变 r h₂₂/M。先对实部、虚部按各自原始时间结点作三次样条，再每 0.5 M 取样。phase 为 arg(h₁₂₈/h₁₉₂) 的连续解缠值。drift 减去 200 至 300 M 的 201 点相位均差 −0.00120083 rad。没有平移时钟、伸缩时间或逐点拟合。amplitude 为两档的幅值比减一。
- 当任一档幅值第一次低于自身峰值的 1% 时，结束相位和幅值比比较，保留 200 至 2116.5 M。该显示阈值用于避免近零值导致的病态比值。高分辨率峰时约 2052.015 M，低分辨率晚 1.267 M。在高分辨率峰时，线性插入差值曲线得到约 0.3834 rad 的相位漂移，其中包含并合时序差异。
- 在 200 至 2369 M 对每个模式积分 |d(r hℓm/M)/d(u/M)|²/(16π)，两档各自累加 ℓ=2 至 5 的全部 32 个模式，包括负 m。样条导数平方分段为四次多项式，在原始结点各段用三点 Gauss–Legendre 求积。另以 0.0625 M 前向差分估算 (2,2) 模式能量，再用仓库公开的 0.5 M 表做四阶中心差分复核。
- 这段时窗内的 32 模能量分别为 0.03899512 M 与 0.03899074 M，相对差约 0.0112%。时窗外和 ℓ>5 的能量未计入。峰时和累积相位依然存在差异。两档不足以估计收敛阶。

### 余留黑洞

[Kidder 等发布的 SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528) 采用 SpEC，与上段 AthenaK 的双星计算分开处理。派生统计沿用 CC BY 4.0，原文件哈希见[七档来源清单](../long27/long.json)。

在共同表观视界 AhC 的 4355 至 4455 M 同一时间区间，对 Lev0 至 Lev6 各档的 Christodoulou 质量和自旋模 |J|/m² 做线性时间插值，每 0.25 M 取点后梯形平均。另由不可约质量和自旋量值复核 m² = mᵢᵣᵣ² + |J|²/(4mᵢᵣᵣ²)。Lev6 的晚期均值为 0.95203294 M 和 0.69208519。Lev5 与 Lev6 之间差约 1.2840×10⁻⁵ M 和 1.7005×10⁻⁵。沿全部级别，相邻差没有单调缩小。Lev 是自适应谱级别，缺少固定网格比。

### 本机控制实验

使用与 [NR30](../run30/) 同一可执行文件，重新生成三组具有相同物理参数的 [TwoPuncturesC 初值](../amr27/orbit.py)。分别用单机 8 个 MPI 进程执行 Z4c 演化至 12 M。根网格为 40³、48³、56³，固定 120 个网格块，中心一级加密。三组最细间距为 0.36、0.30、0.25714286 M。沿用 NR30 的 AMR 驱动，设极长重网格间隔，并核对日志中网格块增删计数为零。3 阶 Runge–Kutta 时间推进，CFL 数 0.32。数值方法与代码来源见 [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2)、[TwoPuncturesC](https://github.com/computationalrelativity/twopuncturesc/tree/166b0d01f9c26bd4a6fef0680d0407359eae3f72)及 [Z4c 实现](https://arxiv.org/abs/2409.10383)。

由原生 22 个 FP32 场重建 ADM 空间度规与外曲率，以双精度、四阶中心差分计算真空约束 H = ³R + K² − KᵢⱼKⁱʲ 与动量约束的空间范数。公共区域在中心 ±2 M 立方体内，取 9³ 个均匀坐标点。对各点的约束平方作三线性插值，等权均方后在时间上插值至整数 M，再开方。约束以 M⁻² 为单位。轨迹按穿刺点更新后的实际步配对。监测的只是给定坐标区间，不能外推至视界、全域或未来零无穷。

| 根网格 | 步数 | 墙钟秒 | 13 个时刻的 H 均方根 | 动量约束均方根 |
|---|---:|---:|---:|---:|
| 40³ | 105 | 94.76 | 0.082938 | 0.038664 |
| 48³ | 125 | 147.58 | 0.057758 | 0.030757 |
| 56³ | 146 | 228.50 | 0.023412 | 0.014663 |

约束整体减小。13 个共同测量时刻中，H 有 9 个时刻、动量约束有 10 个时刻随加密逐级减小。穿刺点间距的相邻档 RMS 差却从 0.1171 M 增至 0.5832 M。轨迹依赖规范，位置相近也无法单独证明物理收敛。

外边界在 ±14.4 M，细区边缘到第二穿刺点初始距离只有 0.4692 M。N56 第二穿刺点在约 9.298 M 首次被记录在固定加密区外。前 0 至 8 M 的整数时刻不涉及这一越界，后续记录保留用于暴露失真。强梯度欠分辨和边界效应都可能影响后半段。早期尝试用较宽域、0.60 M 间距时，跟踪器约在 5 M 失效，该中止算例未纳入三档对照。独立的 [50.016 M 延续演化](../run30/results.json) 只完成一档，未计入本组统计。

## Interpretation in English

**The NR milestone closes with measured resolution differences and open physical convergence.** The three studies keep independent clocks. No local full inspiral or rigorous continuum error bound is claimed.

1. The two published AthenaK runs provide superrest CCE modes at null infinity. We reprocessed the native HDF5 knots. The (2,2) phase difference uses N128 minus N192 at the same retarded time, removing a single mean over 200–300 M. We stop phase and amplitude ratios at 2116.5 M, before either amplitude drops below 1% of its own peak. At the N192 peak, the drift is about 0.3834 rad. Over 200–2369 M, the energy in 32 modes through ℓ=5 differs by about 0.0112%. A three-point Gauss rule integrates the squared derivative on each cubic-spline segment. Two resolutions cannot establish convergence order.
2. Independently, the SXS:BBH:0305 common horizon supplies seven levels. We linearly sample mass and dimensionless spin magnitude every 0.25 M from 4355 to 4455 M and compute their time averages with trapezoidal weights. The final adjacent differences are about 1.2840×10⁻⁵ M and 1.7005×10⁻⁵. Neither sequence of gaps decreases monotonically. Spectral level indices do not encode fixed refinement ratios.
3. Three new eight-rank CPU Z4c runs evolve identical physical initial parameters for 12 M. Mesh spacings are 0.36, 0.30 and 0.25714286 M. The 120-block hierarchy stays fixed. We evaluate centered fourth-order vacuum constraints from FP32 volume data in double precision. Squared residuals on the native fine mesh are interpolated to a shared 9³ grid within ±2 M and averaged with equal coordinate weights. The square root follows time interpolation onto thirteen integer epochs. The time-domain RMS Hamiltonian residual drops from 0.082938 to 0.057758 to 0.023412, but just nine of thirteen epochs show strict ordering. Adjacent coordinate separation RMS differences grow from 0.1171 M to 0.5832 M. The small domain and narrow refinement margin limit late-time interpretation. At 9.298 M the N56 secondary is first recorded outside the fixed refined patch. Treat later points as diagnostics only. A wider-domain preliminary run at 0.60 M failed near 5 M and was excluded. The single-resolution 50.016 M continuation is a separate study.

## 核验与复算 / Verification and replay

从仓库根目录运行。第一条命令使用标准库，核对工作区输入、时间配对、约束汇总、公开复波形和相邻级别差值。其余命令需要 NumPy、SciPy、h5py、C++17、MPI、macOS 时间统计及 NR30 补丁版 AthenaK。两份外部公开数据另行准备，核对固定的原件 SHA-256。SXS 文件命名为 Lev0.h5 至 Lev6.h5。旧检查点不是启动本组实验的前置条件。

Run from the repository root. The first command uses only the standard library and the published evidence. The other commands need the native files and environment described above. Original-machine regeneration checks the entire record, including run times and hashes. A new campaign writes to a fresh directory and checks its own records, as hardware and binary digests can vary.

```sh
python3 -B nr/run31/verify.py
python3 -B nr/run31/verify.py --native "$RUNS" "$CCE" "$SXS" "$ATHENA"
bash nr/run31/reproduce.sh "$NEW_DIR" "$ATHENA" "$CCE" "$SXS"
```
