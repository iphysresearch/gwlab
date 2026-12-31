# 连续变维联合拟合 · Continuous global fit

[运行先验模拟 · Run a simulation](https://iphysresearch.github.io/gwlab/network/challenge.html?fit=39#fit39) · [打开本机观测 · Fit a local observation](https://iphysresearch.github.io/gwlab/network/challenge.html#fit39) · [注入与覆盖率 · Calibration study](validation39.md) · [有限网格对照 · Grid comparison](fit38.md)

**先看诊断，再读天区图。** 此实验在选定的几个短时频带内，同时推断单色双星候选、仪器功率和剩余功率。屏幕上的峰可以来自少量重复采样。请比较不同链长、初值和先验，尤其留意每带源数上限。短窗不足以独立确定完整星表、银河系前景或仪器校准。

**Check the diagnostics first.** The fit represents a few short, selected frequency windows. Repeated states can produce prominent peaks. Compare seeds, chain lengths and prior choices before interpreting them. These windows alone cannot identify a mission catalog, a Galactic foreground or an instrument calibration.

## 数据与可重复性 · Data and reproducibility

- **从先验模拟**只在演示模式可用，使用演示窗口的长度、轨道与白噪声归一化，重新抽取目录、功率参数和观测。模拟种子为界面种子加 390000。运行前固定种子和先验，改变步数即可比较相同注入。真值仅在结束后按需显示。取消勾选将拟合内置的简单正弦示例，该示例缺少轨道调制。
- **Simulate from prior** replaces demo samples with fresh data generated directly in whitened A/E coordinates using the demo timing, geometry and white-noise reference. Its seed equals the sampler seed plus 390000. Keep the seed and priors fixed to compare chain lengths. Injection labels are available for a separate overlay only. With the box cleared, the original synthetic tones lack orbital modulation.
- **本机文件**使用 [Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a) 的 1.5 代 TDI 或 [TDC II](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) 及其[训练集](https://zenodo.org/records/17538642)的二代 TDI。它们是挑战项目模拟观测。程序拒绝已经扣除已知分量的时序。选择星历、切换窗口或更改参数会清除先前结果，也会终止在运行的计算。
- **Authorized local files** supply the challenge's simulated TDI measurements, with no prior subtraction of labeled components. [Product layouts, time conventions, directed light paths and orbit citations](raw38.md) apply. Changing the orbit, input window or sampler controls invalidates old results. The calculation runs in a cancellable Web Worker. Files stay in the local tab.
- **JSON** 包含模型设置、保留的冷链、诊断、各带统计与输入指纹。原始采样、路径和注入真值均不导出。每个样本按物理频率升序列出候选。跨样本的相同序号并不保证对应同一颗双星。
- **JSON** contains model settings, post-warmup cold chains, diagnostics and summaries. SHA-256 covers the retained window in channel-major order and the fitted projection in band order, as native Float64 when Web Crypto is available. Prior simulations have no input-window digest. No sample stream, file path or injection labels are exported. Each draw sorts candidates by frequency for display. Indices do not track persistent identities.

## 观测、投影和跨带泄漏 · Projection and inter-band leakage

使用三个通道共同有效的最长连续片段。要求至少 8192 点，至多 524288 点且不超过 32 天。通常先试 65536 点。时长 $T=N\Delta t$，每带中心取输入频率对应的最近整数格 $k_i$。输入 2–6 个升序的 0.5–10 mHz 中心，相邻中心至少相差 19 格。每带保留 $k_i-8,\dots,k_i+8$，剔除零频和奈奎斯特端点附近的频带。

Use the longest contiguous segment common to all channels. Retain 17 bins per band with at least two unused bins between windows. Work in $A=(Z-X)/\sqrt2$ and $E=(X-2Y+Z)/\sqrt6$. For each positive frequency, order the data as real A, imaginary A, real E, imaginary E. Apply the [centered Hann transform, Gram factor and nominal power normalization](raw38.md) to data and templates identically. Within-band whitening assumes locally flat noise across the taper kernel. Instrumental inter-band and residual A/E correlations are neglected.

信号在质心参考系中为单色，每个方向 $(l,b)$ 的复响应由时变轨道和 TDI 光路给出。中点为 $t_m$，偏移时间 $\tau=t-t_m$。一颗候选对两个通道的贡献为

$$
s(t)=10^{-22}\,\mathrm{Re}\!\left[\left((a_1+i a_2)R_+(t)+(a_3+i a_4)R_\times(t)\right)e^{2\pi i\nu\tau}\right].
$$

The four amplitudes are free linear coefficients. They are not distance, inclination or polarization posteriors under an astrophysical binary prior. For every candidate, recompute the time-dependent response at its continuous frequency $\nu=(k_i+f)/T$. Approximate only the slow envelope by a DCT-I cosine series on $25+2\lceil T/86400\,\mathrm{s}\rceil$ equally spaced nodes spanning $[-T/2,T/2]$ with $T$ expressed in seconds. Clamp the outer numerical-ephemeris nodes to available coverage.

对每一个候选，在**每个保留频带**求和，同时包含正频分量、负频共轭镜像及余弦级数的半格边带。令 $d$ 为载波与目标频格的有符号格差。有限采样的窗函数变换为

$$
D_N(d)=\frac{\sin(\pi d)}{N\sin(\pi d/N)},\qquad
W_N(d)=\tfrac12D_N(d)+\tfrac14D_N(d-1)+\tfrac14D_N(d+1).
$$

The centered Hann response to cosine order $r$ is $i^r[W_N(d+r/2)+(-1)^rW_N(d-r/2)]/2$. Both signs of the real carrier contribute to **every observed window**. The full model updates one residual spanning all bands. Signal leakage from sources beyond the search intervals, chirps, nonstationary glitches, missing resolvable sources and orbit errors remain potential biases. The numerical window sum does not eliminate envelope interpolation error.

## 先验与似然 · Priors and likelihood

| 参数 · Parameter | 分布 · Distribution |
|---|---|
| 各带源数 $K_i$ | Independent Poisson$(\mu)$ truncated to $0,\dots,K_{\max}$, default $\mu=1$ and $K_{\max}=5$. UI caps 3, 5 or 8. |
| 黄经、黄纬、频偏 | $l/(2\pi)$, $(1+\sin b)/2$, $(f+5)/10$ independent uniform on $[0,1]$. Angles in radians in the export, $f$ in bins and frequency_Hz in Hz. |
| 振幅 | Four independent $N(0,\sigma_a^2)$ coefficients, default $\sigma_a=3$ in units of $10^{-22}$. |
| 共享仪器功率 | $\eta=\exp(0.3z_0)$. |
| 额外功率 | $\alpha_i=2\exp(2.5u_i)$, $u_1=z_1$, $u_i=0.4u_{i-1}+\sqrt{1-0.4^2}z_i$ for $i>1$. |

所有 $z_i$ 独立服从标准正态。额外功率的相关性按频带排序定义，与相邻物理频差无关。这是一个随观测自适应估计的剩余谱模型。模型没有强制采用固定的一年银河系前景谱。各带只有一个可由观测直接约束的总方差 $v_i=\eta+\alpha_i$，仪器与前景的分解依赖先验。未解释的信号、仪器失配和未分辨双星都可能进入 $\alpha_i$。

Independent standard-normal $z_i$ define the above joint prior. Correlation uses **band order**, independent of physical spacing. The adaptive spectrum describes excess power. Instrument mismatch, unmodeled signals and unresolved Galactic binaries can all contribute. The likelihood constrains the sum of the two powers, leaving their decomposition prior-sensitive. With $L=68$ real coordinates per band and full-catalog residual $r_i$, the exported log likelihood omits only the fixed Gaussian normalization.

$$
\log \mathcal L = -\tfrac12\sum_i\left[L\log v_i+\|r_i\|^2/v_i\right].
$$

## 采样核与诊断 · Sampler and diagnostics

本实验借鉴[银河系双星联合分析](https://arxiv.org/abs/2004.08464)、[GLASS](https://arxiv.org/abs/2301.03673)、[可逆跳跃](https://doi.org/10.1093/biomet/82.4.711)和[副本交换](https://arxiv.org/abs/cond-mat/9512035)的思路。每个独立梯队使用逆温度 $1,0.27,0.06$。每步、每个副本各尝试与频带数相同次数的源更新和噪声更新，之后交替尝试相邻温度交换。所有副本从空目录开始，交替用经验功率附近和先验噪声初始化。丢弃前四分之一，仅保留冷链。接受率统计含预热，只计满足提议条件的尝试。

Each source update chooses a band uniformly. Proposal probabilities are 0.20 birth, 0.20 death, 0.13 transfer, 0.15 independent replacement and 0.32 local move. Invalid proposals leave the state unchanged. Birth and independent replacement use uniform sky and a frequency proposal with density $q$ relative to the uniform prior. It mixes 30% prior with 70% windows of half-width 0.85 bins, clipped to the search interval and weighted by fixed projected data power at offsets −5 through +5. Transfers choose a different band uniformly. Symmetric local moves include reflected walks in $f$ and $\sin b$, wrapped longitude, antipodes and sky refreshes.

移除所选源后的完整残差为 $r$。在逆温度 $\beta$ 下，将该源四个实系数边缘化，其他源的振幅按当前值固定。令 $H$ 为全频带的四列设计矩阵，$C$ 为各带方差构成的对角阵。

$$
G=\sigma_a^{-2}I+\beta H^\mathsf{T}C^{-1}H,\quad
j=\beta H^\mathsf{T}C^{-1}r,\quad
g=\tfrac12 j^\mathsf{T}G^{-1}j-\tfrac12\log\det(\sigma_a^2G).
$$

The acceptance ratio includes $\exp(g_\mathrm{new}-g_\mathrm{old})$ with zero gain for an absent candidate. Uniform insertion and deletion slots cancel within ordered arrays. For an origin with $n$ sources and destination with $h$ sources, the remaining factors are
$\mu/[(n+1)q_\mathrm{new}]$ for birth, $n q_\mathrm{old}/\mu$ for death, $n q_\mathrm{old}/[(h+1)q_\mathrm{new}]$ for transfer, $q_\mathrm{old}/q_\mathrm{new}$ for independent replacement and one for local moves. Redraw retained amplitudes from $N(G^{-1}j,G^{-1})$ even after rejection. Only the selected source is marginalized in each update.

噪声参数在独立正态坐标中用保先验的提议 $z'=\sqrt{1-d^2}z+d\xi$ 更新，$\xi$ 为独立标准正态。以 30% 概率更新全部分量，否则任选一个分量，步幅从 0.04、0.12、0.35、0.8、1 中等概率选取。噪声更新和温度交换均使用当前实际振幅下的完整似然。

The [rank-normalized split and folded diagnostics](https://arxiv.org/abs/1903.08008) monitor log likelihood, total count, $\eta$, every band's count, $\alpha_i$ and sum of frequency offsets. Constant traces are inconclusive. Warnings flag unavailable diagnostics, $\widehat R>1.01$, bulk ESS below 100 or pairwise count total variation greater than 0.10. A separate warning reports more than 5% mass at a band cap. Passing the scalar checks cannot exclude missed modes or establish sky localization.

**读图**　频率柱高为该格源计数除以所有保留样本数，柱高之和为所选带的平均源数。天图按黄经和黄纬正弦等面积分格，亮度随源访问次数的对数变化。两图都统计所有源，同一个样本可以贡献多次。总源数柱图是归一化的样本分布。额外功率图用对数纵轴显示中位数与 5%–95% 经验分位点，金色圆点为该频带观测均方，紫色仅在打开注入标记后出现。

**Reading the figures**　Frequency bar heights sum to the selected band's expected number of sources. The equal-area sky map uses log-scaled visit counts. Both include multiple candidates per draw. These are catalog intensities, without an individual-source credible contour. Total-count bars form a probability distribution. The power panel shows empirical medians and central 90% intervals for excess variance, plus measured mean squares in gold. Violet marks revealed injections.

## 数值复核 · Numerical checks

| 验证项目 · Test | 观测结果与边界 · Evidence and scope |
|---|---|
| 实文件回环 · Local replay | Three browsers each read two 65,536-sample windows from each of Sangria, TDC II TDIXYZ and TDCII1.1, then repeated one TDC II window with the fitted orbit. All 21 window digests matched Python A/E/T reconstruction. Across 84 bands the maximum relative discrepancy in projected energy against an independent FFT with dense Gram whitening was $4.02\times10^{-12}$ or smaller. |
| 模板 · Projection | Four synthetic cases used 8,192–524,288 samples and 19-bin center separation. Compare each of four real columns to a five-point derivative of light-path delays, spline interpolation, a real time-domain waveform and FFT. Maximum relative norm errors were $1.24\times10^{-5}$ in the source band and $7.95\times10^{-3}$ in the adjacent band. Adjacent norms ranged from 0.74% to 2.35% of main-band norms. Examples do not bound all sky positions and frequencies. |
| 似然 · Likelihood | A separate NumPy evaluation using the same design matrices checked seven catalogs. Maximum absolute log-likelihood difference was below $5.7\times10^{-14}$. A dense observation-space covariance check agreed with the four-dimensional conditional log marginal gain to $2.4\times10^{-14}$. |
| 零响应 · Zero response | Under $H=0$ the likelihood is independent of all sources. With rate 1.75, cap 5, two cold chains of 4,096 steps and two bands, marginal count total variations from the truncated prior were 0.0159 and 0.0147. |

**实文件短链未收敛。** 上述挑战文件回放每梯队仅 256 步，两条冷链共保留 384 个样本。21 次运行的总源数链间总变差在 0.115–0.276 之间，每次均有 15 项标量诊断未通过或不可估。浏览器与投影数值的一致性无法替代后验覆盖率验证。另见[独立种子批量注入研究](validation39.md)。

**Local short runs failed the mixing checks.** Two 256-step ladders retained 384 total cold draws. Count TV ranged from 0.115 to 0.276 across 21 runs. All 15 scalar checks per run required review. Numerical consistency establishes neither posterior calibration nor reliable recovery from those files. See the [paired injection study](validation39.md) for a separate simulation assessment.
