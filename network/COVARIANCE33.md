# 银河系前景与联合定位 / Galactic foreground and network localization

[交互实验 / Experiment](https://iphysresearch.github.io/gwlab/network/galaxy.html) · [源族 / Population](population33.md) · [协方差 / Model](covariance33.mjs) · [数值复核 / Tests](https://github.com/iphysresearch/gwlab/blob/v3.3/tests/covariance33-model.cjs)

## 这个实验测量什么 / What the experiment predicts

同一颗圆轨道双白矮星保持固定的频率、方向和应变。星座随轨道运动，每个时刻能看到的银河系前景功率和不同通道之间的相位关系也随之改变。实验对每个观测前缀累加预期信噪比平方和 Fisher 信息。三维天球上的轮廓以设定的波源为中心，表示局部高斯近似下的 90% 天区。页面不生成真实探测数据或后验样本。

A single circular binary has a fixed frequency, direction and strain. As each constellation moves, the same Galactic sky projects into different powers and phases across its channels. The experiment accumulates expected squared SNR and Fisher information through the selected time. The 90% contour on the sphere is a local Gaussian forecast centred on the injected source. The calculation produces neither detector data nor posterior samples.

| 场景 / Scenario | 使用的功率谱矩阵 / Spectral covariance |
| --- | --- |
| network | 共同的各向异性前景加独立仪器本底。Full anisotropic foreground plus independent instrument noise. |
| independent | 保留星座内 A/E 互谱，只把星座间互谱置零。Keep the A/E cross spectrum inside each constellation and drop only the inter-constellation blocks. |
| isotropic | 各通道分别加入相同的等向等效应变谱。Matches the independent isotropic approximation of the [v3.2 sky map](SCIENCE32.md). |
| clean | 只有光程和加速度噪声。Optical path and proof-mass acceleration noise only. |
| taiji, lisa, tianqin | 单独使用各自的 2 × 2 子矩阵。Single-constellation forecasts use the corresponding anisotropic 2 × 2 block. |

相关与分块假设下的信噪比可以一高一低，取决于目标信号相位与复互谱的相对关系。两个数值对应两种假设下的最优预测，不能直接用差值推断忽略相关性时的实际信噪比损失。

The ordering of the correlated and block-diagonal SNRs depends on the relative signal and foreground phases. Each is optimal under its own assumed noise model. Their difference alone does not measure the loss of a mismatched filter on actual data. See [Du, Xu & Luo, sections II and IV](https://arxiv.org/abs/2609.16477) for the network motivation and [Edlund et al.](https://arxiv.org/abs/gr-qc/0504112) for orbital modulation.

## 角分布与相位 / Angular distribution and phase

采用日心黄道坐标，时间原点与[轨道模型](METHODS.md)相同。$\hat n$ 指向源，波矢方向为 $-\hat n$。正频率用 $e^{+i\omega t}$ 表示。通道顺序为太极 A、E，LISA A、E，天琴 A、E。刚性绝热等臂假设下，使用与[单频估计](FORECAST.md)相同的有限臂长响应，保留三组星座光学链路中点的绝对日心坐标。

We use the heliocentric ecliptic frame and simulation epoch of the [orbit model](METHODS.md). Unit vector $\hat n$ points to the source, so the propagation direction is $-\hat n$. The positive-frequency convention is $e^{+i\omega t}$. We stack A and E for Taiji, LISA and TianQin in that order, using the same rigid adiabatic, equal-arm, finite-frequency response as the [monochromatic forecast](FORECAST.md).

对于顶点 $i$ 至 $j$ 的臂，取 $x=\omega L/c$、臂单位向量 $\hat u_{ij}$、中点 $\mathbf m_{ij}$ 和 $\mu=\hat n\cdot\hat u_{ij}$。去除每个星座内部的公共传递因子后，一条往返臂的响应核为

For an arm from vertex $i$ towards $j$, use the arm unit vector $\hat u_{ij}$, midpoint $\mathbf m_{ij}$, $x=\omega L/c$ and $\mu=\hat n\cdot\hat u_{ij}$. The reduced round-trip kernel is

$$
Q^P_{ij}=\frac{x}{2}\big(\hat u_{ij}^a e^P_{ab}\hat u_{ij}^b\big)
e^{i\omega\hat n\cdot\mathbf m_{ij}/c}
\left[
\operatorname{sinc}\left(\frac{x}{2}(1-\mu)\right)+e^{-ix}
\operatorname{sinc}\left(\frac{x}{2}(1+\mu)\right)
\right].
$$

$\operatorname{sinc} z=\sin z/z$。将各顶点两臂相减，再按[二代 TDI 约定](NOISE.md)组合为 A 和 E，除以对应的约化全天功率响应平方根。得到两种偏振下的复列向量 $R_P$，每个通道 $a$ 均满足

Take the two-arm difference at each vertex, apply the [second-generation TDI combinations](NOISE.md), then divide by the square root of the reduced sky response. This gives complex response columns $R_P$ with unit isotropic mean power per channel,

$$
\frac{1}{4\pi}\int\sum_{P=+,\times}|R_{aP}|^2\,d\Omega=1.
$$

通道相位采用约化基底。对每座星座，响应和数据一同除去 $-i\,e^{-ix/2}(1-e^{-2ix})(1-e^{-4ix})$。这一操作不会抹去星座分离引起的相位差，中点相位相乘仍产生 $e^{i\omega\hat n\cdot(\mathbf m-\mathbf m')/c}$。试探频率的导数保留完整传递因子相对于参考频率的变化。

Phases refer to the reduced channel basis. The same complex factor $-i\,e^{-ix/2}(1-e^{-2ix})(1-e^{-4ix})$ is divided out of signal and data for each constellation. The phase of a cross spectrum still contains $e^{i\omega\hat n\cdot(\mathbf m-\mathbf m')/c}$ from the separated midpoints. The derivative of the signal with respect to trial frequency includes the full relative transfer variation. Exported phases are in this reduced basis and must be converted before comparison with raw TDI phases.

## 前景与仪器 / Foreground and instruments

用 [CEb60 合成星系](https://doi.org/10.5281/zenodo.13872540) 中筛出的弱源构造固定角功率模板。793,798 个方向压缩为 225 个正权节点，匹配到 $\ell=14$ 的实球谐矩。详见[样本和筛选约定](population33.md)。模板描述相对方向权重，归一化后另外乘以 [Robson、Cornish 与 Liu 的拟合式 14 及表 1](https://arxiv.org/abs/1803.01944) 中的残余等效应变谱 $S_c(f)$。

A fixed angular power pattern is derived from 793,798 weak synthetic binaries in [CEb60](https://doi.org/10.5281/zenodo.13872540), compressed to 225 positive quadrature nodes matching real spherical harmonic moments through $\ell=14$. The [sample selection](population33.md) fixes relative directions only. We assign the total residual power using the [Robson, Cornish & Liu LISA fit, Eq. 14 and Table 1](https://arxiv.org/abs/1803.01944). We assume an unpolarized, incoherent superposition across directions,

$$
M_{ab}(t,f)=\sum_p w_p\sum_{P=+,\times}R_{aP}(t,f,\hat n_p)
R_{bP}^*(t,f,\hat n_p),\quad w_p\ge 0,\quad\sum_p w_p=1,
$$

$$
C(t,f)=D(f)+S_c(f)M(t,f),\qquad
D=\operatorname{diag}\big(S^{\rm inst}_a\big).
$$

$D$ 为各通道独立的单边等效应变仪器谱。$C_{ab}$ 顺序为 $\langle z_a z_b^*\rangle$。$M$ 是正半定的外积之和。星座的前景功率倍率是 $(M_{AA}+M_{EE})/2$。相干系数是 $\gamma_{ab}=C_{ab}/\sqrt{C_{aa}C_{bb}}$，星座对的曲线显示四个跨星座 A/E 组合中最大的 $|\gamma_{ab}|$。相位在相干系数为零时无定义，接近零时也不宜解读。

The diagonal $D$ holds independent one-sided instrument strain PSDs. We use $C_{ab}=\langle z_a z_b^*\rangle$. Positive angular weights make $M$ positive semidefinite. The power ratio is $(M_{AA}+M_{EE})/2$ relative to isotropic foreground power. The plotted coherence magnitude uses total noise, $|\gamma_{ab}|=|C_{ab}|/\sqrt{C_{aa}C_{bb}}$. Each pair trace shows the largest of its four cross-constellation A/E combinations. A phase is undefined at zero coherence and poorly informative at very small magnitudes. The matrix gives simultaneous values assuming all instruments are on, independently of which stations the forecast includes.

本实验固定角分布和去源年限，观测时间滑块只改变累计观测窗口及瞬时轨道。去源年限、弱源筛选及当前观测时长各有不同含义。角分布与频谱分离，未按频率、星座或窗口重新筛源。全天平均的等向基准功率归一为 1，各向异性模板的年平均响应可偏离 1。前景谱在不同星座间共用，未加入仪器间共享的技术噪声、非高斯近邻源、不同频率间的循环相关或不确定的拟合参数。

The subtraction span sets a fixed residual spectrum for the entire run. Moving the time cursor changes the observing window and orbital epoch. The weak-source selection, subtraction span and elapsed time have distinct meanings. The model separates angle from frequency and does not subtract sources anew for each detector, frequency or epoch. Unit response refers to the isotropic sky, so the annual mean response to the Galactic template may differ from one. Shared technical noise, non-Gaussian nearby sources, correlations between distinct frequencies and uncertainty in the foreground fit are omitted.

页面上的功率和相干曲线每日至少取 8 个时刻，全年 96 个定位间隔对应 2,977 个瞬时样本。瞬时采样与 Fisher 时间求积彼此独立。诊断曲线假定三座星座均开机，排期与占空比仅影响累计预测。关闭前景时，功率倍率无定义，非对角相干为零。在前景极弱的高频段，数值下溢也会产生这一结果。

The modulation and coherence plots sample at least eight times per day. With 96 localization intervals over one year, they contain 2,977 snapshots. This display grid is separate from the Fisher integration. The diagnostic curves assume all instruments operate together. Scheduling affects the cumulative forecasts. When the foreground is off or numerically vanishes far above the knee, the foreground power ratio is undefined and off-diagonal coherences are zero.

## 逐窗白化与定位 / Whitening and localization

天琴采用可选的逐季开关。一般占空比 $d_i$ 表示在排期内独立可用的概率。枚举各可用星座子集 $B$，权重 $p_B$ 为所有独立可用和不可用概率的乘积。取每个子集对应的主子矩阵 $C_B$，先按仪器谱归一化，再作复 Cholesky 分解和前代求解。离线通道不参与白化。

The optional TianQin schedule starts with one quarter on and alternates thereafter. Within the schedule, availability fractions $d_i$ are treated as independent probabilities. We sum over the simultaneous live subsets $B$, each weighted by the product $p_B$ of its live and unavailable probabilities. A principal submatrix $C_B$ is extracted **before** whitening. We scale by instrument ASD and solve via a complex Cholesky factor. This estimates expected information for unknown gaps, with the observed subset assumed known at each epoch.

$$
\rho^2(T)=\int_{t_0}^{t_0+T}\sum_B p_B\, H_B^\dagger C_B^{-1}H_B\,dt,
\qquad
\Gamma_{ij}(T)=\int_{t_0}^{t_0+T}\sum_B p_B\,
\Re\!\left[(\partial_i H_B)^\dagger C_B^{-1}\partial_j H_B\right]dt.
$$

$H_B$ 为单频信号复峰值包络，采用单边 PSD 与快速载波平均。每个时间段用三点高斯求积并在排期边界切分。标准档面板不长于 0.7 天，全精度复算不长于 0.25 天。诊断值给出 $D^{-1/2}CD^{-1/2}$ 的谱条件数上界 $1+S_c\operatorname{tr}(D^{-1}M)$。界超过 $10^8$ 时给出警告。

$H_B$ is a complex peak envelope with the fast carrier averaged using a one-sided PSD. We split at schedule boundaries and apply three-point Gaussian quadrature with panels no longer than 0.7 days, or 0.25 days for the full numerical replay. The reported condition bound $1+S_c\operatorname{tr}(D^{-1}M)$ applies to $D^{-1/2}CD^{-1/2}$ and follows from the non-negative eigenvalues of the foreground term. A bound above $10^8$ triggers a warning.

各时间段共用同一参考相位和频率坐标。累加完整的 7 × 7 信息矩阵，再边缘化两个偏振的四个实振幅分量和一个频率参数。余下两个方向坐标为黄道切平面上的东和北。设 $\Sigma$ 为这两个角坐标的协方差，90% 椭圆满足

All time segments use the same phase and frequency reference. We add the full seven-parameter information before eliminating four real polarization quadratures and a common frequency by a Schur complement. The two remaining coordinates are ecliptic east and north. With angular covariance $\Sigma$, the local 90% ellipse satisfies

$$
\Delta^\mathsf{T}\Sigma^{-1}\Delta=2\ln10,\qquad
\Omega_{90}=2\pi\ln10\sqrt{\det\Sigma}.
$$

导出的长短半轴为度，长轴角从东向北、模 $180^\circ$。面积用平方度，取切平面近似。对同一组固定参数，累计信息增加通常使椭圆收缩，计算不做单调修正。无曝光、传递零点、SNR 低于 8、经过时间不足一天、矩阵退化或长半轴大于 30° 时不显示定位面积。

Both semi-axes are in degrees. The major-axis angle runs from east towards north modulo $180^\circ$. The area is a tangent-plane quantity in square degrees. No monotonic clipping is applied. An absent exposure, transfer null, SNR below 8, elapsed time below one day, degenerate Fisher matrix or semi-major axis over 30° suppresses the area. The method omits secondary sky modes and does not fit binary frequency evolution or distance.

## 验证 / Validation

- [离线测试 / Offline tests](https://github.com/iphysresearch/gwlab/blob/v3.3/tests/covariance33-model.cjs) 使用另一套单程链路、12 × 12 实协方差求逆、七参数有限差分和 Simpson 积分。Its five-direction anisotropic fixture checks reduced complex coherence, SNR, area and major-axis angle against independent one-way phasors, a real covariance inverse, finite differences of physical binary parameters and Simpson quadrature.
- 角求积抽查覆盖 0.5 至 6 mHz 的 10 个频点、5 个轨道时刻和一年残余谱。比较原始弱源与压缩节点，六通道总噪声复相干的最大绝对差为 $4.68\times10^{-5}$。The angular spot check compares 225 nodes to the direct sum over 793,798 weak directions at ten frequencies from 0.5 to 6 mHz and five epochs with the one-year fit. The maximum absolute complex coherence discrepancy was $4.68\times10^{-5}$.
- 44 个频率和观测时段组合、1,386 个非零前缀中，标准档与加密求积的联合 SNR 和面积最大相对差分别为 $1.81\times10^{-7}$ 和 $1.13\times10^{-7}$。Across 44 frequency and schedule combinations and 1,386 nonzero cumulative windows, coarse and fine quadrature agreed on every localization status. The maximum relative discrepancies in network SNR and area were below $1.81\times10^{-7}$ and $1.13\times10^{-7}$, respectively. Numerical checks on fixed assumptions do not measure astrophysical systematics or guarantee accuracy at other parameters.
