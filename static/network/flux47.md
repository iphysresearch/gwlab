# 辐射反作用、相位与波形 / Radiation reaction, orbital phase and waveforms

[内侧顺行 / Inner](https://iphysresearch.github.io/gwlab/network/flux47.html?track=inner&day=1461) · [外侧顺行 / Outer](https://iphysresearch.github.io/gwlab/network/flux47.html?track=outer&day=1461) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/flux47.html?track=retro&day=1461) · [整周混叠 / Cycle aliases](https://iphysresearch.github.io/gwlab/network/aliases47.html)

## 读图 / Reading the comparison

内侧顺行的两次计算都把自旋从 0.70 改成 0.72，初始轨道根数和探测器系质量相同。橙色指针沿用[固定轨道模型](teuk46.md)的轨道演化，只在原来的每一个轨道位置重算测地线频率。青色指针还在新自旋下重算辐射通量，随之更新半通径、偏心率和倾角。看图时把滑块从零移至四年，比较累计周数差与表盘上的短弧。

Both inner prograde calculations change the spin from 0.70 to 0.72, with identical initial orbital elements and detector-frame masses. Amber follows the [fixed trajectory](teuk46.md), updating the frequencies along the old path. Teal also updates the fluxes at the new spin and solves for the resulting secular evolution of the semi-latus rectum, eccentricity and inclination. Move the slider from zero to four years. Compare the accumulated difference with the short arc on the dial.

表盘追踪正频载波 $2|f_\varphi|$，顺时针增加。两路使用相同的相位零点。以 $\Phi_\varphi$ 表示从观测起点累计的方位相位，$C=|\Phi_\varphi|/\pi$ 是连续累计的载波周数。令 $\Delta C=C_\mathrm{updated}-C_\mathrm{fixed}$，短弧仅表示 $\Delta C-\lfloor\Delta C+1/2\rfloor$。例如 $-137.53937$ 周在表盘上与 $+0.46063$ 周重合。单次相位测量会漏掉整周信息。

The dial advances clockwise with the positive carrier $2|f_\varphi|$. Both clocks start at zero. The accumulated carrier count is $C=|\Phi_\varphi|/\pi$, with $\Phi_\varphi$ the integrated azimuthal phase. The short arc retains only the remainder in $[-0.5,0.5)$ after removing the nearest integer. For example, −137.53937 and +0.46063 cycles coincide on this dial. A single phase measurement loses the integer offset.

## 基准质量下的四年对比 / Four years at the reference masses

$M=10^6\,M_\odot$, $\mu=10\,M_\odot$, $T=1461$ d. $x_I$ is the signed inclination cosine. A negative sign denotes a retrograde orbit.

|初值 $(p/M,e,x_I)$ / Initial elements|自旋 / Spin|自洽周数 / Updated|固定轨道周数 / Fixed|相差 / Difference|截断差 / Higher − lower|
|---|---|---:|---:|---:|---:|
|13, 0.25, 0.7|0.70 → 0.72|179664.538325|179802.077695|-137.539370|+0.041264|
|15, 0.15, 0.85|0.90 → 0.88|142091.804049|142059.940532|+31.863517|+0.002265|
|16, 0.2, -0.7|0.50 → 0.52|128068.311040|128036.238337|+32.072703|+0.002750|

内侧顺行轨道还用 (11, 16, 22) 独立加密了一次。相对表内高截断的四年载波增量为 +0.001029 周。页面仍采用三条参考轨道统一的高截断 (10, 15, 20)。

A further run of the inner prograde track at (11, 16, 22) shifts its four-year carrier by +0.001029 cycles relative to the higher cutoff in the table. The interactive clock uses the same (10, 15, 20) limits on all three tracks.

## 计算与质量缩放 / Dynamics and mass scaling

依据 [Hughes et al. (2021)](https://arxiv.org/abs/2102.02713) 的绝热多谐波框架，对明示的三组新自旋分别求解长期轨道。使用 [pybhpt 1.1.1](https://doi.org/10.5281/zenodo.18317623) 计算[无穷远及视界通量](https://pybhpt.readthedocs.io/en/latest/pybhpt.flux.html)，并用[轨道雅可比矩阵](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html)转换为轨道变化率。无量纲时间 $\tau=t c^3/(G M)$，轨道根数 $y=(p/M,e,x_I)$，质量比 $q=\mu/M$。采用库的无量纲单位，对单位质量比的通量归一化后有

$$
\frac{dy}{d\tau}=-q\frac{\partial y}{\partial(E,L_z,Q)}(\mathcal F_{\infty}+\mathcal F_H),\qquad
\frac{d\Phi_j}{d\tau}=M\Omega_j(y,\chi).
$$

Following the adiabatic construction of [Hughes et al.](https://arxiv.org/abs/2102.02713), each spin gets its own orbit. [pybhpt](https://pybhpt.readthedocs.io/en/latest/pybhpt.flux.html) provides the infinity and horizon fluxes, including the sign of the horizon term. The [geodesic Jacobian](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html) maps the specific orbital constants to orbital elements. Spin stays fixed within each run. At nine Chebyshev–Lobatto time nodes the secular rates and frequencies are reevaluated until the maximum absolute collocation residual of the orbital elements is below $10^{-10}$.

对每组新自旋，求解九个 Chebyshev–Lobatto 时间节点上的通量、根数与三条基频，迭代至根数配点方程最大绝对残差小于 $10^{-10}$。自旋在一次演化中保持不变。比较两组通量截断 $(\ell_{\max},|k|_{\max},|n|_{\max})$，分别为 $(8,12,16)$ 与 $(10,15,20)$。每个 $\ell$ 取 $|m|\le\ell$。按共轭成对求和，排除 $|M\omega_{mkn}|<10^{-5}$ 的近零频率项，以避免径向方程外边界数值问题。高低截断之差衡量模式敏感性，不能当作绝对误差上界。

We solve twice, with mode limits $(8,12,16)$ and $(10,15,20)$ in $\ell, |k|, |n|$, retaining $|m|\le\ell$. Conjugate pairs are combined. The radial solver excludes $|M\omega_{mkn}|<10^{-5}$ near zero frequency to avoid unstable outer boundary conditions. The cutoff difference tests mode sensitivity. It gives no absolute error bound.

设 $s=M/(10^6 M_\odot)$，$r=q/10^{-5}$，则参考时间为 $t'=tr/s$。同一自旋的根数取自基准解的 $t'$，频率除以 $s$，累计相位除以 $r$。这是绝热一阶质量缩放，仅使用表内时段。选择不同质量比时，参考波形链接返回相同轨道阶段的基准质量示例。

Set $s=M/(10^6 M_\odot)$ and $r=q/10^{-5}$. Read the reference elements at $t'=tr/s$, divide frequencies by $s$ and accumulated phases by $r$. This leading-order adiabatic scaling stays inside the tabulated span. For a changed mass ratio, the waveform link opens the reference masses at the equivalent orbital stage.

## 离网复核与限制 / Off-grid checks and limitations

对每条基准质量轨道，在第 119.5、682.1 和 1325.9 天分别用 512 点测地线重算正频通量。生成时采用 256 点及字典序半空间。复核时按正频选取共轭对，分别求和视界与无穷远通量，反向检查 $E,L_z,Q$ 的平衡。全部九次检验中，最大的逐分量相对平衡残差为 $6.07\times10^{-8}$。把实时重算的变化率与表内变化率对比，最大逐分量相对差异为 $1.86\times10^{-7}$ 以内。另在同一演化路径上直接计算测地线基频，用 96 点 Gauss–Legendre 求积与表内积分做比较。三组轨道各取八个历元，最大相位差为 $6.33\times10^{-4}$ rad。

Off-grid checks use days 119.5, 682.1 and 1325.9 on each track. The production sum uses 256-point geodesics and one lexicographic half of mode space. The check uses 512 points, sums positive frequencies and keeps the two flux boundaries separate. Over all nine checks the maximum componentwise relative balance residual is $6.07\times10^{-8}$. Componentwise fractional rate differences stay below $1.86\times10^{-7}$. A separate 96-point Gauss–Legendre integral of geodesic frequencies along the same paths differs from the table by at most $6.33\times10^{-4}$ rad across eight epochs per trajectory.

额外对照前端两套相位钟。用 72 点求积重算四种质量组合、三组轨道和八个历元的相位，共 96 次对照。三条累计相位最大绝对差为 0.00157 rad，两路载波周数差的最大绝对偏差为 0.0000452 周。

An additional 72-point quadrature checks both browser clocks across 96 combinations of four mass settings, three tracks and eight epochs. The largest discrepancies are 0.00157 rad in a fundamental phase and 0.0000452 cycles in the difference between the carriers.

仅计算一阶绝热平均演化，未包含瞬时共振跃迁、保守自力和二阶耗散自力。计算检验共用 pybhpt，不能验证微扰理论自身的物理误差。
This calculation omits transient resonance jumps, conservative self-force and second-order dissipative self-force. The checks share pybhpt and cannot measure the systematic error of the underlying physical theory.

## v4.8　同一条轨道上的复振幅和相位 / Amplitude and phase on one trajectory

[打开波形对照 / Compare waveforms](https://iphysresearch.github.io/gwlab/network/flux47.html?track=inner&day=1461#wave48) · [太极 / Taiji](https://iphysresearch.github.io/gwlab/network/flux47.html?detector=taiji&track=inner&day=712#wave48) · [LISA](https://iphysresearch.github.io/gwlab/network/flux47.html?detector=lisa&track=outer&day=712#wave48) · [天琴 / TianQin](https://iphysresearch.github.io/gwlab/network/flux47.html?detector=tianqin&track=retro&day=712#wave48)

将观测历元设为第零天。两种模型的自旋和初始轨道相同，波形近乎重合。随后用滑块移动至第四年，比较应变和 A/E。改变光度距离时，曲线会自动调整纵轴，请比较游标处的数值。固定探测器系质量，距离加倍，应变和分数频移减半，频率与相位保持不变。

Set the epoch to day zero. The signals nearly overlap because the two models start with the same spin and orbital elements. Advance to year four and compare strain and A/E. Both axes rescale automatically, so use the readouts to check distance scaling. At fixed detector-frame masses, doubling distance halves strain and fractional frequency while preserving frequency and phase.

按 [pybhpt 的波形约定](https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html)，取 $G=c=1$ 并在每个密切测地线位置求解自旋权重为 −2 的 Teukolsky 方程。青色曲线沿上文的自洽轨道重算复振幅。橙色曲线在相同自旋下使用[旧轨道的复振幅表](teuk46.md)和相应的累计相位。两路均采用零初相，观测方位角为零。$u$ 表示太阳系质心处从统一时间原点计量的时间，常数传播时间吸收到原点中。

Following the [pybhpt waveform convention](https://pybhpt.readthedocs.io/en/latest/notebooks/waveform.html), set $G=c=1$ and solve the spin-weight −2 Teukolsky equation on each osculating geodesic. The teal curve uses newly computed amplitudes on the flux-driven trajectory. At the same spin, the amber control uses the [earlier track's amplitudes](teuk46.md) and its own phases. Initial phases and viewing azimuth are zero. Barycentric time $u$ absorbs the constant propagation delay into the common epoch.

$$
h_+-i h_\times =
-\frac{2\mu}{D_L}
\sum_{\ell mkn}
\frac{Z^{\rm Up}_{\ell mkn}}{\omega_{mkn}^{2}}
{}_{-2}S_{\ell m}^{a\omega_{mkn}}(\theta)
e^{-i(m\Phi_\phi+k\Phi_\theta+n\Phi_r)},\qquad
\omega_{mkn}=m\Omega_\phi+k\Omega_\theta+n\Omega_r .
$$

求解器中的角频率和自旋以中心质量为单位无量纲化。每条轨道的九个切比雪夫节点均重算复振幅，组内相干求和到 $\ell=10$，角函数的球谐展开保留到 24 阶。沿用[正频率组索引](teuk45.md)，内侧顺行、外侧顺行、逆行分别有 1,190、558、907 组。每个训练节点用 256 点求解。按[负频率对称性](teuk46.md)补全共轭组，并在 30°、57° 和 105° 三个极角生成双偏振系数。两种模型全部使用所选频率组，不在播放时再次筛选。复振幅系数以 $10^{-25}$ 为单位编码，去除连续尾部中所有绝对值不超过 $10^{-7}$ 的项。历元和质量缩放与上文一致，振幅按 $\mu/D_L$ 缩放。

In the solver, frequencies and spin are dimensionless in central-mass units. At each of nine Chebyshev nodes per orbit we recompute complex amplitudes, coherently summing to $\ell=10$ within each group. The spherical expansion extends to degree 24. We retain the [positive-frequency labels](teuk45.md) for 1,190 inner prograde, 558 outer prograde and 907 retrograde groups. Training solves use 256 samples. [Frequency symmetry](teuk46.md) supplies the other sign for both polarizations at 30°, 57° and 105°. Both models keep every selected group during playback. Complex coefficients are encoded in units of $10^{-25}$, trimming trailing terms with moduli at most $10^{-7}$ in those units. Times and masses scale as above, and amplitudes scale with $\mu/D_L$.

页面显示的复振幅相对差为两组双偏振系数之差的二范数除以固定演化系数的二范数。此量没有包含载波相位差。时间曲线则保留所有组的相对相位。每段给出 129 个时刻，步长为所选时刻的载波周期除以 64，靠近时间端点时平移整段避免外推。每个时刻独立求值。采用[有限臂长响应](wave44.md)与[二代 TDI 的 A/E 定义](NOISE.md)，黄经 72°、黄纬 −21°、偏振角 30°。本页是刚性等臂的无噪声瞬时响应，没有加入停机和采样缺口。长期预测和整周后验仍使用各自明示的基准模型，本次没有用新振幅重算这些推断。

The displayed relative amplitude difference divides the Euclidean norm of the difference in complex polarization coefficients by the control norm, before including the orbital phases. The traces retain relative phase across groups. Each of 129 times is evaluated separately. The cadence is 1/64 of the local carrier period. The window shifts near the endpoints to avoid extrapolation. We use the [finite-arm response](wave44.md) and [second-generation A/E convention](NOISE.md), with ecliptic longitude 72°, latitude −21° and polarization angle 30°. This instantaneous response assumes rigid equal arms, continuous operation and no noise. Long-term forecasts and cycle-count posteriors retain their own documented reference models. Their inference has not been repeated with this amplitude bank.

### 验证范围 / Validation scope

三条轨道共计算 168,606 个训练模式。另在总时长 11.3%、41.0%、77.4%、95.9% 四个位置使用 512 点直接求解正负频率共 149,872 个模式。在 800 Mpc 及三种观测极角下，按四个历元合并求相对二范数，取所有轨道、方向和台站中的最大值。复系数误差逐历元计算。独立的 Python 计算对六条有向链路直接求和。参考质量下的结果如下。

Training used 168,606 mode solves. At 11.3%, 41.0%, 77.4% and 95.9% of the time span we made 149,872 direct signed solves at 512 samples. For 800 Mpc and three viewing angles we pool four epochs per relative Euclidean norm and report the maximum over tracks, views and constellations. Coefficient errors are evaluated per epoch. An independent Python calculation sums the six directed links. The following comparisons use the reference masses.

| 检验 / Check | 最大相对差 / Largest relative difference |
|---|---:|
| 同组复振幅 / Complex coefficients, same groups | $2.84\times10^{-8}$ |
| 同组复振幅乘 $\omega^3$ / Frequency-cubed weighting | $9.31\times10^{-8}$ |
| 保持频率拟合的应变和 A/E / Strain and A/E retaining the frequency fit | $4.35\times10^{-7}$ |
| 改用 Kerr 基频直接积分的应变和 A/E / Direct quadrature of Kerr frequencies | $1.12\times10^{-3}$ |

独立扩大到 $(\ell,|k|,|n|)=(12,16,22)$，每个历元取 $M\omega>10^{-5}$ 的正频率组及相反符号组，使用相同的轨道和相位，共 2,940,036 次求解。对比页面保留组，最大差为应变 0.0903%、A/E 0.951%。这是有限模式集之间的差异，不能视为连续理论的绝对误差界。本版冻结的是这些明确的基准轨道、极角和精度检验。任意自旋插值、共振处理、后绝热波形与完整科学推断留待后续研究。

A larger comparison uses $(\ell,|k|,|n|)=(12,16,22)$, including positive groups with $M\omega>10^{-5}$ at each epoch and their opposite signs. Holding the orbit and phase fixed, 2,940,036 solves give maximum differences from the displayed selection of 0.0903% for strain and 0.951% for A/E. Finite-set comparisons do not bound the continuum error. This milestone fixes the stated benchmarks, viewing angles and validation tests. General spin interpolation, resonances, post-adiabatic corrections and full inference remain open.
