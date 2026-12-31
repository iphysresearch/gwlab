# 跨频带变维推断 / Trans-dimensional global fit

[四带采样 / Run](https://iphysresearch.github.io/gwlab/network/transband.html) · [90 天稀疏案例 / Transfer experiment](https://iphysresearch.github.io/gwlab/network/transband.html?days=90&scene=sparse&scale=0.5&rate=5&seed=37&steps=512) · [从四带盲搜传入 / Start from blind search](https://iphysresearch.github.io/gwlab/network/global.html)

## 观测与用途 / Observations and scope

输入是[四个分离窄带](global.md)中尚未扣源的模拟复基带观测。每带有 512 个等间隔历元，以太极、LISA、天琴的顺序各有 A/E 两路，实虚交错，已按标称仪器噪声归一化。载频依次为 1.8、2.4、3.0 和 3.6 mHz。模拟、从盲搜页传入与本地导入共用同一拟合函数。只传递观测，传递失败时页面等待重新导入。注入标签只用于采样后的对照。

Each [four-band observation](global.md) contains 512 complex baseband samples per channel in each disjoint window, before source subtraction. A/E pairs follow Taiji, LISA and TianQin order, with real and imaginary parts interleaved in nominal instrument-noise units. The carriers are 1.8, 2.4, 3.0 and 3.6 mHz. Input is restricted to `gwlab.dwd-multiband/v1`. The simulator and imports share a data-only inference path. If handoff fails, the page waits for data. Injection labels are available separately for comparison.

**适用范围**　四个窗口共享一个前景谱修正与一个仪器功率倍率。时变响应采用[单色圆轨道双星模型](blind.md)。忽略窗口间的泄漏、历元间噪声相关、停机、频漂和独立仪器谱形误差。跨带迁移是采样操作，不能解释为双星在观测期内从一个窗口演化到另一个窗口。这里不处理 LDC 或 TDCII 的原始宽带文件。

**Scope**　The model uses a shared correction to the foreground spectrum and a common instrumental power scale. It uses the [monochromatic binary response](blind.md) at each carrier, ignoring window leakage, time-correlated noise between epochs, observing gaps, chirps and separate instrument shape uncertainties. Transfer reassigns a candidate during sampling. It has no interpretation as orbital evolution. Raw LDC or TDCII broadband files require a separate observation model.

## 联合似然 / Joint likelihood

$H_{ij}$ 为第 $i$ 个窗口、第 $j$ 个历元的[完整跨星座前景协方差](COVARIANCE33.md)。它按频段使用 [CEb60 合成星表](https://doi.org/10.5281/zenodo.13872540) 的[压缩角分布](evolution34.md)，参考谱取 [Robson、Cornish 与 Liu 式 14 及表 1](https://arxiv.org/abs/1803.01944)，去源年限固定为一年。$β$ 是参考谱的附加修正指数。$η$ 共同缩放六个通道的[标称仪器功率谱](NOISE.md)。图中展示各历元、各通道对角元的均值，计算时保留非对角项。

At epoch $j$ of band $i$, the [cross-constellation kernel](COVARIANCE33.md) $H_{ij}$ uses a fixed one-year subtraction horizon and band-dependent [angular weights](evolution34.md) from the [CEb60 population](https://doi.org/10.5281/zenodo.13872540). The reference PSD follows [Robson, Cornish & Liu, Eq. 14 and Table 1](https://arxiv.org/abs/1803.01944). $β$ corrects its slope. $η$ multiplies each [instrument PSD](NOISE.md). The plot averages the diagonal over epochs and channels. Sampling retains off-diagonal elements.

$$
C_{ij}=ηI + A(f_i/3\,\mathrm{mHz})^β H_{ij},\qquad
r_{ij}=d_{ij}-\sum_{a=1}^{K_i}D_{ija}x_{ia}
$$

$$
\log L = -\tfrac12 \sum_{ij}
\left(r_{ij}^{T} C_{ij}^{-1} r_{ij} + \log\det C_{ij}\right)+\mathrm{const}.
$$

采用每历元 12 维实表示，预先对 $H$ 对角化。对每次噪声提议重新评价全部频带的残差二次项和行列式。独立均匀先验为 $η∈[0.4,2]$、$A∈[0,4]$、$β∈[-3,3]$。前景随机游走在 $(A\,0.8^β,β)$ 上进行，接受率含雅可比因子 $0.8^{β_{old}-β_{new}}$。当 $A$ 接近零时，数据对 $β$ 的约束消失。

The equation uses **12 real components per epoch**. The sampler prediagonalizes $H$ and recomputes all four residual quadratic forms and log determinants for each valid noise proposal. Independent uniform priors span $η∈[0.4,2]$, $A∈[0,4]$, and $β∈[-3,3]$. The random walk in $(A\,0.8^β,β)$ includes the Jacobian factor $0.8^{β_{old}-β_{new}}$. As $A$ approaches zero, the slope becomes unidentifiable.

## 可逆变维 / Reversible changes of dimension

各带独立采用参数 $μ$ 的泊松源数先验，截断至 0–7。每源均匀抽取黄经、黄纬正弦与无量纲频偏 $u=Δf T$，偏移上限为 $|u|≤\lfloor 2×10^{-6} T\rfloor/2$，时长 $T$ 以秒为单位。每源四个实振幅系数 $x$ 服从独立零均值正态先验，标准差为 $σ$，单位 $10^{-22}$。该先验在物理振幅和倾角上并不均匀。

Each count has an independent Poisson prior with parameter $μ$, truncated to 0–7. Longitude, sine latitude and $u=ΔfT$ are uniform, with $|u|≤\lfloor 2×10^{-6} T\rfloor/2$ for duration $T$ in seconds. Four real amplitude quadratures per source have independent zero-mean Gaussian priors of width $σ$ in units of $10^{-22}$. This induces a nonuniform prior on physical amplitude and inclination.

给定其他源，令 $r_-$ 为只留下待更新源和噪声的模型残差，$D$ 为待更新源的四列设计矩阵，$b$ 为逆温度。用下式积分消去该源的振幅，完成提议后立即由条件高斯分布重抽保留源的振幅。

Condition on all other sources. For residual $r_-$ with the selected source removed from the model, four-column design $D$ and inverse temperature $b$, the log gain after integrating its amplitude is $g$. Immediately redraw the retained source from its conditional Gaussian.

$$
G = σ^{-2} I+b D^T C^{-1}D,\qquad J=bD^TC^{-1}r_-
$$

$$
g=\tfrac12 J^T G^{-1}J-\tfrac12\log\det(σ^2G),\qquad
x\mid\ldots\sim\mathcal N(G^{-1}J,G^{-1}).
$$

每一步各以 14% 概率提出增源、减源、跨带迁移，其余更新天区与频率。候选提议密度 $q$ 在单位立方体上定义，含至少 15% 均匀分量及盲搜峰附近的窗口。跨带迁移另有一半机会采用独立的纯均匀提议。等概率选择频带与插入或删除位置。越界提议停留在原状态。以 $\exp(Δg)$ 乘下表因子，再与 1 取较小值。

Birth, death and transfer proposals each have probability 14%. Remaining proposals update sky and frequency. Density $q$ in unit-cube coordinates mixes boxes around blind peaks with at least 15% uniform support. Half of transfer attempts instead use a separate uniform kernel in both directions. Band and insertion/removal slots are selected uniformly. Out-of-range proposals stay put. Multiply $\exp(Δg)$ by the tabulated factor and cap at one.

| 提议 / Proposal | 额外因子 / Extra factor |
| --- | --- |
| 从 $n$ 增至 $n+1$ / Birth | $μ/[(n+1)q_{new}]$ |
| 从 $n$ 减至 $n-1$ / Death | $nq_{old}/μ$ |
| 从 $n$ 向 $h$ 迁移 / Transfer | $nq_{old}/[(h+1)q_{new}]$ |
| 独立天区频率更新 / Independent location | $q_{old}/q_{new}$ |
| 对称更新 / Symmetric location | 1 |

算法参考 [Green 1995](https://doi.org/10.1093/biomet/82.4.711)、[副本交换](https://arxiv.org/abs/cond-mat/9512035)、[银河系双星搜索](https://arxiv.org/abs/2004.08464) 与 [GLASS](https://arxiv.org/abs/2301.03673)。此处为独立的四窗口简化实现。两组采样共享盲搜初值，第二组冷链尽可能多放入一个候选。每组逆温度为 1、0.18 和 0.015，最热链从空表开始。每步各做一次信号提议和两次噪声提议，交替尝试交换相邻温度。温度交换使用当前振幅下的完整似然。接受次数包括预热，仅计已评价的提议。

This reduced experiment draws on [Green 1995](https://doi.org/10.1093/biomet/82.4.711), [replica exchange](https://arxiv.org/abs/cond-mat/9512035), [Galactic binary searches](https://arxiv.org/abs/2004.08464) and [GLASS](https://arxiv.org/abs/2301.03673). Two ensembles share a blind-search initialization. The second cold chain adds one candidate where possible. Each ensemble uses inverse temperatures 1, 0.18 and 0.015. The hottest chain starts empty. Each sweep makes one signal and two noise proposals per replica, then attempts an adjacent swap using the full likelihood at the current amplitudes. Acceptance counts include warm-up and cover evaluated proposals only.

## 读图与本地验证 / Interpretation and local checks

仅合并舍弃首四分之一后的冷链。5%、50%、95% 分位数描述此次样本。按每带源数筛选后，表中按频率排序，近邻源可能交换身份。诊断为传统分链 $\hat R$ 与基于成对截断自相关的 ESS，常值序列记作缺失。共用初值、漏峰和稀少的温度交换都可使结果过于集中。源数访问比例不宜用作已校准的模型概率。

Summaries pool cold draws after dropping the first quarter. They show empirical 5th, 50th and 95th percentiles. The catalog conditions on count per band and ranks by frequency. Close sources can exchange ranks. Classical split $\hat R$ and paired-truncation autocorrelation ESS are unavailable for constant traces. Shared starts, missing modes and rare replica exchanges can lead to overconcentration. Count visit fractions carry no calibration guarantee.

本地 Node 模拟使用三组数据种子 35、71、106 和采样种子 37，默认每链 192 步。下表汇总各带众数源数下的频序中位数。匹配条件为一对一角距 ≤15° 且 $|Δf|T≤0.5$。这项检查只评估这些注入的候选恢复，不能用来判定可信区间覆盖率。

Local Node runs use data seeds 35, 71 and 106 with sampler seed 37 and 192 steps per chain unless stated. Totals below use frequency-ranked medians at each band's most visited count. One-to-one matches require separation ≤15° and $|Δf|T≤0.5$. These examples test candidate recovery only. They do not establish credible interval coverage.

| 条件 / Setting | 注入 / Injected | 候选 / Candidates | 匹配 / Matched |
| --- | ---: | ---: | ---: |
| 默认 / Default | 33 | 33 | 33 |
| 每链 1024 步 / Longer | 33 | 33 | 33 |
| $η=0.7$ | 33 | 34 | 33 |
| $η=1.4$ | 33 | 33 | 33 |
| 密集 90 天 / Crowded, 90 days | 48 | 40 | 35 |
| 稀疏 / Sparse, $σ=0.5$ | 6 | 9 | 6 |
| 无源 / No binaries | 0 | 0 | 0 |
| 无前景 / Zero foreground | 33 | 33 | 33 |

24 次运行中，热链接受跨带迁移 29 次，冷链没有接受。另以 90 天稀疏模拟、$σ=0.5$、$μ=5$、数据种子 35、每链 512 步、更换采样种子 37、73、147，冷链共接受 10/285 次已评价迁移。默认数据种子 35 的对数似然 $\hat R$ 为 1.59，提示**尚未收敛**。

Across these 24 runs, heated chains accepted 29 transfers and cold chains accepted none. In a separate 90-day sparse test with $σ=0.5$, $μ=5$, data seed 35, 512 steps and sampling seeds 37, 73 and 147, cold chains accepted 10 of 285 evaluated transfers. At default data seed 35 the log-likelihood $\hat R$ was 1.59, indicating **insufficient mixing**.

导出观测 JSON、按步汇总的 CSV 和完整冷链 JSON。通过 SHA-256 配对同一次运行的文件。参数 `l,b` 用弧度，`f` 是相对载频的频偏乘观测时长，`amp` 依次为加偏振、叉偏振的实部和虚部。三个浏览器各抽取六个样本，复用几何响应和前景核，以 NumPy 独立重建信号并用复数 Cholesky 分解复算联合对数似然，最大绝对差低于 $2×10^{-10}$。该检查未独立复算轨道或响应。

Download the observation JSON, per-draw CSV and cold-chain JSON together. Match files from one run by SHA-256. The fields `l,b` are radians, `f` is frequency offset times duration, and `amp` holds real and imaginary parts of plus followed by cross. For six draws per browser in three browsers, an independent NumPy reconstruction of the signal and complex Cholesky likelihood agreed within $2×10^{-10}$. This check reuses the orbit-dependent responses and kernels.
