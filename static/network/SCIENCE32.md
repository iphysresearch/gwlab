# 全天区联合探测预测 / All-sky network forecasts

[工作区 / Workspace](https://iphysresearch.github.io/gwlab/network/sky.html) · [数值模型 / Model](science32.mjs) · [光路 / Links](METHODS.md) · [仪器噪声 / Instrument noise](NOISE.md) · [Fisher 矩阵 / Fisher matrix](FORECAST.md) · [独立检验 / Tests](https://github.com/iphysresearch/gwlab/blob/main/tests/science32-model.cjs)

## 读图 / Reading the maps

每个方向都放置参数相同的假设波源，保持观测计划不变。经纬度为日心黄道坐标，入射方向与指向波源的单位矢量相反。各格的值预测该方向的探测能力。它们没有概率归一化，不能解释为某次事件的后验天区。

Each direction hosts the same hypothetical binary and the same observing schedule. Positions are heliocentric ecliptic longitudes and latitudes. The wave travels opposite to the source direction. The maps measure directional sensitivity. They carry no posterior probability for an observed event.

| 量 / Quantity | 定义 / Interpretation |
|---|---|
| $\rho$ | 已知信号的期望最优信噪比，含取向、谱、噪声与观测窗口。Expected optimal matched-filter SNR with source orientation, spectrum, noise and schedule. |
| $B$ | 参考频率处 A/E 天线响应相对全天均方根，按有效时长加权。A/E antenna RMS at the reference frequency, relative to sky RMS, weighted by live time. |
| $\Omega_{90}$ | 已知源模型下的局部二维高斯 90% 误差椭圆面积，单位平方度。Area in square degrees of a local 90% Gaussian error ellipse conditional on the signal model. |
| $\rho_{\rm net}/\max_i\rho_i$ | 相对所选星座中最佳单站的信噪比增益。SNR gain relative to the best selected constellation at that position. |

网格沿经度与纬度正弦等距取样，用 [Mollweide 等积投影](https://casa.nrao.edu/aips2_docs/memos/107/node5.html) 展示。中心黄经为 $180^\circ$，黄经向左增加。增益对比时分母与分子使用相同的观测计划和噪声配置。若有 $N$ 个有效星座，增益介于 1 和 $\sqrt N$ 之间。

Samples are uniformly spaced in longitude and sine of latitude. The [Mollweide equal-area projection](https://casa.nrao.edu/aips2_docs/memos/107/node5.html) centers on longitude $180^\circ$ with increasing longitude to the left. Gain uses the same noise and schedule in numerator and denominator. With $N$ active independent instruments and a nonzero signal it ranges from 1 to $\sqrt N$.

令 $F^P_{iJ}$ 是星座 $i$ 的二代 TDI 通道 $J$ 对单位应变极化 $P$ 的复响应，$\mathcal R_i$ 采用[噪声说明](NOISE.md)中的天空平均约定。$d_i(t)$ 是开窗与额外占空比的乘积。天线图固定使用窗口起点的 $f_0$，独立于源振幅、倾角、偏振角、谱形和仪器噪声。公共传递零点使用约去公共因子的连续极限。

Let $F^P_{iJ}$ be the complex second-generation TDI response of constellation $i$, channel $J$, to unit strain in polarization $P$. Use the [same sky average](NOISE.md) $\mathcal R_i$ as in the noise calculation. The gate $d_i(t)$ includes the additional duty factor. The antenna map uses the initial $f_0$ throughout, independent of strain, inclination, polarization angle, spectral evolution and noise. At common transfer zeros the normalized pattern uses its continuous limit.

$$
B^2(\hat s)=
\frac{\displaystyle\sum_i\int d_i(t)\,\frac{\sum_{J=A,E}\sum_{P=+,\times}|F^P_{iJ}(\hat s,t,f_0)|^2}{2\mathcal R_i(f_0)}\,dt}
{\displaystyle\sum_i\int d_i(t)\,dt},
\qquad \langle B^2\rangle_{\hat s}=1.
$$

## 波源 / Signals

$f_0$ 为窗口起点两倍轨道频率，$h_0$ 为此频率圆轨道的面向观测者应变振幅。倾角余弦为 $u=\cos\iota$。$f_0,h_0$ 分别由使用者指定。波形演化采用观测者系质量，未假定距离或宇宙学。所有计算限制在 0.1–100 mHz。

At the start of the window, $f_0$ is twice the orbital frequency and $h_0$ is the face-on circular strain at that frequency. Set $u=\cos\iota$. The two inputs are independent. The model takes detector-frame masses and assumes no distance or cosmology. The analysis band is 0.1–100 mHz.

**圆轨道单频源 / Circular tone**
沿用 [v3.1 的相位与双极化约定](FORECAST.md)。For the circular limit use the v3.1 positive-frequency convention.

$$
(H_+,H_\times)=h_0\left(\frac{1+u^2}{2},-i u\right),\qquad f=f_0 .
$$

**演化双星 / Chirping binary**
按 [Robson、Cornish 与 Liu 的式 24](https://arxiv.org/pdf/1803.01944#page=8)采用牛顿阶绝热圆轨道，啁啾质量固定在 $0.1$ 至 $1000\,M_\odot$ 内。$\tau$ 从窗口开始计时。到达 100 mHz 或计划结束即终止，取先到者。频率快速变化、并合与振铃需更高阶模型。

Use the leading adiabatic inspiral of [Robson, Cornish & Liu, Eq. 24](https://arxiv.org/pdf/1803.01944#page=8) with fixed chirp mass between $0.1$ and $1000\,M_\odot$. Time $\tau$ starts at the window opening. Stop at 100 mHz or the end of the plan, whichever comes first. Rapid sweeps, merger and ringdown need more complete models.

$$
t_c=\frac{5}{256}\left(\frac{G\mathcal M_z}{c^3}\right)^{-5/3}(\pi f_0)^{-8/3},\quad
r=(1-\tau/t_c)^{-3/8},\quad f=f_0r,\quad h=h_0r^{2/3}.
$$

采用[刚性绝热响应](https://arxiv.org/abs/gr-qc/0311069)，在每个积分点用瞬时频率计算光路与日心多普勒相位。忽略信号在日心传播时差内的二阶相位变化。若 $\pi|\dot f|({\rm AU}/c)^2$ 接近或超过 1，方向相位近似会变差。极高质量、高频组合仅宜作情景比较。

The [rigid adiabatic response](https://arxiv.org/abs/gr-qc/0311069) evaluates link transfer functions and orbital Doppler phases at the instantaneous frequency. It neglects phase curvature over the barycentric delay. Accuracy degrades as $\pi|\dot f|({\rm AU}/c)^2$ approaches or exceeds one. Treat high-mass, high-frequency combinations as exploratory.

**偏心双星 / Eccentric binary**
采用 [Barack 与 Cutler 式 7、10](https://arxiv.org/pdf/gr-qc/0310125#page=5) 的 Peters–Mathews 牛顿四极矩谐波。取固定近心点角 $\gamma=0$、固定偏心率 $0\le e\le0.35$，保留带内 $n=1,\ldots,8$，频率 $nf_0/2$。忽略进动、反作用和截断后的谐波功率。交叉极化符号与本站圆轨道约定一致。设 $J_k=J_k(ne)$。

Use the Peters–Mathews quadrupole harmonics in [Barack & Cutler, Eqs. 7 and 10](https://arxiv.org/pdf/gr-qc/0310125#page=5). Freeze the pericentre angle at $\gamma=0$ and eccentricity in $0\le e\le0.35$. Keep the in-band subset of $n=1,\ldots,8$ at $nf_0/2$, neglecting precession, radiation reaction and omitted power. Choose the cross sign to recover the circular convention. Write $J_k=J_k(ne)$.

$$
\begin{aligned}
a_n&=J_{n-2}-2eJ_{n-1}+2J_n/n+2eJ_{n+1}-J_{n+2},\\
b_n&=\sqrt{1-e^2}(J_{n-2}-2J_n+J_{n+2}),\\
H_{+,n}/h_0&=n(1+u^2)a_n/4+(1-u^2)J_n/2,\\
H_{\times,n}/h_0&=-i n u b_n/2 .
\end{aligned}
$$

谐波相互正交和载波周期平均要求有效窗口足够长，尤其要能分辨轨道频率。短窗口或接近频带下沿时，这一近似可能失效。At very low frequency or for short gates, there may be too few orbital cycles to justify cycle averaging or independent harmonic powers.

## 噪声与银河系前景 / Noise and Galactic foreground

[仪器模型及原始文献](NOISE.md)给出三套独立的光程与检验质量加速度谱，以及它们各自的 A/E 传递函数。倍率 $g_x,g_a$ 作用于幅度谱，功率中要平方。$S_c$ 采用 [Robson、Cornish 与 Liu 式 14、表 1](https://arxiv.org/pdf/1803.01944#page=5) 的 LISA 未分辨银河系双星等效应变拟合，$f$ 以 Hz 为单位。关闭时取零。

The [instrument models and primary sources](NOISE.md) specify mission-specific optical and proof-mass acceleration spectra and their A/E transfers. The factors $g_x,g_a$ scale amplitudes, so they enter the PSD squared. The optional one-sided equivalent strain foreground follows [Robson, Cornish & Liu, Eq. 14 and Table 1](https://arxiv.org/pdf/1803.01944#page=5) with frequency in Hz. It vanishes when disabled.

$$
\begin{aligned}
S_c(f)&=9\times10^{-45}f^{-7/3}\exp[-f^\alpha+\beta f\sin(\kappa f)]\,[1+\tanh(\gamma(f_k-f))],\\
S_{i,A}=S_{i,E}&=g_x^2 S_{i,\mathrm{opt}}+g_a^2 S_{i,\mathrm{acc}}+\mathcal R_i S_c.
\end{aligned}
$$

| 去源假设 / Subtraction scenario (yr) | $\alpha$ | $\beta$ | $\kappa$ | $\gamma$ | $f_k$ (mHz) |
|---:|---:|---:|---:|---:|---:|
| 0.5 | 0.133 | 243 | 482 | 917 | 2.58 |
| 1 | 0.171 | 292 | 1020 | 1680 | 2.15 |
| 2 | 0.165 | 299 | 611 | 1340 | 1.73 |
| 4 | 0.138 | −221 | 521 | 1680 | 1.13 |

表中年份描述用于分离银河系双星的任务基线，可以长于本次积分窗口。该前景在双白矮星主导频段代表未分辨源残余。这里为比较而把同一条 LISA 拟合曲线作为太极、天琴的参考，按各自响应映射到 A/E。假设平稳、各向同性，忽略星座与通道之间的前景相关性。真实银河系有方向性和周年调制，因此这里的联合收益会有系统误差。尚未为太极、天琴单独标定去源残差。

Years specify the source-removal baseline, which may exceed this analysis window. The fit represents unresolved Galactic binaries in the double-white-dwarf dominated band. For scenario comparisons it is also projected through Taiji and TianQin. This stationary isotropic proxy ignores cross-channel and inter-constellation foreground correlations, sky structure and annual modulation. Network gains can be biased. Taiji and TianQin require their own foreground calibrations.

## 定位与有效性 / Localization and validity

按[单色源方法](FORECAST.md)在 A/E 复通道上计算预期信噪比与 Fisher 矩阵，先跨星座相加。在同一谐波内所有星座共用四个线性极化振幅参数。逐谐波消去它们后，累加共享的参考频率与两个天区切向坐标的矩阵。最后消去参考频率。独立拟合各谐波振幅放宽了相互约束。固定质量与偏心率等参数则会低估更一般模型中的不确定度。

Accumulate [the A/E signal power and Fisher matrix](FORECAST.md) across instruments first. Within each harmonic the instruments share four linear polarization quadratures. Eliminate these separately for each harmonic, sum the remaining matrices for reference frequency and two tangent coordinates, then project out the common frequency. Independent harmonic quadratures relax the waveform constraints. Holding chirp mass and eccentricity fixed can understate uncertainty relative to a more general fit.

$$
\rho^2=\sum_{i,n,J}\int d_i(t)\frac{\left|\sum_P F^P_{iJ}(t,f_n)H_{P,n}(t)\right|^2}{S_{i,J}(f_n)}\,dt,\qquad
\Omega_{90}=2\pi\ln(10)\sqrt{\det\Sigma_{\rm sky}}\left(\frac{180}{\pi}\right)^2.
$$

对演化源，保持标称积分窗口不变，包含瞬时频率、幅度与轨道相位的参考频率导数。For a chirp use the nominal window without differentiating its edges. Include the transfer, Doppler and amplitude derivatives, with a midpoint phase reference.

$$
\partial_{f_0} f=r^{11/3},\quad
\partial_{f_0}\ln h=\frac{2\tau}{3 f_0(t_c-\tau)},\quad
\partial_{(2\pi f_0)}\Phi=\frac{8t_c}{3}(r-r_{\rm mid}).
$$

无观测、公共传递零点保护区、$\rho<8$、带内不足一天、矩阵退化或 90% 半长轴超过 $30^\circ$ 时，程序不报告该定位面积。这是可视化保护规则。结果没有考虑全局多峰、波形系统误差或真实数据噪声实现。

The display suppresses areas for no exposure, wholly masked transfer nulls, $\rho<8$, less than one day in band, singular information or a 90% semimajor axis above $30^\circ$. These are visualization safeguards. Global multimodality, waveform systematics and individual noise realizations are outside the model.

## 数值复核 / Numerical checks

两档精度均用三点 Gauss–Legendre 时间积分，在天琴季节窗口边缘分段。演化源还在接近带宽上限和穿过 TDI 零点处加密。预览按星座轨道周期选步长。精算全窗至少 128 个子区间，每个最长 6 小时。两者共用响应和噪声模型，差异只反映求积分辨率。

Both modes use three-point Gauss–Legendre quadrature and split at TianQin season boundaries. Chirps use extra subdivisions in the accelerating tail and near TDI nulls. Preview steps follow the constellation orbit. Full integration uses at least 128 panels over the window, each at most six hours. Comparing modes probes quadrature resolution only.

独立测试逐条计算星间链路相量，用 Simpson 积分复核演化与偏心源信噪比，用有限差分与完整矩阵求逆核验含前景的单频定位，并检验全天归一化、低信噪比遮罩与圆轨道极限。

Independent tests compare one-way link phasors and Simpson quadrature for chirping and eccentric signals, finite differences and full matrix inversion for a foreground-weighted tone, sky normalization, weak-signal masks and the circular limit.

    node tests/forecast31-model.cjs
    node tests/science32-model.cjs
