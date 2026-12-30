# 联合观测预报 / Network forecasts

[工作区 / Workspace](https://iphysresearch.github.io/gwlab/network/) · [轨道和链路 / Orbits and links](METHODS.md) · [噪声 / Noise](NOISE.md) · [计算 / Code](forecast.mjs) · [复核 / Test](https://github.com/iphysresearch/gwlab/blob/v3.1/tests/forecast31-model.cjs)

## 如何解读

三座星座共用黄道坐标、模拟时钟和一颗圆轨道单色双星。这里的信噪比（SNR）是已知注入信号在所选观测计划下的**预期最优值**。计算使用 A、E 两个通道和各自的单边分数频率噪声功率谱密度。独立仪器与通道的信噪比按平方和合并。T 通道、高频率下的额外信息、银河系混淆前景和仪器间相关噪声均未计入。灵敏度图展示天空平均量，定向波源的预测另按该源的真实方向投影。

- **时间**　从观测窗口开始累计。游标对应当时的累计 SNR，汇总表给出整个窗口的结果。起止时刻和相位均采用模拟时间。改变初相位会移动时域波形，周期平均 SNR 不变。
- **可用率**　每座星座的有效在线比例在其观测窗口内均匀加权，近似随机、短暂的中断。开启天琴日历后，模拟年的第 1、3 季度开机，第 2、4 季度停机，再乘以窗口内可用率。每季 365.25/4 天，起始相位为演示约定。长间断使轨道调制信息发生变化，即使有效天数相同，定位也可能不同。网络的有效星座·天是已勾选星座的计划有效时长之和，允许超过日历天数。
- **天区**　图中椭圆以注入方向为中心，采用黄道局部切平面。拟合同时允许两种偏振的四个实振幅分量及波频改变。联合时这些参数在多星座之间共享，先合并完整 Fisher 信息，再投影掉五个辅助参数。局部 90% 面积对应二维高斯近似，无法表示多峰、镜像天区或盲搜索的误警率。此处未生成随机数据或进行贝叶斯后验采样。
- **可用性**　可用率为零、没有开窗或位于传递零点排除带时，该仪器不贡献联合信息。传递零点处 SNR 留空，观测时长仍由计划决定。至少一座可用时，仅对实际参与的星座合成网络结果。SNR 低于 8、信息矩阵退化或半长轴超过 30° 时隐藏椭圆。8 和 30° 是展示约定，无法据此宣称统计检出或覆盖率。
- **模型限制**　时域响应沿运动端点逐段计算光行时。联合预报采用刚性慢变近似，在每个积分时刻冻结构型，保留有限臂长、天线图和周年多普勒调制。积分对快速载波取周期平均，以中心频率处的噪声谱近似各边带。天琴在低频时的星座转动、观测周期过少、靠近传递零点、短窗口及过宽定位都会降低精度。

## Reading the result

All instruments see the same monochromatic circular binary and share one heliocentric ecliptic frame and simulation clock. SNR means the **expected optimal matched-filter SNR** of this injection. A and E use the one-sided fractional-frequency PSD of the instrument. We assume independent channels and instruments and omit T, foreground confusion and correlated noise. The sensitivity graph is sky averaged. The forecast uses the directional response of this source.

The cursor follows accumulated SNR within the chosen observation window. The table gives the end-of-window value. A uniform live fraction represents short, statistically distributed outages. The optional TianQin calendar also removes the second and fourth quarters of a 365.25-day simulation year, before applying that fraction. Its phase is illustrative. A long gap changes the orbital information even at the same total live time. The network reports scheduled detector-days summed over the selected missions, including any dropped at transfer nulls.

The 90% contours are local tangent-plane Gaussian forecasts at the injected sky position. They cannot represent distant modes or mirror solutions. No detector data, posterior samples or search false-alarm statistic enter the calculation. The model assumes a narrow spectral line, no frequency drift, and many carrier cycles with slowly varying geometry. The time-series panel instead propagates the optical paths with moving endpoints. Expect differences for the rapidly rotating TianQin at low frequency, near transfer zeros and for short runs.

## 模型 / Calculation

Use the conventions in [the response notes](METHODS.md). The positive-frequency phase convention is $e^{i\omega t}$, with $\omega=2\pi f$. Set $x=\omega L/c$, $D=e^{-ix}$, and let $\hat s$ point to the source. In the [rigid adiabatic approximation](https://arxiv.org/abs/gr-qc/0311069) evaluate the spacecraft positions at the integration time. For a round trip from a Michelson vertex, denote the outward unit arm by $u$ and its spatial midpoint by $m$. Put $d=u\cdot\hat s$, $P=(u\cdot p)^2-(u\cdot q)^2$, $C=2(u\cdot p)(u\cdot q)$, and $\operatorname{sinc} z=\sin z/z$. The delayed outgoing and returning links give the following contribution to the second-generation difference.

$$
B = \frac{-i x}{2}(1-D^2)(1-D^4)e^{i\omega \hat s\cdot m/c-ix/2}
\left[\operatorname{sinc}\frac{x(1-d)}{2}+D\operatorname{sinc}\frac{x(1+d)}{2}\right]
\left[P\frac{1+\cos^2\iota}{2}-i C\cos\iota\right] h_0.
$$

The ABBA and BAAB path difference produces the common polynomial $(1-D^2)(1-D^4)$ under equal-arm delays. Subtract the other round trip at each vertex and rotate XYZ into A and E. The corresponding **squared** polynomial cancels against the same factor in the channel PSD. Retain the derivative of the complete transfer function in the frequency column. We exclude $x>1$ with $|\sin 2x|<10^{-3}$ from directional weighting. The smooth sky-equivalent ASD can still be plotted in that region.

Let $H_{iI}$ denote a complex peak envelope for constellation $i$ and channel $I$. Let $g_i$ be the live fraction times the observing-window indicator. The real carrier has mean square $|H|^2/2$. This factor of two cancels the factor of two from the one-sided noise convention.

$$
\rho^2(t)=\sum_{i,I=A,E}\int_{t_0}^{t} g_i(t')\frac{|H_{iI}(t')|^2}{S_{iI}(f)}\,dt',
\qquad
\Gamma_{ab}=\sum_{i,I=A,E}\int g_i(t)\frac{\Re[(\partial_a H_{iI})^*\partial_b H_{iI}]}{S_{iI}(f)}\,dt.
$$

Detector-specific quantities are computed before combining instruments. Every interval spans at most six hours, with at least 128 intervals and exact splits at the seasonal boundaries. Three-point Gauss integration samples each interval. Interpolation between samples acts on squared SNR.

The seven columns are the real and imaginary amplitudes of both linear polarizations, a frequency increment $\delta\omega\,T$ referenced to mid-observation, and east and north offsets in radians. The frequency derivative includes the carrier term $i(t-t_{\rm mid})/T$, the positional phase and the arm response. The sky derivatives parallel transport the polarization basis, avoiding coordinate singularities at the poles. Four linear amplitudes avoid the face-on inclination and phase singularity of binary angles. As in a local linear-amplitude fit, we impose no inclination prior. See [Cutler](https://arxiv.org/abs/gr-qc/9703068) for Doppler and antenna information and [Crowder & Cornish](https://arxiv.org/abs/astro-ph/0611546) for the monochromatic amplitude parameterization.

Sum the information matrices of the participating detectors. Eliminate the first five columns by a Schur complement, with diagonal rescaling for conditioning. The inverse of the remaining two-dimensional information is the local covariance $\Sigma$. The major and minor semiaxes are $\sqrt{2\ln(10)\,\lambda_j(\Sigma)}$. With axes in degrees, area is $\pi a b$ in square degrees. The reported angle runs from ecliptic east towards north modulo 180°. This is a local Gaussian projection, conditional on the noise and signal models. It does not measure sky coverage.

| 状态 / Status | Interpretation |
| --- | --- |
| ok | Resolved local ellipse |
| off | Zero live time, zero contribution |
| null | Scheduled live time at a transfer null, SNR withheld |
| weak | SNR below the display threshold of 8 |
| singular | Degenerate information, including normalized pivots or a residual eigenvalue ratio at or below $10^{-10}$ |
| broad | Major semiaxis exceeds the 30° local-display limit |

The SNR and width cutoffs are visualization choices. The nominal observing pattern is discussed in [Fundamental physics and cosmology with TianQin](https://arxiv.org/abs/2502.20138). Orbit, TDI and PSD references are in the [response](METHODS.md) and [noise](NOISE.md) notes.

## 复核 / Reproduction

Run `node tests/forecast31-model.cjs` at the repository root. The test independently constructs one-way phasors, expands the delayed optical paths, uses central differences in seven physical binary parameters, integrates with Simpson quadrature and inverts the full information matrix. It compares total SNR and all three independent sky covariance components. The two implementations share the analytic orbits, PSDs and physical assumptions. Agreement tests implementation consistency, not mission accuracy.
