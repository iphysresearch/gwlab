# 从不同方向看 Kerr 旋近 / Viewing a Kerr inspiral from different directions

[打开联合观测 / Joint observation](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&amp=teuk#spectrum44) · [轨道演化 / Inspiral](emri42.md) · [参考振幅与相位约定 / Reference amplitudes and phases](teuk44.md) · [噪声模型 / Noise](NOISE.md)

## 先做三个实验 / Three experiments

1. 在内侧顺行轨道上，比较 $15^\circ$ 与 $165^\circ$ 的两种偏振。观察极角 $\theta$ 从黑洞自旋轴量起，与轨道倾角参数 $x_I$ 和天空坐标分别设置。保持天区固定，观察者看到的谐波组合仍会改变。
2. 改变观察方位角 $\varphi$。瞬时波形会移动，但每条频线的两种偏振乘上相同的相位因子。长期预测对不同频线分别做相位平均，所以累计信噪比不随这个角度变化。
3. 固定探测器系质量，光度距离加倍。振幅和理想信噪比均减半，频率和相位不变。再把两颗天体的质量按同一倍数调大，比较频率变化和探测器噪声的影响。

1. Compare the two polarizations at $15^\circ$ and $165^\circ$ on the inner prograde orbit. The polar viewing angle $\theta$ is measured from the spin axis. It is distinct from the orbital inclination parameter $x_I$ and the sky coordinates. The mix of harmonics can change at a fixed sky position.
2. Vary the viewing azimuth $\varphi$. The instantaneous waveform changes. Both polarizations of a given line acquire the same phase, which cancels in the long-term SNR when averaging over the phase of each resolved line separately.
3. Double the luminosity distance at fixed detector-frame masses. The strain and ideal SNR halve. Frequencies and phases stay fixed. Now increase both masses by the same factor and compare the effects of the frequency shift and instrument noise.

## 物理范围 / Physical domain

|轨道 / Track|$(a/M,p_0/M,e_0,x_{I0})$|候选频率组 / Eligible|原 $57^\circ$ 表 / Original|其余六方向 / Six new views|
|---|---|---:|---:|---:|
|内侧顺行 / Inner prograde|$(0.7,13,0.25,0.70)$|13,240|800|1,190|
|外侧顺行 / Outer prograde|$(0.9,15,0.15,0.85)$|13,314|480|558|
|逆行 / Retrograde|$(0.5,16,0.20,-0.70)$|13,270|720|907|

只在 $\theta=15^\circ,35^\circ,57^\circ,82^\circ,115^\circ,145^\circ,165^\circ$ 求值。每条参考轨道覆盖 1,461 天。在固定质量比 $10^{-5}$ 下，将探测器系的 $(10^6,10)\,M_\odot$ 同时乘 $s$，使用以下比例关系。星座位置取实际观测时间 $t$。这里没有对任意自旋、初始偏心率或质量比进行振幅插值。

The seven viewing angles are discrete samples. Each reference track spans 1,461 days. Both detector-frame masses $(10^6,10)\,M_\odot$ scale together by $s$ at mass ratio $10^{-5}$. The constellation positions are evaluated at the observing time $t$. The amplitude tables do not interpolate between spins, initial eccentricities or mass ratios.

$$
f_{mkn}(t)=f^0_{mkn}(t/s)/s,\qquad
\Phi_{mkn}(t)=\Phi^0_{mkn}(t/s),\qquad
C_j(t,\theta,\varphi)=s\frac{800\,\mathrm{Mpc}}{D_L}
e^{-im\varphi}C_j^0(t/s,\theta,0).
$$

按 [Hughes 等的绝热构造，式 3.17、4.1–4.5](https://arxiv.org/abs/2102.02713)，对正、负频率分别求 [pybhpt 1.1.1](https://doi.org/10.5281/zenodo.18317623) 的 [Teukolsky 模式](https://pybhpt.readthedocs.io/en/latest/pybhpt.teuk.html)，在各方向计算[自旋加权扁球谐函数](https://pybhpt.readthedocs.io/en/latest/pybhpt.swsh.html)。在 $h_+-i h_\times$ 中，正频项的相位为 $e^{-i\Phi+im\varphi}$。上式采用实偏振 $h_j=\operatorname{Re}(C_j e^{i\Phi})$，故方位相位取负号。初始三个轨道角均为零。对互补方向先直接求解，再利用以下关系共用数据。

Following [Hughes et al., Eqs. 3.17 and 4.1–4.5](https://arxiv.org/abs/2102.02713), we separately solve the positive and negative frequencies with [pybhpt](https://github.com/znasipak/pybhpt) and evaluate spin-weighted spheroidal harmonics at each viewing angle. The positive-frequency term in $h_+-i h_\times$ carries $e^{-i\Phi+im\varphi}$. The real-polarization convention $h_j=\operatorname{Re}(C_j e^{i\Phi})$ therefore gives the negative azimuth sign above. All three initial orbital angles are zero. Complementary directions share storage after checking the reflection identities against the directly evaluated amplitudes.

$$
C_+(\pi-\theta)=(-1)^k C_+(\theta),\qquad
C_\times(\pi-\theta)=-(-1)^k C_\times(\theta).
$$

## 截断与复算 / Truncation and checks

沿用参考轨道的正频掩码 $M\omega>10^{-5}$，在每个频率组内对 $\ell$ 相干求和。新增角度共用固定索引，保留旧表的前缀。在九个切比雪夫节点同时控制应变和 $|\omega|^3$ 加权应变的舍弃项相对二范数。新表在这两种范数下的最大值均低于 0.2%。时间方向用八次或六次多项式近似，系数以单精度存储。浏览器自适应筛选还会引入第二次截断。

The reference positive-frequency mask requires $M\omega>10^{-5}$ throughout the track. Contributions with the same $(m,k,n)$ are summed coherently over $\ell$. All six new views share fixed indices with the original table as a prefix. At nine Chebyshev nodes, each new table omits less than 0.2% of the relative quadrature norm in both strain and $|\omega|^3$-weighted strain. Time polynomials of degree eight or six use single-precision coefficients. Interactive selection can discard further lines.

以下结果固定 $\varphi=31^\circ$、$D_L=630\,\mathrm{Mpc}$、$s=1$。在三条轨道、七个方向各取 13 个时刻，含 4 个未参与拟合的时刻。将两个偏振或各星座的 A、E 通道配对，取 13 个时刻上误差向量范数与参考向量范数之比。下表报告最差组合，未施加观测窗。三元组表示 $(\ell_{\max},|k|_{\max},|n|_{\max})$。

The comparisons fix $\varphi=31^\circ$, $D_L=630\,\mathrm{Mpc}$ and $s=1$. For each track and direction, pair the two polarizations or the two A/E channels of each constellation across 13 epochs, including four withheld dates. Divide the norm of the difference by the reference norm. The table gives maxima over these comparisons without duty masks. Triples denote $(\ell_{\max},|k|_{\max},|n|_{\max})$.

|比较 / Comparison|最大相对差 / Maximum relative difference|
|---|---:|
|浏览器全表与相同频线的直接六链路求和 / Browser table vs. direct six-link sum, same lines|$2.88\times10^{-7}$|
|浏览器全表与全部合格组 / Browser table vs. eligible $(10,15,20)$|0.453%|
|粗网格 / $(8,12,16)$ vs. $(10,15,20)$|4.17%|
|扩大模式范围 / $(10,15,20)$ vs. $(12,16,22)$|1.06%|
|浏览器全表与扩大范围 / Browser table vs. $(12,16,22)$|1.18%|

内侧顺行轨道 $115^\circ$ 方向的天琴 A/E 对高次谐波特别敏感。粗网格与发布网格的最大差异超过预设 3% 检查线。为检验发布网格，在原有 5,765,604 次带符号模式求解之外，又求解了 3,738,410 个模式，保留原有频率掩码规则。另选 970 个模式，将源积分采样从 256 加倍至 512，并单独求解角向本征问题。相对各测试时刻最强振幅的最大差为 $6.21\times10^{-15}$。这项复算使用同一径向求解库。

For the inner orbit at $115^\circ$, TianQin A/E is particularly sensitive to higher harmonics. The coarse grid exceeded our 3% comparison threshold. We tested the production grid against an enlarged sum by solving 3,738,410 additional signed modes beyond the original 5,765,604, with the same frequency-mask rule. For a separate check of 970 signed modes, we doubled the source sampling from 256 to 512 and solved the angular eigenproblem separately. The maximum difference normalized by the strongest amplitude at each tested epoch was $6.21\times10^{-15}$. Both calculations share the radial solver.

## 天区与适用边界 / Sky forecast and limits

用六条有向链路在两个正交相位独立复算了 268,950 条谱线的 A/E 噪声加权功率。每组差值绝对值之和除以总功率，最大为 $6.96\times10^{-16}$。天区计算还会对观测时间和频率进行分层采样。固定 24 个时间层，三条轨道各选三个偏离注入位置的方向，比较条件负对数似然差。每层分别采用 12、24、48 个频率样点，相对于枚举全部已选谱线的最大差异约为 2.44%、1.38%、0.92%。

We checked 268,950 noise-weighted A/E line powers at two quadrature phases using six directed links. The maximum sum of absolute differences divided by total power was $6.96\times10^{-16}$. The sky forecast also stratifies time and frequency. With 24 time strata and three off-source directions per track, using 12, 24 or 48 frequency samples per stratum gave maximum relative differences of about 2.44%, 1.38% and 0.92% in conditional log-likelihood losses against all selected lines.

这些数值只适用于所测样本，不能作为逐点误差、定位面积误差或后验覆盖率上界。有限频率组以外的辐射、未分辨频线间的相干项、后绝热修正、瞬态共振跳变及俯冲均未完整建模。此处的振幅核验不涵盖另行开展的质量、自旋与轨道演化联合推断。

These numerical checks apply to the sampled cases. They do not bound pointwise errors, localization-area errors or posterior coverage. Radiation beyond the finite mode set, interference between unresolved lines in the forecast, post-adiabatic corrections, transient resonance jumps and plunge are outside this model. The checks do not validate the separate joint inference of masses, spin and orbital evolution.
