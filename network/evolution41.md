# 四类波源的长期演化 / Long-term source evolution

> v4.5 默认采用[自适应长期预测](mission45.md)。本文的固定 15 条包络预测保留为对照。
> [Adaptive forecasts](mission45.md) are the default in v4.5. The fixed 15-mode forecast remains available as a control.

[打开联合观测 / Open the simulation](https://iphysresearch.github.io/gwlab/network/voyage41.html) · [全天区定位 / Sky map](sky41.md) · [轨道与链路 / Orbits](METHODS.md) · [仪器噪声 / Noise](NOISE.md)

第 0 天是共同的模型起点。切换观测年限只截短数据，不会把并合时刻提前。三座星座使用同一条本征频率与相位轨迹。下面只有 SDSS J0651 的输入来自已识别的电磁对应体。所有应变和 TDI 数据均为模拟。

The elapsed clock starts at one common epoch. Shorter observations truncate the track without moving the merger. Every constellation uses the same intrinsic frequency and phase evolution. Only SDSS J0651 uses parameters from an identified electromagnetic counterpart. All displayed strain and TDI data are simulated.

| 波源 / Source | 探测器系质量 / Detector-frame masses ($M_{\odot}$) | 距离 / Distance | 模型终点 / End of model |
|---|---:|---:|---|
| SDSS J0651 | 0.247 + 0.490 | 958 pc | 4 年 / 4 yr |
| 超大质量双黑洞 / Massive binary | 10⁶ + 10⁶ | 8 Gpc | 合并与阻尼振铃 / Merger and damped ringdown |
| 极端质量比旋近 / EMRI | 10⁶ + 10 | 800 Mpc | 顺行 Kerr ISCO / Prograde Kerr ISCO |
| 恒星级双黑洞 / Stellar binary | 36 + 29 | 220 Mpc | 10 Hz 至 ISCO / Ground band through ISCO |

## 怎样比较 / What to try

- **验证双星**　从 2.6136734 mHz 开始，四年频率只增加约 3.32 nHz。将时间移到第 120 天，隔季观测的天琴保留第一季累计信噪比。轨道周期 765.206543 s、质量、倾角 86.9°、天区和距离采用 [Kupfer et al. 2024，表 1–2](https://arxiv.org/abs/2302.12719) 的中心值。距离误差约 370 pc，本页未传播该误差。偏振角和初相位取零。坐标变换与[原始选表说明](population33.md)一致，数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 重新整理。
- **Verification binary**　The 765.206543 s orbital period implies a starting GW frequency of 2.6136734 mHz. Look for about 3.32 nHz of drift over four years. We use central electromagnetic values from the linked tables, with the sky converted to ecliptic coordinates. We fix inclination at 86.9°, polarization and initial phase at zero, and omit the 370 pc distance uncertainty.
- **超大质量双黑洞**　跳到第 1460 天，然后查看最后数十分钟。第 1460.9 天达到 Schwarzschild 最内稳定圆轨道（ISCO），经过约 985 s 的平滑过渡进入振铃。最后阶段的能量、定位面积与信噪比对过渡模型非常敏感。
- **Massive binary**　Jump to day 1460 and inspect the last few minutes. A 985 s interpolation follows the Schwarzschild ISCO at day 1460.9. The assumed merger affects the accumulated power and inferred sky area substantially.
- **极端质量比旋近**　中心黑洞无量纲自旋为 0.7。轨道从约 10.97 个引力半径缩至 3.39，波频从 1.75 mHz 增至 9.30 mHz。第 1460.9 天到达 ISCO 后停止信号计算。此后保留最后的轨道读数。
- **EMRI**　Follow the dominant harmonic from 1.75 to 9.30 mHz for a prograde circular equatorial orbit around a Kerr black hole with dimensionless spin 0.7. The track stops at the ISCO on day 1460.9. No plunge radiation is modeled.
- **多频带恒星级双黑洞**　观察从 17.21 mHz 到 0.1 Hz 的空间段。第 1447.5134 天离开本页空间分析频带，约 13.39 天后到达 10 Hz，再经历约 5.34 s 到达 Schwarzschild ISCO。地面段只给出同一模拟源的轨迹。此处没有将该源与某次 GWOSC 事件关联。参见 [Sesana 2016](https://arxiv.org/abs/1602.06951)。
- **Multiband binary**　Follow a synthetic stellar binary from 17.21 mHz to the 0.1 Hz analysis cutoff. Its modeled 10 Hz crossing follows about 13.39 days later. Only the source track continues in the gap and ground band. No ground SNR or association with a measured event is implied.

## 频率、振幅与相位 / Track conventions

用 $T_M=GM/c^3$ 和 $T_{\mathcal M}=G\mathcal M/c^3$ 表示质量的秒数。常规旋近采用圆轨道最低阶辐射反作用和主导四极矩。引力波周期数包含初相位。轨道角为波相位的一半。距离是给定的光度距离，不再根据距离对探测器系质量做红移修正。

The circular inspiral uses leading radiation reaction with detector-frame masses expressed in seconds and the supplied luminosity distance. The phase counter includes the initial phase. The displayed orbit uses half the GW phase. We evaluate cycle differences with stable logarithmic forms to retain slow chirps. See [LIGO and Virgo, The basic physics of the binary black hole merger GW150914](https://dcc.ligo.org/public/0126/P1600161/016/BBHBasicsANDPFullAuth.pdf).

$$
t_c-t=\frac{5}{256} T_{\mathcal M}^{-5/3}(\pi f)^{-8/3},\quad
h_0=\frac{4 c T_{\mathcal M}^{5/3}(\pi f)^{2/3}}{D_L},\quad
N(t)=N_0+\int_0^t f(t')\,dt'.
$$

**并合示意 / Merger bridge**　从 ISCO 开始令 $u$ 在 $100T_M$ 内从 0 增至 1，用 $3u^2-2u^3$ 插值频率，振幅平滑增至 ISCO 值的 1.4 倍。示意残余质量取 $0.952M$，自旋取 0.686。振铃采用 [Berti, Cardoso & Will，表 VIII](https://arxiv.org/pdf/gr-qc/0512160#page=41) 的 (2,2,0) 模拟合，8 个振幅衰减时间后截断。插值和半径收缩仅供图示。不可用作数值相对论波形或校准 IMR 模板。

A cubic smoothstep over $100T_M$ joins the ISCO and the (2,2,0) quasinormal frequency. We choose an illustrative peak strain 1.4 times its ISCO value, remnant mass $0.952M$ and spin 0.686. The linked fit gives the mode frequency and quality factor $Q$. The damped sinusoid lasts eight amplitude decay times $Q/(\pi f)$. The bridge and the displayed separation have no numerical-relativity calibration.

**Kerr 轨道 / Kerr orbit**　以中心黑洞为质量单位，采用 [Kerr 赤道圆测地线关系](https://ntrs.nasa.gov/api/citations/20240003222/downloads/bhpwave_article.pdf#page=3)，以半径为自变量积分时间和周期数。辐射通量采用最低阶近似，只保留主导谐波。未计入自力、高阶通量、偏心率和倾角演化。长时相位仅在该模型内连续。

For a circular equatorial Kerr geodesic we integrate lookback time and cycles in Boyer–Lindquist radius $r$ measured in central gravitational radii. This avoids a divergent radial velocity at the ISCO. Only the dominant harmonic and leading flux are retained. Phase continuity within this prescription does not guarantee accurate long-duration EMRI phasing. Self-force corrections, higher-order fluxes, eccentricity and orbital tilt evolution are omitted. See [Barack & Cutler 2004](https://arxiv.org/abs/gr-qc/0310125) for more general approximate models.

$$
v=1/r,\quad \omega=(r^{3/2}+a)^{-1},\quad
E=\frac{1-2v+av^{3/2}}{\sqrt{1-3v+2av^{3/2}}},\quad
f=\frac{\omega}{\pi T_M},\quad
\frac{d t_{\mathrm{left}}}{dr}=\frac{T_M (dE/dr)}{(32/5)(\mu/M)\omega^{10/3}}.
$$

## 探测器 / Detector response

A/E 是第二代 TDI 的有符号分数频率。每个时刻使用解析星座位置、有限臂传递函数和日心多普勒相位。刚性绝热近似在每段光行时内冻结轨道和载频，末段快速啁啾时可能失准。当前短波形在每个采样时刻重新计算载频、相位和响应。相位零点按日心时标统一。

The signed second-generation TDI A/E fractional-frequency samples use the same trajectory and clock as the accumulated forecast. Each sample uses a local rigid-adiabatic finite-arm transfer function and a barycentric Doppler phase. The detector geometry and frequency are frozen within each light path. Rapid chirps can violate this approximation, particularly over the Sun–constellation delay. These displays do not implement a fully retarded broadband merger response.

采用周期平均的复数响应和单边功率谱累积信噪比。默认太极与 LISA 的占空比分别为 80% 和 75%，天琴第一、三季度连续观测。天琴关窗或波源离开频带后，时域读数留空，积分保留。有效天数按星座相加。固定混淆前景依 [Robson et al. 2019](https://arxiv.org/abs/1803.01944) 的 LISA 拟合计算，低于 0.1 mHz 按 $f^{-7/3}$ 外推。

With one-sided noise spectra we integrate the cycle-averaged squared complex response. Common TDI zeros are treated by their continuous signal-to-noise limit. Independent instruments contribute in quadrature. Default duty factors are 80% for Taiji and 75% for LISA. TianQin observes quarters one and three. Effective detector-days add across live instruments. The optional fixed LISA foreground fit has a low-frequency $f^{-7/3}$ extension below 0.1 mHz.

$$
\rho^2=\sum_d\int W_d(t)\frac{|A_d|^2+|E_d|^2}{S_{AE,d}(f(t))}\,dt.
$$

局部 Fisher 椭圆消去四个共享偏振振幅分量和一个自由相位斜率。质量、距离和轨迹固定。信噪比小于 8、半长轴超过 30° 或矩阵退化时隐藏椭圆。[全天区地图](sky41.md)另有条件假设。两者的面积不宜直接视为相同的后验量。

The local Fisher ellipse removes four common polarization quadratures and a linear phase drift, holding the evolutionary track fixed. It is hidden for SNR below 8, a semimajor axis over 30° or singular information. The all-sky map has separate conditioning assumptions. Neither quantity measures real posterior coverage.

## 复核 / Checks

默认积分按 6 小时分段，观测窗口和演化阶段精确分割，末段按距离转折的剩余时间加密。每段使用三点 Gauss 求积。独立复核另用 0.41 天和五点 Gauss 求积、复数时延多项式及 Kerr 能量的复步长导数，比较四种波源的三座星座累计 SNR 及第 775.25 天的瞬时读数。

The engine tests compare six-hour and one-hour panels with smaller panels near transitions. The independent NumPy/SciPy calculation uses five-point quadrature, complex delay polynomials and a complex-step radial energy derivative. It checks the four-year instrument SNRs and the day 775.25 readouts against the implementation. This tests numerical consistency within the specified model.
