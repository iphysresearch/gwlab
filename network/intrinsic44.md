# Kerr 轨道与天区联合推断 / Joint inference of a Kerr orbit and sky position

[内侧顺行 / Inner](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&intrinsic=1#intrinsic44) · [外侧顺行 / Outer](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=outer&intrinsic=1#intrinsic44) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=retro&intrinsic=1#intrinsic44)

## 先试一次 / Try it

保持注入种子不变，先看 $p_0$ 和 $e_0$ 的联合散点，再将噪声从 1 倍改为 2 倍。切换到天区投影，观察多峰和参数相关。最后再揭示注入值。相同种子固定了参数抽样和标准正态噪声。加倍噪声仅改变噪声尺度。切换初始轨道会更换先验并重新生成观测。导出时如果仍隐藏真值，JSON 会省略注入向量，但保留可复现的随机种子。这是演示用的盲推断，不保密。

Keep the injection seed fixed. Compare the joint $p_0,e_0$ draws before and after doubling the noise. Switch to the sky projection and check for modes. Reveal the injection last. The same seed reuses both the parameter draw and standard normals. Changing orbit changes the prior and generates new measurements. Hidden injections are omitted from JSON exports. The seed remains available for reproducibility, so this is a blind inference exercise with no secrecy guarantee.

**独立合成实验。** 本节只读取上方选定的初始轨道根数和自旋。注入从先验内随机抽取，位置通常不同于上方的波源。观测只覆盖 12 小时，固定质量、自旋、偏振椭率，忽略长期轨道演化。未使用上方的四年相位、Teukolsky 波形、用户观测计划或实测应变。主星图继续显示给定轨迹的[条件天区预测](sky42.md)。本节也不估算发现显著性。

**Separate synthetic experiment.** Only the initial orbital elements and spin enter from the selected preset. The injected sky usually differs from the source above. The 12-hour observation holds masses, spin and ellipticity fixed and ignores secular evolution. It does not consume the four-year phase, Teukolsky waveform, observing plan or measured strain. The main sky map retains its [fixed-track forecast](sky42.md). This experiment cannot quantify detection significance.

## 模型与先验 / Model and priors

中央黑洞探测器系质量 $10^6 M_\odot$，设 $T_M=GM/c^3=4.9254909476412675$ s。初始轨道选定自旋和顺逆行支。对 $p_0$（以 $M$ 为单位的半通径）、$e_0$、$|x_0|$（轨道倾角余弦的绝对值）以当前值为中心取独立均匀分布，半宽分别为 0.16、0.018、0.11。分别与 [13,18]、[0.05,0.45]、[0.2,0.95] 取交集后再归一化，边界处不对称。黄经 $\lambda$ 与 $\sin\beta$ 独立均匀，天区先验各向同性。归一化复振幅 $C$ 的实部和虚部独立服从标准正态分布。

The detector-frame central mass is $10^6 M_\odot$. Spin and sense of motion are fixed. Independent uniform intervals for semi-latus rectum $p_0$ in units of $M$, eccentricity $e_0$ and absolute inclination parameter $|x_0|$ have half-widths 0.16, 0.018 and 0.11 around the selected initial values. Intersect with [13,18], [0.05,0.45] and [0.2,0.95], respectively, and renormalize. These priors can be one-sided at a boundary. The sky prior is uniform in ecliptic longitude and sine latitude. The normalized complex amplitude $C$ has independent real and imaginary standard-normal components.

用 [Kerr 测地线](emri42.md) 的三个基频构造合成频率读数 $\hat{\boldsymbol f}$。假定它们由另一个独立的频谱测量提供，已识别谐波编号，使用方位基频绝对值。$s=1$ 或 $2$ 为噪声倍率。这些标准差是实验设定，没有从峰宽或仪器模型反推。

A hypothetical independent spectral measurement provides three noisy fundamental frequencies with known mode identification. The azimuthal frequency uses its absolute value. For noise scale $s=1$ or $2$, the assigned errors are experimental settings, independent of the A/E noise. They are not estimates derived from instrumental sensitivity.

$$
\boldsymbol f=\frac{(\Omega_r,\Omega_\theta,|\Omega_\phi|)}{2\pi T_M},\qquad
\hat{\boldsymbol f}\sim\mathcal N(\boldsymbol f,\sigma_f^2 I_3),\quad \sigma_f=2.5s~\mu\mathrm{Hz}.
$$

在 $t=0,43200$ s 对太极、LISA、天琴各取一次复数 A/E 快照，共 12 个复数。假定三座星座在这两个时刻都有数据。用候选初值计算载频 $f_c=2|f_\phi|$。$\bar f_c$ 为所选初值的载频。$R_+,R_\times$ 是去掉公共延迟多项式因子的约化等臂响应，采用六条有向臂、有限臂长和日心位置。取北、东为偏振基，$\iota=57^\circ$。1.65 为无量纲合成增益，所有星座共用。振幅不对应光度距离。

Take one complex A/E snapshot per constellation at 0 and 43,200 s. All three arrays are active at both epochs, giving 12 complex values. The trial carrier is $f_c=2|f_\phi|$. The demodulation frequency $\bar f_c$ is its value at the selected initial elements. $R_+,R_\times$ are reduced equal-arm responses with the common delay polynomial divided out. They use six directed links, finite arm length, heliocentric positions and north/east polarization axes. The fixed ellipticity uses $\iota=57^\circ$. The gain 1.65 is dimensionless and identical for all three arrays. The amplitude has no distance calibration.

$$
h_j=1.65\left(\frac{1+\cos^2\iota}{2}R_{+,j}-i\cos\iota\, R_{\times,j}\right)
e^{2\pi i(f_c-\bar f_c)t_j},\qquad y_j=C h_j+n_j .
$$

独立实部和虚部噪声方差均为 $s^2$。记 $a=1+h^\dagger h/s^2$ 和 $b=h^\dagger y/s^2$。对 $C$ 解析积分后，忽略与参数无关的常数得到下式。保留对数行列式项。每个五维点再从条件正态分布抽取 $C$ 的两分量，均值为 $b/a$ 的对应分量，方差均为 $1/a$。

The real and imaginary noise components are independent with variance $s^2$. Write $a=1+h^\dagger h/s^2$ and $b=h^\dagger y/s^2$. Integrating out $C$ gives the following log likelihood up to an additive constant. The determinant term is retained. For each five-dimensional draw sample the two conditional Gaussian quadratures with complex mean $b/a$ and variance $1/a$ per component.

$$
\log\mathcal L_\mathrm{marg}=
 -\frac{\|\hat{\boldsymbol f}-\boldsymbol f\|^2}{2\sigma_f^2}
 +\frac{|b|^2}{2a}-\log a .
$$

## 数值算法 / Computation

分层重要性抽样在三维轨道格和二维等立体角格上构造分段常数提议。只在构造提议时用中心载频近似天线传递函数，按载频偏移分箱，并混入 2% 的均匀轨道和条件天区提议。格内连续抽样后，逐点重算测地线基频、当前载频处的天线响应和边缘似然。用目标密度与实际提议密度之比归一化。求解器随机种子 440071 与注入种子分开。若有效样本量低于总数的 8% 或单点权重超过 4%，从 4096 点加密到 8192 点，保留初次诊断。仍不足时隐藏区间。高 ESS 无法排除遗漏远处后验模态的可能。

Stratified importance sampling uses a histogram proposal on three orbital coordinates and a conditional equal-solid-angle sky grid. The nominal antenna transfer and binned detunings are used only to build this proposal. Each stage includes a 2% uniform component. Draw continuously inside each cell, reevaluate the geodesic frequencies, transfer at the trial frequency and marginal likelihood, then normalize using the actual proposal density. The solver seed 440071 is independent of injection seeds. If weight ESS falls below 8% of the draw count or a single weight exceeds 4%, repeat at higher resolution with 8192 instead of 4096 draws and retain the first diagnostics. Intervals are hidden if refinement is insufficient. ESS does not rule out missed distant modes.

图中点按后验权重进行系统重采样，表中用全部加权样本求分位数。黄经的等尾区间采用 $[0^\circ,360^\circ)$ 分支，跨零时可能变宽。导出样本各列由 JSON 的 columns 字段标出，频率读数以微赫兹为单位。低 ESS 导出只用于诊断。

The plot uses systematic resampling. Quantiles use the full weighted draws. Longitude equal-tail intervals use the $[0^\circ,360^\circ)$ branch and can widen across the seam. Exported rows follow the JSON columns field. Frequency summaries are in microhertz. Low-ESS exports are diagnostic only.

## 独立校准 / Independent calibration

每行 512 次独立的先验预测注入。Python 使用 pybhpt 的基频和 NumPy 六条有向臂模型生成数据。星座坐标来自同一轨道表。单独的 Node 进程只接收先验、含噪测量和求解器种子。回传样本后，按真值处的边缘似然对样本进行最高密度排序。采用 $dp\,de\,dx\,d\lambda\,d\sin\beta$ 测度。没有按可探测性或抽样状态剔除试验。下表为五维联合区域的覆盖率，方括号内为 95% Wilson 区间。

Each row contains 512 independent prior-predictive injections. Python generated observations with pybhpt frequencies and a six-link NumPy response using shared spacecraft positions. The separate Node inference process received only priors, noisy measurements and the solver seed. After inference the external scorer ranked each truth by the posterior mass above its marginalized likelihood in $dp\,de\,dx\,d\lambda\,d\sin\beta$. No trial was discarded by detectability or sampling status. The table reports coverage of five-dimensional highest-density regions with 95% Wilson intervals.

| 轨道 / Orbit | 噪声 / Noise | 种子 / Seed | 50% | 90% | 加密次数 / Retries |
|---|---:|---:|---:|---:|---:|
| 内侧顺行 / Inner | 1 | 449013 | 48.24% [43.94, 52.57] | 89.06% [86.06, 91.48] | 6 |
| 外侧顺行 / Outer | 1 | 450013 | 54.10% [49.77, 58.37] | 91.41% [88.66, 93.54] | 7 |
| 逆行 / Retrograde | 1 | 451013 | 53.52% [49.19, 57.79] | 89.84% [86.92, 92.17] | 1 |
| 内侧顺行 / Inner | 2 | 452013 | 50.00% [45.69, 54.31] | 88.67% [85.63, 91.13] | 0 |

各组的 90% 单参数等尾区间包含真值的次数如下。每列分母均为 512。全部 2048 次在至多一次加密后通过权重诊断。独立 QR 分解复算 4096 个点，边缘对数似然的最大绝对差小于 $2.6\times10^{-10}$。该校准仅检验上述简化数据生成模型。

Marginal 90% equal-tail inclusion counts follow, each out of 512. All 2048 runs passed weight diagnostics after at most one refinement. Independent augmented QR checks at 4096 points found a maximum absolute log-likelihood difference below $2.6\times10^{-10}$. Calibration applies only to this reduced data model.

| 轨道 / Orbit | $p_0$ | $e_0$ | $x_0$ | $\lambda$ | $\beta$ | Re C | Im C |
|---|---:|---:|---:|---:|---:|---:|---:|
| 内侧 / Inner |451|448|462|449|468|454|465|
| 外侧 / Outer |462|464|463|471|459|461|457|
| 逆行 / Retrograde |451|452|461|470|456|455|454|
| 内侧双倍噪声 / Inner 2× |456|454|456|453|457|467|453|

## 参考资料 / References

- [Fujita & Hikida, 2009](https://arxiv.org/abs/0906.1420) · Kerr 基频 / geodesic frequencies.
- [pybhpt 1.1.1](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html) · 独立基频计算 / independent frequencies.
- [Cornish & Rubbo, 2003](https://arxiv.org/abs/gr-qc/0209033) · 运动空间干涉仪响应 / moving interferometer response. [GWLab 约定 / Conventions](sky42.md).
- [Prix & Krishnan, 2009](https://arxiv.org/abs/0907.2569) · 振幅边缘化的背景 / background on amplitude marginalization. The Gaussian prior and reduced observations here are GWLab choices.
- [Talts et al., 2018](https://arxiv.org/abs/1804.06788) · 先验预测校准 / simulation-based calibration.
