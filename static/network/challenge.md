# 空间数据挑战 · Space data challenges

[打开分析页 · Open the reader](https://iphysresearch.github.io/gwlab/network/challenge.html)

本页分析用户本地持有的**模拟挑战时序**。内置样例含 3 和 7.5 mHz 的两条谱线、伪随机噪声与 900 行缺测。打开页面不会自动下载任何挑战文件。可先输入 7.5 mHz，比较 XYZ 和 AET，再切到下一个无缺口窗口。切换通道或 FFT 长度时，游标尽量保持同一物理频率。

The built-in example has two synthetic lines, seeded noise and a 900-row gap. Enter 7.5 mHz, compare XYZ with AET, then advance to the gap-free window. The cursor snaps to the nearest positive bin when channels or FFT size change. To inspect a challenge simulation, select a local file you have permission to use.

## 文件与约定 · Products and conventions

| 数据产品 · Product | 输入 · Layout | 读出 · Observable |
|---|---|---|
| [MLDC](https://arxiv.org/abs/gr-qc/0609106) | One lisaXML document plus its matching BIN. One TDIObservable/TimeSeries with double records ordered as Xf,Yf,Zf or Xs,Ys,Zs, optionally preceded by t. | f = 分数频率 / fractional frequency. s = 等效应变 / equivalent strain. TDI generation left unspecified. |
| [LDC 1 Radler](https://lisa-ldc.lal.in2p3.fr/challenge1) | H5LISA/PreProcess/TDIdata, N × 4, ordered t,X,Y,Z. TDIGenerator must specify X,Y,Z. | Fractional frequency. First generation per LDC manual 002, §8.3. |
| [LDC 2a Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a) · [2b Spritz](https://lisa-ldc.lal.in2p3.fr/challenge2b) | obs/tdi, N or N × 1 compound, t,X,Y,Z. | Fractional frequency. Read instru/config/TDI_GENERATION where present. The two v2 files checked here report 1.5 and 2 respectively. |
| [TDC II](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) | Companion TDIXYZ.h5, time and XYZ/{X2,Y2,Z2} vectors. | Second-generation Michelson fractional frequency. The eta link files require separate TDI processing. |
| [TDC II training](https://zenodo.org/records/17538642) | data/time and data/XYZ with shape 3 × N. Optional components gb, mbhb, noise, emri, foreground, sgwb with matching shape. | Second-generation Michelson fractional frequency. Subtraction uses one supplied answer-key component before changing basis. |

MLDC 只接受单个 TDI 时序和匹配的双精度二进制流。按记录数、点数、字节序和文件长度检查，缺少时间列时按 TimeOffset 与 Cadence 合成秒时间戳，未给定偏移时从 0 开始。XML 限 4 MiB，拒绝实体声明和内嵌数据，不从 XML 读取外部地址。HDF5 输入仅按表内约定识别。未校正传递函数，不可将分数频率谱直接当成应变灵敏度。只对所选区间做数值检查，未核验整份数据或文件来源。

The MLDC subset checks the local binary basename, record width, length, byte order and byte count against the [lisaXML structure](https://online.kitp.ucsb.edu/online/numrel-m08/vallisneri/pdf/Vallisneri_NumRelData_KITP.pdf#page=12). Missing t is reconstructed in seconds from Cadence and TimeOffset (default 0). No external resources are fetched from XML. Layout checks cannot authenticate the data or identify arbitrary files that happen to have matching keys. Use trusted inputs.

## 方法 · Estimator

Worker 使用 [h5wasm](https://github.com/usnistgov/h5wasm) 只读挂载所选 HDF5，按每次最多 8192 行切片。MLDC 直接按字节范围读取。单窗口 128 至 524288 点。检查时间戳严格递增且均匀，采样间隔允许 1 微秒至 1 天，相对容差为 $10^{-6}$。任一通道出现 NaN 或无穷值，三个通道的同一行都计为缺失。不会猜测以有限值填充的缺口。

The dedicated worker reads one bounded window using HDF5 hyperslabs or BIN byte ranges. HDF5 chunk decompression may involve additional I/O. Cancel, reset, or open another file to replace the worker. No upload, file persistence or third-party reader service is used. Sample indices are zero-based. UTC conversions and inter-product resampling are outside this view.

采用与 [GWLab TDI 仪器模型](../tdi/instrument-model.mjs) 相同的正交变换。即便变换矩阵正交，实际通道噪声也可能相关。不同文件间的符号、归一化和时间原点需另行核对。

$$
 A=(Z-X)/\sqrt{2},\quad E=(X-2Y+Z)/\sqrt{6},\quad T=(X+Y+Z)/\sqrt{3}.
$$

[Welch 估计](https://doi.org/10.1109/TAU.1967.1161901) 使用周期 Hann 窗，先对每段去均值，50% 重叠，丢弃含缺失行的整段。FFT 长度过大时逐次减半，直到窗口至少能容纳两个不重叠的完整分段。有效段少于两段时不报相干值。图形省略直流分量和非正谱值，导出 CSV 包含直流和 Nyquist 频点，记录实际 FFT 长度、步长、时间起点、有效段数及扣除的分量。

Let $F_{x,j}$ be the unnormalized FFT of the demeaned, tapered samples in accepted segment $j$, $w$ the periodic Hann taper, $M$ the FFT length and $K$ the number of accepted segments. Use the same finite-data mask for all channels.

$$
 P_{xy}(k)=\frac{c_k\,\Delta t}{K\sum_i w_i^2}\sum_j F_{x,j}^*(k) F_{y,j}(k),
 \quad f_k=\frac{k}{M\Delta t}.
$$

Here $c_k=1$ at DC and Nyquist and 2 at interior bins. The chart toggles between $P_{xx}$ and $\sqrt{P_{xx}}$. CSV exports one-sided PSD. Magnitude-squared coherence is $|P_{xy}|^2/(P_{xx}P_{yy})$ for XY or AE, omitted when either power vanishes or fewer than two segments survive. Overlap correlates segments. Coherence is a descriptive statistic. A peak alone carries no detection significance.

原始观测可直接送入[双通道单线推断](challenge37.md)。对 Sangria X₁.₅ 和太极 X₂，还可运行带[轨道与时变 TDI 响应](raw38.md)的[多频带联合推断](fit38.md)。训练分量扣除会用到已知分量，启用时两种推断均锁定。Welch 谱只辅助选频。

The [single-line model](challenge37.md) fits a stationary detector-frame tone. For Sangria X₁.₅ and Taiji X₂, a [multi-band fit](fit38.md) uses [moving orbits and time-dependent TDI templates](raw38.md). Both fits take the original observations independently of the Welch spectrum. Both are disabled when training components have been subtracted. The separate six-channel simulation uses its own likelihood.

## 核验 · Validation

- `node tests/challenge36-model.cjs` checks the PSD against a direct DFT, energy preservation under the AET rotation, rejection of invalid grids, gap handling and eight synthetic binary layouts.
- `BROWSER=chromium node tests/challenge36.cjs BASE_URL OUTPUT_DIR` exercises the UI with synthetic HDF5 and XML + BIN fixtures. Repeat with firefox and webkit. No challenge downloads are needed.
- `BROWSER=chromium node tests/challenge36-files.cjs LOCAL_URL OUTPUT_DIR LDC1 SANGRIA SPRITZ TDIXYZ TRAIN ETA` is optional. It requires six local file paths in the order below, Playwright, NumPy, h5py and SciPy. It accepts a loopback server only. Downloads are temporary and the report retains aggregate errors.

实际验证使用下列本地模拟挑战文件，每个窗口 65536 点，FFT 长度 8192。三引擎在各自浏览器导出后，另由 h5py 读取原文件并以 SciPy Welch 和 CSD 复算。MLDC 仅用构造的兼容样例验证，尚未用历史 MLDC 实档复核。

| Local product | Start | Accepted segments | Check |
|---|---:|---:|---|
| LDC1-4_GB_v2.hdf5 | 0 | 15/15 | 15 s |
| LDC2_sangria_training_v2.h5 | 6200000 | 15/15 | 5 s |
| LDC2_spritz_mbhb1_training_v2.h5 | 163840 | 12/15 | 5040 missing rows |
| 1_1_GlobalFit_TDIXYZ.h5 | 6144000 | 15/15 | X2,Y2,Z2 |
| TDCII1.1.h5 | 6144000 | 15/15 | data/XYZ − data/gb |
| 1_1_GlobalFit.h5 | — | — | One-way eta rejected |

Across these windows in Chromium, Firefox and WebKit, the maximum absolute PSD discrepancy divided by that channel’s peak reference PSD was below $3.8\times10^{-15}$. Maximum absolute AE coherence discrepancy was below $1.2\times10^{-10}$. These checks concern the estimator on the listed windows. They do not validate astrophysical source recovery, full-file integrity or historical MLDC archives.
