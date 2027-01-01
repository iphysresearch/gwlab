# 连续视角与跨历元相位 / Continuous viewing angles and phase across epochs

[打开四年观测 / Four-year observation](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&years=4&day=1461&view46=1&theta=56.9#mission45) · [原始七个视角 / Seven reference views](teuk45.md) · [参考轨道 / Reference orbits](emri42.md) · [联合推断 / Joint inference](coherent46.md)

## 怎样读图 / Reading the signal

在同一条参考轨道上，把相对自旋轴的观测极角从 $56.9^\circ$ 移到 $57.1^\circ$。两种偏振会连续变化。这个角度与天球上的源位置、轨道倾角、三维场景里的相机分别设置。改变观测方位角会移动不同谐波的相对相位，因而改变某个时刻的叠加波形。将光度距离加倍，各条频线的振幅减半，频率和相位保持不变。

Move the viewing angle from $56.9^\circ$ to $57.1^\circ$ on the same reference track. Both polarizations vary continuously. The polar angle is measured from the spin axis, independently of sky position, orbital inclination and camera direction. Viewing azimuth shifts the relative phases of different harmonics and changes the instantaneous waveform. Doubling the luminosity distance halves every amplitude at fixed phase and frequency.

## 计算范围 / Domain

|参考轨道 / Track|中心自旋 / Reference spin|局部自旋范围 / Local spin interval|保留的频率组 / Retained lines|
|---|---:|---:|---:|
|内侧顺行 / Inner prograde|0.70|0.68–0.72|1,190|
|外侧顺行 / Outer prograde|0.90|0.88–0.92|558|
|逆行 / Retrograde|0.50|0.48–0.52|907|

每条轨道的参考时长为 1,461 天，探测器系参考质量为 $(10^6,10)\,M_\odot$。连续极角范围为 $15^\circ\leq\theta\leq165^\circ$。方位角 $\varphi$ 以 $360^\circ$ 为周期。同一条轨道在每个视角都保留相同的频率组，包括以前在 $57^\circ$ 略去的弱线。三条轨道之间不做插值。

Each track spans 1,461 reference days at detector-frame masses $(10^6,10)\,M_\odot$. The polar angle ranges from $15^\circ$ to $165^\circ$, with a full turn of azimuth. A track uses the same line list at every angle, including weak lines previously omitted at $57^\circ$. There is no interpolation between tracks.

**自旋扰动的含义**　改变无量纲自旋 $\chi=\chi_0+\delta\chi$ 时，保持参考轨道的半通径、偏心率和倾角参数 $y(t)=(p,e,x_I)$。重新计算测地线频率偏移与辐射振幅。长期通量仍取参考解。这个局部模型不能给出新自旋下自洽的辐射反作用轨道。

**Meaning of the spin perturbation**　At dimensionless spin $\chi=\chi_0+\delta\chi$, the semi-latus rectum, eccentricity and inclination parameter $y(t)=(p,e,x_I)$ follow the reference track. The radiation amplitudes and the geodesic frequency shifts depend on spin. The flux history stays fixed. This local model does not supply a self-consistent radiation-reaction trajectory at the new spin.

## 复振幅与相位 / Complex amplitudes and phase

按 [Hughes 等的多谐波绝热分解](https://arxiv.org/abs/2102.02713)，把慢变复振幅与快速相位分别处理。每条轨道选 9 个时间节点以及 $\delta\chi=-0.02,-0.01,0,0.01,0.02$ 五个自旋偏置，使用 [pybhpt 的 Teukolsky 求解器](https://pybhpt.readthedocs.io/en/latest/pybhpt.teuk.html)求正频模式。在每个 $(m,k,n)$ 组内相干求和至 $\ell=10$。用[自旋加权球谐展开](https://pybhpt.readthedocs.io/en/latest/pybhpt.swsh.html)表示扁球谐函数，球谐阶数截到 $j=24$。对复系数实部和虚部分别作时间八次、自旋四次切比雪夫插值。以 800 Mpc 的应变为基准，舍弃模小于或等于 $10^{-32}$ 的展开系数，保留项以单精度存储。角向基函数以双精度计算。负频项利用[互补方向对称性](teuk45.md)恢复。

Following the [adiabatic multivoice decomposition of Hughes et al.](https://arxiv.org/abs/2102.02713), we separate slow complex amplitudes from fast phases. Each track has nine time nodes and five spin offsets spaced by 0.01. We solve positive-frequency modes with [pybhpt](https://pybhpt.readthedocs.io/en/latest/pybhpt.teuk.html), sum coherently over $\ell\leq10$ at each $(m,k,n)$ and expand [spin-weighted spheroidal harmonics](https://pybhpt.readthedocs.io/en/latest/pybhpt.swsh.html) in spherical harmonics through $j=24$. Real and imaginary parts use Chebyshev degrees eight in time and four in spin. Expansion coefficients with magnitude at most $10^{-32}$ in strain at 800 Mpc are dropped. Retained coefficients use single precision, the angular basis double precision. [Reflection symmetry](teuk45.md) supplies the negative-frequency terms.

$$
h_j(t)=\operatorname{Re}\sum_{mkn} C_{j,mkn}(t,\chi,\theta)\,
\frac{800\,\mathrm{Mpc}}{D_L}\,
e^{i(m\Phi_\phi+k\Phi_\theta+n\Phi_r-m\varphi)},\qquad j\in\{+,\times\}.
$$

每个观测窗都从同一相位原点计算。将[克尔测地线角频率](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html)之差加到已有参考角频率。以 17 个时间节点和 7 个自旋节点拟合后，对时间多项式解析积分。下式采用物理时间与角频率。

Every observing window uses one phase origin. We add the shift in [Kerr geodesic angular frequencies](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html) to the existing reference frequencies. A separate fit on 17 time nodes and seven spin nodes supplies an analytic time integral. The expressions below use physical time and angular frequency.

$$
\dot\Phi_i(t)=\Omega_i^{\rm ref}(t)+
\Omega_i^{\rm Kerr}[\chi,y(t)]-\Omega_i^{\rm Kerr}[\chi_0,y(t)],
\qquad \Phi_i(0)=0,\quad i\in\{r,\theta,\phi\}.
$$

**三维场景与信号**　连续模式下，即使 $\delta\chi=0$，三维轨道、瞬时波形、累计信噪比和天区积分都以同一组零初相轨道角为基础。载频为 $2|f_\phi|$，不再加入近似包络的初相。三维小天体的位置还包含坐标时间和轨道角的周期修正。将两颗天体质量同时乘 $s$ 后，在探测器时刻 $t$ 取参考时刻 $t/s$ 的轨道，频率除以 $s$，频率导数除以 $s^2$。星座仍在 $t$ 求值。长期预报对分辨开的频线作相位平均，跨历元推断保留相位。原有通量截断对照统一加上相同的载频相位修正，因此对照曲线间的差异仍衡量参考轨道上的数值截断。

**Scene and signal**　Continuous mode uses the same zero-origin orbital phases for the 3D orbit, instantaneous waveform, cumulative SNR and sky calculation, including at $\delta\chi=0$. The carrier is $2|f_\phi|$ with no envelope phase offset. The plotted orbital position includes periodic corrections to coordinate time and orbital angles. Scaling both masses by $s$ evaluates the reference orbit at $t/s$, divides frequency by $s$ and divides its derivative by $s^2$. Constellation positions use detector time $t$. The forecast averages over resolved-line phases while coherent inference retains phase. The flux-truncation comparison adds a common spin correction to each track, keeping the differences a diagnostic of reference-track truncation.

## 离网核验 / Held-out checks

训练集求解 843,030 个模式。留出时刻占总时长的 11.3%、41.0%、77.4%、95.9%。各时刻分别测试原自旋及一个未参与拟合的偏置，依次为 $-0.013,+0.007,-0.008,+0.016$。将源积分采样数从 256 提到 512，直接求解正负频率共 299,744 个模式。另对强线独立求解角向本征问题，共 1,296 个模式。径向求解使用同一个库。

Training required 843,030 modes. At 11.3%, 41.0%, 77.4% and 95.9% of the track duration, we tested the reference spin and one held-out offset per date, respectively $-0.013,+0.007,-0.008,+0.016$. Doubling source samples from 256 to 512, we directly solved 299,744 modes across both frequency signs. A separate angular eigenproblem checked another 1,296 modes on strong lines. Both paths share a radial solver.

在 13 个极角、$\varphi=-47.5^\circ$、$D_L=650\,\mathrm{Mpc}$ 下，共比较 312 组。用独立的 40 点高斯–勒让德求积核验相位，用六条有向激光链路复算三个星座的 A/E。下面只比较相同保留频线。相对误差为差向量的二范数除以参考二范数。瞬时应变和 A/E 各自将四个时刻成对汇总，未使用占空比掩码。

We compared 312 configurations at 13 polar angles, $\varphi=-47.5^\circ$ and $D_L=650\,\mathrm{Mpc}$. Independent 40-point Gauss–Legendre quadrature checked phase, and a separate six-link calculation checked A/E in all three constellations. The following tests use identical retained lines. Relative errors divide the norm of the difference by the reference norm. Strain and A/E are each paired over four epochs without duty masks.

|检查项 / Check|样本最大差异 / Sample maximum|
|---|---:|
|两种偏振的复振幅 / Complex polarization amplitudes|$3.56\times10^{-8}$|
|$\lvert\omega\rvert^3$ 加权复振幅 / Weighted complex amplitudes|$1.74\times10^{-7}$|
|应变或 A/E / Strain or A/E|$4.89\times10^{-7}$|
|另取 126 组相位积分 / Phase integral, 126 separate cases|$3.21\times10^{-9}$ rad|
|同组瞬时频率 / Instantaneous frequency, same cases|$1.66\times10^{-17}$ Hz|

## 截断误差 / Truncation

上面的离网插值误差很小，实际模拟仍受谐波截断限制。在四个留出的非零自旋偏置下另外求解 2,924,290 个带符号模式。采用参考轨道的频率符号掩码，并要求扰动后的快照满足 $M\omega>10^{-5}$。下表的三元组为 $(\ell_{\max},\lvert k\rvert_{\max},\lvert n\rvert_{\max})$，展示相同配对规则下应变或 A/E 的最大相对差异。

Harmonic truncation dominates the measured interpolation errors. A further 2,924,290 signed solves at the four held-out nonzero spin offsets tested the finite sums. The reference frequency sign mask is applied together with $M\omega>10^{-5}$ at each perturbed snapshot. Triples denote $(\ell_{\max},\lvert k\rvert_{\max},\lvert n\rvert_{\max})$. Entries are maximum relative differences in paired strain or A/E over the same epochs.

|对照 / Comparison|相对差异 / Relative difference|
|---|---:|
|保留频线与全部合格组 / Retained vs. eligible $(10,15,20)$|0.512%|
|扩大谐波范围 / $(10,15,20)$ vs. $(12,16,22)$|1.196%|
|保留频线与扩大范围 / Retained vs. $(12,16,22)$|1.340%|

最明显的差异出现在内侧顺行轨道的天琴 A/E。上述数值仅描述抽查的角度和时刻。自适应筛选可能继续删去弱线。更高阶谐波、通量模型系统误差、瞬态共振、后绝热修正与俯冲仍可能影响相位和参数推断。

The largest difference occurred in TianQin A/E for the inner prograde track. These figures describe only the sampled angles and dates. Adaptive selection can remove additional weak lines. Higher harmonics, flux model uncertainties, transient resonances, post-adiabatic corrections and plunge can further affect phase and parameter inference.
