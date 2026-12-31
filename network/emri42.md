# 倾斜偏心 Kerr 轨道与波形 / Eccentric, inclined Kerr orbits and waves

[微扰通量参考 / Perturbative flux](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=bhpt&day=1461) · [顺行 / Prograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=775.25) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=775.25&x=-0.7) · [三座星座 / Network](voyage41.md) · [单星座微扰波形 / Single-constellation perturbative waveforms](https://iphysresearch.github.io/gwlab/emri/inclined.html)

选择双星视角，慢放相位。增大偏心率，比较近心点速度、远心点距离和两种偏振。将顺行改为逆行，观察方位基频的符号。初始条件改变后会从第零天重算。星图、三维轨迹、波源和各星座的瞬时读数共用坐标时。

Slow the phase playback in the binary view. Increase eccentricity and compare the speed near periapsis, the apoapsis distance and both polarizations. Reverse the orbit to see the azimuthal frequency change sign. Each new initial condition restarts the integration at day zero. The source, orbit, sky and channel readouts use the same coordinate time.

**适用范围**　适合研究轨道几何、谐波与响应，不能用作相干搜索模板。测地线基频与长期物理相位精度是两个不同的问题。下方分别报告数值复算与不同物理模型之间的差异。

**Scope**　Explore orbital geometry, harmonics and detector response. Do not use these tracks as phase-coherent search templates. The tests below separate numerical error from discrepancies between physical models.

## 参数与轨道 / Parameters and orbit

| 参数 / Quantity | 范围 / Range | 初始默认值 / Default |
|---|---|---|
| 中心与伴星质量 / Detector-frame masses | 固定 / fixed | $10^6$ and $10\,M_\odot$ |
| 光度距离 / Luminosity distance | 固定 / fixed | 800 Mpc |
| 无量纲自旋 / Dimensionless spin $a$ | 0.10–0.95 | 0.7 |
| 半通径 / Semi-latus rectum $p$ | 13–18 | 13 |
| 偏心率 / Eccentricity $e$ | 0.05–0.45 | 0.25 |
| $x=\mathrm{sgn}(L_z)\sin\theta_{\min}$ | $0.20\leq \lvert x\rvert\leq0.95$ | 0.7 |
| 有效视线倾角 / Effective viewing inclination $i$ | 固定 / fixed | 57° |

在 $G=c=M=1$ 下，转向点为 $p/(1\pm e)$。取近心点与北侧极角转向点为初始位置。联立两个径向转向条件求出能量、轴向角动量和 Carter 常数。分别对径向和极向运动做 Mino 时间积分，再按平均坐标时变化率换算三条基频。显示位置时反解坐标时的周期修正，按球坐标绘制 Boyer–Lindquist 位置。这种投影不表示可直接测得的距离或透镜成像。

With $G=c=M=1$, the turning radii are $p/(1\pm e)$. Start at periapsis and the northern polar turning point. Solve both radial turning equations for the constants of motion, integrate the separated radial and polar rates in Mino time, and divide by the mean coordinate-time rate. Recover the periodic coordinate-time corrections before embedding the Boyer–Lindquist coordinates in a spherical plotting frame. The plotted distances are coordinate quantities. See [Schmidt 2002](https://arxiv.org/abs/gr-qc/0202090) and [Fujita & Hikida 2009](https://arxiv.org/abs/0906.1420).

自定义轨道的半通径和偏心率使用轨道平均四极矩通量，固定 $x$。四年分 384 步做四阶 Runge–Kutta 积分。通过局部七次插值多项式积分得到绝对相位，切换观测窗口不会重置相位。该参数范围远离俯冲，未加入共振跃迁、自力高阶项及小天体自旋。

Custom tracks use [Peters 1964](https://doi.org/10.1103/PhysRev.136.B1224) at fixed $x$, 384 fourth-order Runge–Kutta steps over four years, and integrated local seventh-degree frequency polynomials. Window changes preserve absolute phase. These bound tracks exclude plunge, resonance jumps, higher-order self-force and secondary spin.

**微扰通量参考轨道**　仅对上表默认初始条件，浏览器可改用预先计算的视界与无穷远通量。这时 $x$ 也会演化。九个时间节点的高截断解以六组成组的 Chebyshev 系数存储，前三组为 $p,e,x$ 对归一化时间的导数，后三组为以中心天体质量归一化的三条角频率。浏览器积分后，轨道、相位、星座响应和天区都基于这条轨迹。参考通量不能外推到其他初始参数。辐射振幅仍使用下方近似。

**Reference flux track**　Only for the default initial orbit, select a precomputed perturbative evolution of all three elements including $x$. The browser integrates six Chebyshev series on $u=2t/T-1$, with $T=1461$ days. They encode $dp/du,de/du,dx/du$ and $M(\Omega_r,\Omega_\theta,\Omega_\phi)$ from the higher harmonic cutoff below. No extrapolation to different initial conditions is allowed. This option changes the trajectory and its phase evolution. The approximate amplitude prescription applies to both tracks.

## 十五条谐波 / Fifteen lines

每个频率由三条基频线性组合而成。主读数取 $2|f_\phi|$。双星视角按完整轨迹运动。波形来自一个简化的谐波模型，未直接求解 Teukolsky 辐射方程。

The eccentric envelope follows the Newtonian power weights $g(j,e)$ of [Peters & Mathews 1963](https://doi.org/10.1103/PhysRev.131.435). The following spectral split is a GWLab approximation. For context on eccentric approximate waveforms see [Barack & Cutler 2004](https://arxiv.org/abs/gr-qc/0310125).

$$
j=1,\ldots,10,\quad b=-2,\ldots,2,\quad
(m,k,n)=(\mathrm{sgn}(x)b,2-b,j-2),
\quad f_{mkn}=m f_\phi+k f_\theta+n f_r .
$$

$$
A_{mkn}=\frac{4G\mu}{c^2 D_L}\frac{1-e^2}{p}
\frac{2\sqrt{g(j,e)}}{j}
\left|d^{2}_{b,2}(\arccos |x|)\right| .
$$

初始时保留主频和其余振幅最大的 14 条，此后保持索引不变。导出字段 `retained` 是这 15 条的振幅平方和占 50 条候选线总量的比例。它不代表探测器信噪比占比。所有谐波使用同一有效偏振椭圆。倾角和偏心率较大时，截断及取向近似可能显著影响响应。

Keep the $2|f_\phi|$ carrier and the fourteen largest remaining initial amplitudes. Track these same indices throughout. The exported `retained` fraction refers to squared strain amplitudes among 50 candidate lines before noise weighting. With $\Phi_i=2\pi\int_0^t f_i\,dt$, define $\varphi=m\Phi_\phi+k\Phi_\theta+n\Phi_r+2\pi/3$ and add $\pi$ for $j=1$. These relative phases are a model convention. Use $h_+=(1+\cos^2 i)\sum A\cos\varphi/2$ and $h_\times=\cos i\sum A\sin\varphi$. All lines share one effective polarization ellipse. Instantaneous channel readouts add coherently, whereas cumulative signal power assumes resolved, mutually orthogonal lines. Short intervals or close frequencies can violate that assumption.

## 独立交叉校验 / Independent checks

1. **数值实现 / Numerical implementation**　9 组顺逆行参数各检查 10 个时刻。Python 用半长轴和偏心率作为演化变量，采用 DOP853 与 [pybhpt](https://pybhpt.readthedocs.io/en/latest/notebooks/geodesics.html) 基频独立积分，再用 [KerrGeoPy](https://arxiv.org/abs/2406.01413) 椭圆函数重建位置。共 90 组对照中，基频最大相对差为 $1.21\times10^{-13}$ 以内，三条累积相位最大绝对差小于 $2.07\times10^{-8}$ rad，坐标位置差小于 $1.15\times10^{-7} M$。这些数字只检验同一近似模型的实现。

   The independent calculation used SciPy DOP853 in semi-major axis and eccentricity, pybhpt 1.1.1 geodesic frequencies and KerrGeoPy 0.9.3 elliptic coordinates. SciPy Bessel functions and a matrix exponential independently reconstructed the line weights. Across 90 epochs the maximum error in the two-polarization vector, divided by the quadrature norm of all 50 candidate envelopes, was below $4.82\times10^{-9}$. These tests use the same flux law and spectral prescription.

2. **辐射幅度 / Radiation amplitudes**　对 9 个初始状态，另用 [Teukolsky 微扰方程](https://bhptoolkit.org/modules/Teukolsky/) 计算选定的 15 对正负频率，逐条叠加 $\ell=2$ 至 5 的复振幅。在相同的 57° 视角下，近似模型与微扰计算的均方根幅度比为 0.978–1.082。该比较排除了遗漏的模式及相位误差。

   For the selected mode pairs at the nine initial states, the proxy-to-perturbative RMS amplitude ratio was 0.978–1.082. The cosine similarity of the line-magnitude vectors ranged from 0.815 to 0.998. Neither statistic tests phase agreement, omitted harmonics or detector-weighted matches.

3. **长期漂移 / Long-term drift**　对默认顺行轨迹，独立求解 Teukolsky 模式在视界和无穷远的通量。用 $E,L_z,Q$ 的变化率演化 $p,e,x$。表中给出从第零天开始的主频累计周数差。自定义轨道的四极矩近似在四年后比高截断参考少约 139 周。参考解自身也有约 8 周的截断差异，不能当作精确物理真值。

   For the default prograde orbit, an independent first-order adiabatic integration sums horizon and infinity fluxes with [pybhpt](https://pybhpt.readthedocs.io/). The $E,L_z,Q$ fluxes evolve all three orbital elements on nine Chebyshev nodes. The truncations $(\ell_{\max},|k|_{\max},|n|_{\max})$ are $(5,7,10)$ and $(6,9,12)$. The table gives accumulated cycles of the $2|f_\phi|$ carrier after subtracting its initial phase. Even the two truncated perturbative calculations differ measurably. These offsets apply only to the listed initial orbit.

| 日数 / Days | 四极矩减高截断 / Quadrupole minus higher cutoff | 低截断减高截断 / Lower minus higher cutoff |
|---:|---:|---:|
| 30 | −0.0183 | −0.00190 |
| 90 | −0.172 | −0.0174 |
| 365.25 | −3.44 | −0.313 |
| 775.25 | −21.27 | −1.63 |
| 1461 | −139.35 | −7.88 |

实际波形误差还受近似通量、模式截断和相位约定影响。数值复算的一致性不能替代波形系统误差评估。

The implementation check uses the same approximate evolution law on both sides. For physical interpretation the flux model, mode truncation and phase convention dominate the numerical integration errors.


**参考表复核 / Reference-table checks**　浏览器复算与九节点 Python 积分在八个时刻的主频累计差最大为 $1.46\times10^{-10}$ 周。将高截断参考从九节点加密到十三节点后，八个时刻的最大相差为 0.000236 周，远小于改变谐波截断引起的差异。第 1461 天的九节点参考为 179851.118014 周，四极矩轨道为 179711.766131 周。

At eight epochs the browser and the nine-node Python calculation agreed within $1.46\times10^{-10}$ carrier cycles. Refining the higher-cutoff solution to thirteen time nodes changed the carrier phase by at most 0.000236 cycles at these epochs. The roughly 7.88-cycle difference between harmonic cutoffs is much larger. This is a sensitivity check on one system. It does not bound the phase error relative to nature.
