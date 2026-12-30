# 三星座联合观测 / Three-constellation observation

[联合工作区 / Workspace](./) · [模型 / Model](model.mjs) · [图表与 CSV / Plots and CSV](analysis.mjs)

## v3.1 联合探测 / Network forecast

同一波源、轨道和时钟驱动两个计算。逐时读出使用下文的运动臂延迟。联合探测使用[仪器噪声与灵敏度](NOISE.md)和[慢变等臂 A/E 近似](FORECAST.md)，对观测窗口内的响应积分。天琴低频端与 TDI 零点附近须注意两种响应的差异。

Both calculations share one binary, orbit model and clock. The time traces use the moving-arm delays below. The forecast integrates a [slowly varying equal-arm A/E response](FORECAST.md) over the schedule with [instrumental noise](NOISE.md). Check the approximation near TDI nulls and at low frequencies for TianQin.

## 口径与边界

三座星座使用同一个日心黄道参考系和接收时刻。模拟第 0 天，地球位于黄道正 x 轴。时钟以秒计，原点没有指定 UTC。规定的年长为 365.25 天。下表是解析设计构型。相位零点和航天器编号是本实验的约定。轨道没有使用任务飞行星历，不涉及实测仪器数据。

| 星座 / Constellation | 星座中心 / Guiding centre | 同时臂长 / Equal-time arm | 几何 / Geometry |
|---|---|---|---|
| 太极 / Taiji | 超前地球 / leads Earth 20° | 3,000,000 km | 平面倾角 / tilt 60° |
| LISA | 滞后地球 / trails Earth 20° | 2,500,000 km | 平面倾角 / tilt 60° |
| 天琴 / TianQin | 地心 / geocentre | √3 × 100,000 km | 指向 / points to RX J0806.3+1527 |

