# 双白矮星多源盲搜 / Blind search for double white dwarfs

[实验 / Experiment](https://iphysresearch.github.io/gwlab/network/blind.html) · [算法 / Solver](blind-model.mjs) · [检验 / Checks](../../tests/blind35-model.cjs) · [浏览器 / Browsers](../../tests/blind35.cjs)

## 搜索器知道什么 / Inputs to the search

已知载频 3 mHz 和窄带宽度，未知源数、频率、方向和偏振系数。每次使用 90、180 或 365.25 天的太极、LISA、天琴连续模拟数据。改变频率间隔会按比例缩放每个注入源相对载频的偏移。选择零个注入源可以直接检查背景中的峰。各次模拟采用相同的仪器和一年期前景参考模型。

The solver takes six complex streams, duration, threshold and a noise strategy. It searches around a known 3 mHz carrier with unknown source count, frequencies, directions and polarization coefficients. Simulations use continuous observing windows of 90, 180 or 365.25 days. Spacing multiplies offsets from the carrier. Set the count to zero to investigate noise peaks. Each run uses the same instrument model and one-year foreground reference.

- 网页的「仅导出数据」文件只含 schema、carrier_Hz、days、N 和 data。六通道顺序为太极 A/E、LISA A/E、天琴 A/E。每个时刻按通道依次写入实部和虚部，共 6,144 个数。导入时拒绝其他字段。对照注入和配对只参与模拟后的评估。
- The data-only JSON uses schema gwlab.dwd-ae/v1 and exactly four other fields, carrier_Hz, days, N and data. Each of 512 epochs holds real and imaginary parts for Taiji A/E, LISA A/E and TianQin A/E in this order. The file contains 6,144 dimensionless numbers and excludes seed, source count, injected parameters and matches. Import rejects extra fields. Use this file to exchange a blind challenge. A simulation URL includes the generator settings.
- 在拟合表中选定候选，再打开联合定位，会按该方向和频率等参数建立独立的单源模拟。原始数据、误差、配对与残差都不会传过去。
- Opening localization from a selected fit starts an independent single-source simulation using fitted parameters. It does not carry over the original data, errors, associations or residuals.

## 观测模型 / Measurement model

令 $T$ 为观测秒数，$\Delta t=T/512$，$t_j=(j+1/2)\Delta t$。$D_a$ 为通道的单边仪器应变功率谱密度。采用日心黄道坐标，[等臂约化 A/E 响应](COVARIANCE33.md) $R_{aP}$ 包含有限臂长与公转多普勒相位。各注入源是不同方向的模拟圆轨道单频双星。响应和协方差在载频 $f_c$ 处求值，旋转相位使用每颗源自己的频率偏移。

With duration $T$ in seconds, the baseband model samples the midpoints of 512 equal intervals of duration $\Delta t$. $D_a$ is the one-sided instrument strain PSD. The reduced equal-arm A/E response $R_{aP}$ includes orbital Doppler phases and finite-arm transfer in heliocentric ecliptic coordinates. Response and covariance are evaluated at the carrier. Each simulated circular binary carries its own frequency offset.

$$
d_{ja}=n_{ja}+\sqrt{\Delta t/D_a}\sum_s\sum_{P=+,\times}
 R_{aP}(t_j,\hat n_s,f_c)\, A_{sP}\,
 \exp\{2\pi i(f_s-f_c)(t_j-T/2)\}.
$$

两个复系数包含四个实自由度。取 $c=\cos\iota$，$A_+$ 和 $A_\times$ 按下式定义。相位参考窗中心，面向观测者时偏振角与相位退化。拟合表给出一组等价解。JSON 中 l、b、psi、phi 为弧度，f 为 $(f_s-f_c)T$，amp 依次为两个复数的实虚部，单位 $10^{-22}$。CSV 使用 Hz、度、无量纲应变，唯独相位使用弧度。

Two complex coefficients encode four real quadratures. With $c=\cos\iota$ the convention below defines the phase at mid-window. Face-on systems have a polarization–phase degeneracy. The table shows one equivalent solution. In the iteration JSON l, b, psi and phi are radians, f is $(f_s-f_c)T$ and amp stores real and imaginary parts of each complex coefficient in units of $10^{-22}$. The CSV uses Hz, degrees and dimensionless strain, with midpoint phase in radians.

$$
A_+\pm i A_\times = \frac{h_0}{2}(1\pm c)^2 e^{i(\phi\pm2\psi)} .
$$

## 自洽迭代 / Iterative subtraction

未分辨前景近似为圆对称复高斯噪声，时间格间独立。$H_j$ 是时变、跨星座相关的银河前景协方差，已用仪器谱归一。对 $C_j=I+\alpha H_j$ 作 Cholesky 分解，噪声满足 $\mathrm{E}[n_jn_j^\dagger]=2 C_j$。这个因子 2 来自实部和虚部各有一份单位仪器方差。白化后每个实分量的期望噪声功率为 1。

The unresolved background is approximated as circular complex Gaussian noise independent between epochs. $H_j$ is the time-varying, instrument-normalized Galactic covariance, including cross-constellation correlations. Whiten by the Cholesky factor of $C_j=I+\alpha H_j$. The complex noise covariance is $2 C_j$ because each real quadrature has unit instrument variance.

1. 以当前残差 $r$ 的二阶矩估计一个非负功率倍率。初始残差为全部数据。固定模式始终采用 $\alpha=1$，仍给出估计值供比较。Estimate one nonnegative foreground power factor from residual moments, beginning with the entire mixture. Fixed mode always uses $\alpha=1$ and still reports the estimate.

$$
\hat\alpha = \max\left(0,\,
\frac{\tfrac12\sum_j r_j^\dagger H_j r_j-\sum_j\mathrm{tr}(H_j)}
{\sum_j\mathrm{tr}(H_j^2)}\right).
$$

2. 对 32 个黄经和 15 个黄纬的格心方向，用补零 FFT 在 $|f-f_c|\le 1\,\mu\mathrm{Hz}$ 内按 $1/(2T)$ 步进。对每个方向和频率求白化残差 $y$ 在白化偏振模板矩阵 $B$ 张成子空间中的投影长度。For each of 32 longitude by 15 latitude cell centres a zero-padded FFT tests half-bin offsets within 1 μHz of the carrier. Each score measures the projection of the whitened residual $y$ onto the whitened polarization columns $B$.

$$
\sqrt{2\mathcal F}=\sqrt{y^\dagger B(B^\dagger B)^{-1} B^\dagger y}.
$$

3. 天图显示逐方向跨频率最大值，频谱显示逐频率跨天区最大值。颜色按轮次变化。精修后的候选可以高于格点峰值。选择超过或等于门槛的精修峰后，回到原始数据，联合重估所有源的频率、方向和偏振系数。The map maximizes over frequencies, while the spectrum maximizes over directions. Map colours adjust by round. A refined score can exceed the grid peak. Once the refined peak meets threshold, refit all binaries to the original mixture. Each nonlinear Gauss–Newton trial uses a joint linear least-squares solve by reorthogonalized QR. Earlier sources can move.
4. 由新的联合残差更新 $\hat\alpha$、白化并再次拟合，直到 $|\hat\alpha-\alpha|\le 0.0005$ 或达到六轮。页面标注未收敛情形。外层最多拟合七项。Update the power estimate from the new joint residual, rewhiten and refit until the absolute change is at most 0.0005 or six passes have run. The page flags an unmet tolerance. The outer search stops below threshold, at a singular fit or after seven components.

## 如何核验 / Reading the diagnostics

- 配对要求 $|\Delta f|T\le0.5$ 且球面角距不超过 15°。先最大化一对一配对数，再最小化两个归一化偏差的平方和。未恢复功率比为 $\lVert h_\mathrm{true}-h_\mathrm{fit}\rVert^2/\lVert h_\mathrm{true}\rVert^2$，在仪器归一化单位下计算，不含注入噪声项。白化残差 RMS 使用全部 6,144 个实分量，未修正已拟合的自由度。
- A match requires both half-bin frequency tolerance and 15° angular tolerance. One-to-one assignment maximizes the number of pairs, then minimizes summed squared offsets scaled by those tolerances. Unrecovered power compares the squared error of the fitted signal to the true signal power in instrument units. Residual RMS uses 6,144 whitened real values without a fitted-parameter correction. Component SNR is the whitened template norm in the current noise model.
- 参考工况四对四配对，改为 90 天和四分之一频距会使部分种子出现错误配对或漏源。用零源、阈值 5 和 7 检查误认风险。门槛没有误警率标定。前景只重估整体倍率，未重构全天各向异性形状。算法只做局部精修，不保证全局最优。没有频漂、任务缺口或实测数据。
- The default yields four matches. A 90-day window and quarter spacing can produce misses and wrong candidates. Try zero injections at thresholds 5 and 7 to inspect noise peaks. Thresholds have no calibrated false-alarm probability. The foreground update fits one overall scale with a fixed angular model. Local refinement gives no global optimality guarantee. This experiment omits chirps and data gaps, and uses simulation only.

## 离线复核 / Reproduce offline

在仓库根目录用 Node.js 运行下列命令。[压力测试](../../tests/blind35-sweep.mjs)可选，仅使用仓库内的模型和常量。标准输出为每组试验记录，标准错误输出为分组摘要。十种工况分别采用随机种子 35、71、106、238、529。这些工况重用了种子和波源配置，不能将五十次试验视作独立的总体效率或误警率测量。

Run the following from the repository root with Node.js. The optional sweep needs only local source files. It writes individual runs to standard output and grouped counts to standard error. Ten scenarios reuse the same five seeds and source families. Treat these as stress tests with correlated scenarios. They do not measure population efficiency or false-alarm rates.

```sh
node tests/blind35-model.cjs
node tests/blind35-sweep.mjs > blind35-runs.json 2> blind35-groups.jsonl
```

| 工况 / Scenario | 配对 / Matched | 漏配 / Missed | 未配对候选 / Unpaired fits |
| --- | ---: | ---: | ---: |
| 默认 / Default | 20 | 0 | 0 |
| 纯背景 / Background only | 0 | 0 | 0 |
| 180 d | 20 | 0 | 0 |
| 90 d | 20 | 0 | 0 |
| 90 d × 0.25 spacing | 14 | 6 | 6 |
| 每次五源 / Five per run | 25 | 0 | 0 |
| 固定 / Fixed α = 1 | 20 | 0 | 0 |
| 前景倍率 / Injected α = 0 | 20 | 0 | 0 |
| 前景倍率 / Injected α = 2 | 20 | 0 | 0 |
| 纯背景、阈值 5 / Background only, threshold 5 | 0 | 0 | 9 |

## 资料与实现 / Sources and implementation

- [Delfavero et al., Galactic Populations of LISA DWD Binaries](https://doi.org/10.5281/zenodo.13872540) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). CEb60 模拟星系经过筛选、频带平滑与正权角积分压缩。The [processed angular model](evolution34.md) uses a filtered, frequency-smoothed and compressed simulated population. The individually injected bright sources are generated separately.
- [Robson, Cornish & Liu, Eq. 14 and Table 1](https://arxiv.org/abs/1803.01944) · [仪器谱 / Instrument spectra](NOISE.md) · [轨道 / Orbits](METHODS.md) · [协方差模型 / Covariance](COVARIANCE33.md).
- [Zhang et al.](https://arxiv.org/abs/2103.09391) · [Littenberg et al.](https://arxiv.org/abs/2004.08464). 迭代搜索与银河双星全局拟合的研究背景。These references give research context. This browser implementation uses deterministic grid search, local joint least squares and a residual moment estimate.
