# 银河双白矮星的四频段拟合 / Four-band fit for Galactic double white dwarfs

[打开实验 / Experiment](https://iphysresearch.github.io/gwlab/network/global.html) · [算法 / Model](global-model.mjs) · [单频段约定 / Single-band conventions](blind.md) · [贝叶斯推断 / Bayesian inference](https://iphysresearch.github.io/gwlab/network/inference.html)

## 哪些参数共同拟合？ / What couples the bands?

窗口中心为 1.8、2.4、3.0 和 3.6 mHz。各自有 512 个等间隔历元，每个历元含太极、LISA 和天琴的六个复数 A/E 通道。原始观测指扣源、拟合和前景白化之前的**模拟复基带混合信号**，已按仪器谱归一化。四组数据由独立的窄带模型生成。没有整段宽带时序，窗口之间的连线只代表谱形模型。

Each disjoint window has 512 midpoint samples of Taiji, LISA and TianQin A/E. The original observations are **simulated complex baseband mixtures** in instrument-noise units before subtraction, fitting or foreground whitening. The four records are generated separately. A continuous line on the spectrum plot interpolates the model between windows with no data.

采用[单频段的信号与偏振约定](blind.md)，每颗单频圆轨道双星有频率、黄经、黄纬和四个实振幅系数。对每个频段在载频处计算公转多普勒相位、有限臂长响应、[仪器谱](NOISE.md)和前景协方差。保留每个历元的跨星座协方差，忽略不同历元及不同窗口间的相关性、谱泄漏、频漂和停机。角功率模板按频段变化，去源年限固定为一年，独立于相干观测时长。

The [single-band model](blind.md) assigns each monochromatic circular binary a frequency, ecliptic longitude and latitude, and four real quadratures. Orbital Doppler phases, finite-arm responses, [instrument spectra](NOISE.md) and foreground kernels are evaluated at each carrier. Covariance includes the full six-channel network at each epoch. We neglect correlations across epochs and bands, leakage between windows, chirps and gaps. The angular kernel depends on frequency. Its subtraction horizon stays at one year for all observing durations.

设第 $i$ 个频段的单位前景核为 $H_{ij}$，历元为 $j$。共享模式拟合功率倍率 $A$ 和相对于参考谱的附加指数 $\gamma$。参考谱 $S_{\rm ref}$ 采用 [Robson、Cornish 与 Liu 的式 14 及表 1](https://arxiv.org/abs/1803.01944)，角功率来自 [CEb60 合成族群](https://doi.org/10.5281/zenodo.13872540)的[分频段压缩模板](evolution34.md)。亮源单独模拟，恢复数量不代表 CEb60 实际源数。

The [CEb60 synthetic catalogue](https://doi.org/10.5281/zenodo.13872540) supplies [band-dependent angular weights](evolution34.md) for the [network kernel](COVARIANCE33.md) $H_{ij}$. The reference strain PSD follows [Robson, Cornish & Liu, Eq. 14 and Table 1](https://arxiv.org/abs/1803.01944). Resolvable binaries are separate illustrative injections. The additional exponent describes a correction to the reference spectrum.

$$
\alpha_i=A\left(f_i / 3\,\mathrm{mHz}\right)^\gamma,\quad
S_c(f_i)=\alpha_i S_{\rm ref}(f_i),\quad
C_{ij}=I+\alpha_i H_{ij},\quad A\ge0,\quad -3\le\gamma\le3.
$$

共享模型通过所有残差 $r_{ij}=d_{ij}-\sum_s h_{sij}$ 的下式联合负对数似然耦合四个频段。实部与虚部的仪器方差均为一。使用复数形式时，行列式项没有二分之一因子。图上显示 $\sqrt{S_c}$，对数轴边界的数字 0 表示零功率。

The shared model couples all bands through the residuals $r_{ij}$ and the Gaussian negative log likelihood below, up to a data-independent constant. Each instrument quadrature has variance one. The determinant uses the complex covariance, so its coefficient is one. The plot shows $\sqrt{S_c}$. A zero label at the log-axis boundary marks a zero estimate.

$$
-\log L=\sum_{i,j}\left[\tfrac12 r_{ij}^{\dagger} C_{ij}^{-1}r_{ij}+\log\det C_{ij}\right].
$$

## 怎样读图？ / Reading the experiment

1. 各带独立估计、固定参考谱或共享幂律三种前景策略可选。共享模式先各带单独拟合，再用 Fisher 评分迭代和回溯更新共同参数，显式比较 $A=0$ 边界。此时 $\gamma$ 不可辨识。对应的图上金色圆圈是当前残差的逐带估计。\
   Choose separate nonnegative powers, a fixed reference, or one shared correction. The shared fit starts from per-band estimates and uses Fisher scoring with backtracking, including the zero boundary where the tilt is unidentified. Gold circles on the foreground chart show per-band estimates for the current residuals.
2. 搜索频偏满足 $|f-f_i|T\le\lfloor2\times10^{-6}T\rfloor/2$，$T$ 以秒计。每半格取样，较低两带用 $24\times11$ 方向网格，较高两带用 $32\times15$。搜索曲线是沿天区取最大值后的白化模板投影范数。只在最高峰周围作连续优化，以精修后的分数判断是否达标。\
   A zero-padded FFT samples offsets every $1/(2T)$ within the stated boundary. The two lower windows use a 24 by 11 angular grid, the upper pair 32 by 15. Each trace shows the maximum whitened projection norm across sky grid points. A gold circle marks the locally refined peak used for the threshold decision.
3. 每轮每带最多加入一个候选，回到全部原始观测。固定协方差后，各带的信号拟合可按块分解。带内用 QR 同时求解所有振幅，Gauss–Newton 联合更新天区和频率。重新拟合全部残差的前景，最多交替五次。显示的最大更新幅度为 $\max_i |\alpha_i^{\mathrm{new}}-\alpha_i^{\mathrm{old}}|/(1+\alpha_i^{\mathrm{new}})$，容差为 0.0005。\
   Admit at most one candidate per band per round. With fixed covariance the joint fit separates into blocks. Refit every binary in each block against the original streams, solving all amplitudes by QR and updating directions and frequencies by Gauss–Newton. Re-estimate the foreground from all residuals and alternate up to five times. A warning marks a maximum normalized power change of 0.0005 or larger.
4. 最多六轮。各峰均低于门槛，或出现退化、似然下降时停止。源数采用只增不减的贪心搜索，可能产生误检与漏检。此处未进行误警率标定，未保证全局最优，也未对源数做后验采样。白化 RMS 以每带 6,144 个实数为分母，未扣除已拟合自由度。迭代 JSON 的 previousScales 对应最后一次线性拟合，spectrum 对应随后更新的前景。\
   Stop at six rounds, no qualifying peaks, degeneracy or a decrease in likelihood. The count search is greedy and only adds sources. It can miss binaries or fit noise. There is no calibrated false alarm rate, global optimum guarantee or count posterior here. Whitened RMS uses 6,144 real samples per band without a degrees-of-freedom correction. In the iteration JSON, previousScales records the final linear fit weights and spectrum records the subsequent foreground update.

## 数据交换 / Exchanging data

四频段导出格式为 `gwlab.dwd-multiband/v1`。顶层只允许 schema、days（90、180 或 365.25）、N（512）和按载频递增的 bands 数组。各带只有 carrier_Hz 和 data，按历元、星座、A/E、实部和虚部排序，共 6,144 个有限数，绝对值不超过 10,000。页面拒绝超过 1,600,000 字节的文件。数据文件不包含模拟种子和注入标签。复制模拟链接会带上模拟设置。

The `gwlab.dwd-multiband/v1` file has exactly schema, days (90, 180 or 365.25), N (512) and bands. Each band holds carrier_Hz in ascending order and data, 6,144 finite numbers of magnitude at most 10,000, ordered by epoch, constellation, A/E, then real and imaginary part. The page accepts at most 1,600,000 bytes. The observation file excludes the seed and injection labels. A copied simulation URL includes the settings.

3 mHz 数据与[多源盲搜](blind.md)格式一致。点击推断只把该带原始六通道放入同一标签页的 sessionStorage。贝叶斯工作区单独估计前景，收不到其他三个频段、拟合参数或注入值。存储受限时可下载 3 mHz 文件手动导入。

Opening inference passes only the original 3 mHz record via same-tab sessionStorage in the [blind-search format](blind.md). The Bayesian workspace estimates its own foreground. It receives no other bands, fitted parameters or injection labels. Download and import the 3 mHz file when session storage is unavailable.

## 验证 / Validation

从仓库根目录运行。浏览器测试使用 Playwright，数值复核需要 NumPy 与 SciPy。后者从导出的每一轮数据重新计算复数加权最小二乘、残差、似然与谱形参数，复用应用的响应几何和角分布。\
Run from the repository root. The browser test uses Playwright. The optional NumPy and SciPy check recomputes complex weighted least squares, residuals, likelihood and spectral fits at each exported round. It shares the geometry and angular model with the app.

```sh
node tests/global36-model.cjs
node tests/global36-sweep.mjs > global36.ndjson
BROWSER=chromium node tests/global36.cjs http://127.0.0.1:8080/gwlab/ /tmp/gwlab-global36
python3 tests/global36-verify.py /tmp/gwlab-global36
```

每行复用五个种子 35、71、106、238、529。配对要求 $|\Delta f|T\le0.5$ 且球面角距不超过 15°，按带一对一匹配。各组共享源族与噪声种子，不可用于估计总体检出率或误警率。\
Each scenario reuses the same five seeds. One-to-one matching requires a frequency offset within half a bin and angular separation at most 15°. Correlated cases test failure modes and cannot establish population efficiency or false alarm rates.

| 工况 / Scenario | 注入 / Injected | 候选 / Fitted | 配对 / Matched | 漏配 / Missed | 未配对 / Unpaired |
|---|---:|---:|---:|---:|---:|
| 混合，共享谱 / Mixed, shared |55|55|55|0|0|
| 混合，逐带 / Mixed, separate |55|55|55|0|0|
| 混合，固定 / Mixed, fixed |55|55|55|0|0|
| 密集 90 天 / Crowded, 90 d |80|66|55|25|11|
| 稀疏 180 天 / Sparse, 180 d |10|10|10|0|0|
| 无混淆前景 / No confusion |55|55|55|0|0|
| 无注入，门槛 7 / Noise, cut 7 |0|0|0|0|0|
| 无注入，门槛 5 / Noise, cut 5 |0|29|0|0|29|

研究背景见 [Zhang 等的迭代搜索](https://arxiv.org/abs/2103.09391)和 [Littenberg 等的银河双星联合分析](https://arxiv.org/abs/2004.08464)。本网页采用上述独立简化模型。\
[Zhang et al.](https://arxiv.org/abs/2103.09391) and [Littenberg et al.](https://arxiv.org/abs/2004.08464) provide research context for iterative searches and joint Galactic binary analyses. This experiment uses the reduced model specified here.