- 取圆轨道地球和一阶日心旋转三角形。天琴的三个航天器在固定指向的平面内绕地球做圆周运动，周期约 3.64248 天。平面法线的黄经为 120.5°，黄纬为 −4.7°。未计入轨道偏心修正、摄动、站位保持和观测占空比。构型见 [Omiya & Seto](https://arxiv.org/abs/2010.00771)、[Cornish & Rubbo](https://arxiv.org/abs/gr-qc/0209011)、[Hu et al.](https://arxiv.org/abs/1803.03368)。解析星历的限制见 [Katz et al.](https://arxiv.org/abs/2204.06633)。
- 波源为圆轨道单频双星，频率指观测到的引力波频率。波源角位置指向天体，传播方向与之相反。中心到达时差是同一波面通过星座中心的时刻减去通过日心的时刻。正值表示晚到。计算每条链路时直接使用各端点的位置，不能再额外平移一次。
- 六条有向链路的数字依次表示发射星和接收星。所有探测器输出均为仅由引力波产生的无量纲分数频移。模拟沿运动端点间的零阶光路积分平面波，微分所得光行时扰动，并按实际光行时嵌套延迟组合。不含激光器、时钟、平台、检验质量噪声和仪器传递函数，也未求解引力波对航天器轨道的反作用或相对论固有时修正。
- 时域曲线保留有符号瞬时值。周年调制与扫频图是各采样点改变初相位所能达到的峰值，由相差 90° 的两个正交读数求模。扫频时固定应变幅度，逐频重新计算。曲线不能用于估计灵敏度、功率谱或信噪比。分别归一后仅比较形状，CSV 保留物理量。
- A/E/T 是正交线性组合。没有噪声模型时，不能从正交性推出实际数据中噪声独立。低频 T 通道可能接近相消，宜比较对注入幅度归一的绝对差。

## Coordinate and source conventions

All positions are in metres in an ideal heliocentric ecliptic frame. Earth starts on the positive x-axis at day zero. The epoch has no assigned UTC date. Angles supplied to the model are in degrees. A day has 86,400 s and the model year has 365.25 days. Mission starting phases are illustrative. The speed of light is 299,792,458 m/s. The astronomical unit is [149,597,870,700 m](https://www.iau.org/static/resolutions/IAU2012_English.pdf). We adopt the [WGS 84](https://earth-info.nga.mil/?action=wgs84&dir=wgs84) geocentric gravitational parameter of 3.986004418 × 10¹⁴ m³/s².

Taiji and LISA use first-order heliocentric cartwheels. Let α be the guiding-centre longitude, β = 2π(i−1)/3 the spacecraft phase, R the orbital radius of one AU and r = L/(2√3) for nominal arm length L. Set

```
x = R cos α + (r/2)[cos(2α−β) − 3 cos β]
y = R sin α + (r/2)[sin(2α−β) − 3 sin β]
z = −√3 r cos(α−β)
```

TianQin follows circular geocentric orbits at radius 100,000 km in the tangent plane to the direction (120.5°, −4.7°). The relative position rotates from ecliptic east toward north at the Kepler rate. The centre follows the same circular Earth orbit. We do not model actual flight ephemerides, eccentric corrections, orbit perturbations, station keeping or observation gaps. See [Hu et al.](https://arxiv.org/abs/1803.03368) and the references above.

For the common monochromatic circular binary, frequency f is the observed GW frequency and k points along propagation, opposite the sky direction. Rotate local ecliptic north N toward east E by ψ so that p × q = k. The centre arrival delay relative to the Sun is k·x_centre/c. A positive value means later arrival. It is already accounted for in the individual endpoint phases.

```
p = cos ψ N + sin ψ E
q = cos ψ E − sin ψ N
Φ = 2π f (t − k·x/c) + Φ₀
h₊ = h₀ (1 + cos² ι) cos Φ / 2
h× = h₀ cos ι sin Φ
```

## One-way and delayed response

A label ij means transmitter i and receiver j. At reception time t, solve τ = |xⱼ(t)−xᵢ(t−τ)|/c by iteration. The three equal-time arms need not give equal light times in opposite directions. Let n be the unit photon direction and vᵢ the transmitter velocity at emission. We integrate the plane wave on the unperturbed straight photon path using the finite-arm response of [Cornish & Rubbo](https://arxiv.org/abs/gr-qc/0209011). The interval in plane-wave time is Δ = τ (1−k·n). Define the average H at the two-endpoint phase midpoint, with sinc(x) = sin(x)/x.

```
F₊ = (n·p)² − (n·q)²
F× = 2 (n·p)(n·q)
H = (F₊ h₊ + F× h×) at midpoint × sinc(π f Δ)
δτ = τ H / [2 (1 − n·vᵢ/c)]
yᵢⱼ = −dδτ/dt
```

The factor in the denominator follows by linearizing the moving transmitter's implicit emission time at fixed reception time. The derivative follows the prescribed moving world lines and includes the time dependence of direction, travel time, projection and phase. The implementation differentiates the expression analytically. It uses a regular series near Δ = 0. The output is the GW contribution to dimensionless fractional frequency, with the kinematic baseline removed. Spacecraft response to the wave, relativistic proper-time corrections, clock and laser noise, proof-mass and platform noise, and readout calibration are outside the model.

At each Michelson vertex the two round trips visit the next and previous spacecraft cyclically. We subtract the second-generation paths ABBA and BAAB. Each optical leg is evaluated at the retarded reception time of its successor. Frequency data require the delayed factor (1−dτ/dt), obtained by differentiating the delayed phase. See [Tinto, Dhurandhar & Malakar](https://arxiv.org/abs/2212.05967) and [Bayle, Hartwig & Staab](https://arxiv.org/abs/2103.06976). Channel keys X,Y,Z denote X₂,Y₂,Z₂. The combinations

```
A = (Z₂ − X₂)/√2
E = (X₂ − 2Y₂ + Z₂)/√6
T = (X₂ + Y₂ + Z₂)/√3
```

preserve the instantaneous sum of squares. Orthogonality alone does not imply statistical independence of instrumental noise. For T near a low-frequency null, small absolute numerical errors can dominate relative differences.

The time trace shows signed values. Annual modulation and fixed-epoch frequency scans combine quadratures at 0° and 90° initial phase using their Euclidean norm. They show the maximum over phase at fixed source amplitude. They are not sensitivity curves, PSDs or signal-to-noise ratios. Individual normalization is only for shape comparisons. CSV exports use unnormalized values.

## 复核 / Verification

Run `node tests/network3-model.cjs` from the repository root. The independent [Python calculation](https://github.com/iphysresearch/gwlab/blob/main/tests/network3-reference.py) uses high-precision complex-step differentiation of the accumulated phase, a rotating-frame orbit construction and an implicit perturbed emission time. It checks numerical implementation of the same physical assumptions and cannot estimate modeling bias.
