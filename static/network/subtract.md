# 双白矮星逐源扣除 / Resolving Galactic binaries

[交互实验 / Experiment](https://iphysresearch.github.io/gwlab/network/subtract.html) · [模型 / Model](subtract-model.mjs) · [数值回归 / Numerical tests](https://github.com/iphysresearch/gwlab/blob/v3.4/tests/subtract34-model.cjs) · [前端回归 / Browser tests](https://github.com/iphysresearch/gwlab/blob/v3.4/tests/subtract34.cjs)

## 1. 注入与假设 / Injection and assumptions

该实验问的是，已知一个小天区及轨道取向时，能够从一段含噪的窄带模拟数据中恢复多少个单色分量？实际双星可以有不同的天区、倾角、偏振和啁啾率，这些自由度在本实验中固定。所有拟合量都是模拟结果。参考双星仅给出载频、取向、天区和振幅量级，页面上的邻近谱线由实验注入。不可据此推断这些系统附近存在更多双星。

The solver is blind in frequency, phase and amplitude within a known band. It uses the reference binary to fix sky direction and orientation for the entire synthetic mixture. Intrinsic frequency drift is zero. These lines represent a controlled test of spectral crowding, with no implication of nearby physical companions or a real gravitational-wave detection.

- [参考双星 / Reference systems](population33.md)取自 [Kupfer et al. (2024)](https://doi.org/10.3847/1538-4357/ad2068)。使用文献中心值及圆轨道应变标度，偏振角设为零。EM-derived central values set the circular face-on strain scale. The assumed polarization angle is zero.
- [仪器及响应 / Instrument and response](FORECAST.md)采用连续观测、刚性等臂绝热近似与单边设计噪声谱，参见 [Rubbo, Cornish & Poujade](https://arxiv.org/abs/gr-qc/0311069)。All selected A/E channels are continuously available in the rigid adiabatic, equal-arm model.
- [额外背景 / Optional background](science32.mjs)取自 [Robson, Cornish & Liu (2019), Eq. 14 & Table 1](https://arxiv.org/abs/1803.01944)。本页将同一 LISA 各向同性残余谱外推至各星座，分别加入独立通道。We use independent Gaussian channels with the same optional equivalent-strain LISA residual fit. The fit duration is independent of the integration time. The anisotropic, correlated network has a separate [localization experiment](galaxy.html).
- [Zhang et al. (2021)](https://arxiv.org/abs/2103.09391)介绍了银河系双星的迭代搜索。本站使用局部频率扫描与联合重拟合。The cited work motivates iterative subtraction. This example uses a local frequency scan and joint refit, without implementing their PSO or cross-validation pipeline.

## 2. 充分统计量 / Coherent data projection

All six complex responses are evaluated at the reference frequency $f_0$ using the orbital positions at the midpoints of 2,048 equal intervals. The carrier is removed analytically. The sampled data are complex baseband values, not the raw laser or TDI series. Within $\pm 1.5$ μHz the response and one-sided noise spectrum are frozen in frequency. The resulting error in the common 1 AU Doppler phase scale is bounded approximately by $2\pi\,1.5\times10^{-6}\times 500 \simeq 0.0047$ rad. This bound concerns that phase approximation alone.

各通道在同一时刻的已知响应向量给出信号方向。按噪声功率谱白化后，只保留沿该方向的复投影。在各注入共用同一响应的假设下，正交数据只含噪声，故直接模拟投影后的序列。将振幅单位记为 $h_*=10^{-22}$，观测时长记为 $T$，积分步长 $\Delta t=T/N$。定义

$$
w_n^2=\Delta t\,h_*^2 \sum_{d,c\in\{A,E\}} |R_{dc}(f_0,t_n)|^2/S_{dc}(f_0),\qquad
W^2=\sum_n w_n^2,\qquad u_n=w_n/W .
$$

Here $R$ includes the inclination and polarization at a unit face-on amplitude. Response and PSD have the same common delay factor removed as in [forecast.mjs](forecast.mjs). Projection is performed on the noise-weighted signal direction. Under the shared-geometry assumption all orthogonal quadratures contain only noise, so the code simulates the compressed complex data directly. Both projected noise quadratures have independent unit-variance Gaussian draws.

$$
d_n=\sum_j a_j u_n \exp(2\pi i b_j(t_n/T-1/2))+\epsilon_n,\quad
a_j=(h_{0,j}/h_*)W\exp(i\phi_j),\quad b_j=T(f_j-f_0).
$$

各源相位以观测窗中点为零时刻。导出时间序列的实部、虚部和模板权重均无量纲。孤立单源的预期 SNR 为 $|a_j|$。同一噪声种子用于不同配置时固定投影后的标准正态序列，不代表不同星座间共享同一台仪器的噪声。The phase epoch is the midpoint. The isolated optimal SNR is $|a_j|$. Reusing the seed holds the standardized projected noise fixed for comparison, without identifying the noise realizations of different instruments.

## 3. 搜索与终止 / Search and stopping

以原始数据为首轮残差。每轮对复残差 $r$ 做相位最大化匹配滤波，在整个频带上计算

$$
\rho(b)=\left|\sum_n r_n u_n\exp(-2\pi i b(t_n/T-1/2))\right|.
$$

A grid spacing no larger than $1/(12T)$ resolves the initial scan. A golden-section search refines the highest eligible peak between its two neighboring grid points. Components must stay more than $0.2/T$ apart. At fixed frequencies the real and imaginary amplitudes are fitted to the **original** data with two-pass modified Gram–Schmidt QR. Up to 14 Gauss–Newton steps correct all frequencies simultaneously. Backtracking accepts only decreases in squared residual norm and re-solves all complex amplitudes at each proposed frequency set. Each frame subtracts the sum of all fitted templates from the original mixture.

每轮达到门槛才加入候选频率，并同时修正此前已选分量。门槛比较的是加入前的最大可用残差峰，参数表的分量 SNR 则由此次联合拟合的复振幅模长得到。两者可有差异。达到八项上限、峰低于门槛或数值退化时停止。迭代路径先在浏览器中计算，再按轮回看，以便检查各次拟合。重复搜索有试验因子，并可能把混叠峰或噪声当成信号。相邻峰的处理不保证达到全局最优。

Stop below the selected threshold, at eight components or on numerical failure. The threshold tests the eligible pre-fit residual peak. The table lists individual component norms after the joint fit, which can differ. A browser worker computes the path for replay. This greedy local estimator need not reach a global optimum. The threshold has no trials-corrected false-alarm calibration.

## 4. 核验与导出 / Recovery checks and exports

- 配对仅发生在搜索完成后。以半个频格为最大偏差，先使一对一配对数最多，再使绝对频差总和最小。Ordered one-to-one matching maximizes the number of pairs within $0.5/T$ and minimizes total absolute frequency error. Frequency proximity alone cannot establish a reliable identification.
- 白化 RMS 为 $\sqrt{\sum_n |r_n|^2/(2N)}$。未恢复功率比为 $\|s_{\rm inj}-s_{\rm fit}\|^2/\|s_{\rm inj}\|^2$。零注入时此值留空。Whitened RMS includes both quadratures. Mismatch power uses the noise-free injection for validation only and can increase if the solver starts fitting noise.
- 参数 CSV 采用 Hz、无量纲应变和 rad，幅差是相对量，周相位差折回 $[-\pi,\pi]$。频谱 CSV 包含全部轮次的网格 SNR。时间序列 CSV 保留 2,048 个基带采样。实验 JSON 中 bin 为相对载频的无量纲频格数，phase 为中点相位，loss 为白化残差范数平方，pairs 的分量及注入索引从 0 起。隐藏真值时省略配对与注入参数。
- Parameter exports use Hz, dimensionless strain and radians. Phase differences are wrapped and amplitude errors are fractional. The spectra include every scan, and the time-series CSV contains 2,048 complex baseband samples. JSON bin offsets are dimensionless, phase refers to mid-window, loss is the whitened squared residual norm, and pairs contain zero-based fit and injection indices. Turning off comparison hides the raw injection and pairing fields in exports.
- `node tests/subtract34-model.cjs` 检查非目录离网格单源、空注入、低阈值误触发、数值积分、离散傅里叶和残差正交性。The offline tests include an unrelated off-grid tone, null controls, threshold sensitivity, independent time quadrature, direct discrete Fourier sums and residual orthogonality.
