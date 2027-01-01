# Kerr 质量、自旋与轨道演化 / Kerr masses, spin and orbital evolution

[四年顺行 / Four years](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&years=4&infer45=1#intrinsic45) · [一年顺行 / One year](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&years=1&infer45=1#intrinsic45) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=retro&years=4&infer45=1#intrinsic45) · [短基线对照 / Short baseline](intrinsic44.md)

保持注入种子和轨道预设不变。将观测期从一年改为四年，查看 $M,\mu$ 联合样本和基频演化，最后显示注入值。初始 Kerr 测地线基频与小天体质量 $\mu$ 无关，它的约束来自长期漂移。在窄先验下，质量、自旋和初始根数可以部分补偿。区间宽度同时受先验、噪声与模型约束。

Keep the seed and orbit fixed. Change one year to four, inspect the $M,\mu$ projection and frequency evolution, then reveal the injection. The initial Kerr frequencies carry no information on the small body's mass $\mu$. Secular drift breaks this degeneracy in the model. Masses, spin and initial elements can partly compensate for one another. The tight prior bounds can influence reported precision.

**适用范围 / Scope.** 本实验读取轨道预设、初始自旋和总时长，再随机抽取一组参数。天空位置、合成数据和噪声均独立于主图。此处用简化的三历元模拟检验算法。未使用真实应变、相位连接的 Teukolsky 波形、微扰通量或实际观测排班。

This separate experiment uses the selected orbit, initial spin and span to define a prior and three epochs. It draws a fresh sky and source. It tests recovery on synthetic summaries. It omits measured strain, phase-connected Teukolsky waveforms, perturbative fluxes and mission duty cycles.

## 联合先验和演化 / Prior and evolution

所有参数独立。下表内的截断均在抽样之前执行。质量为探测器系太阳质量。半通径以中央黑洞质量为单位。黄经跨越零点时，线性分位数可以很宽。

All coordinates are initially independent. Truncation precedes sampling. Masses use detector-frame solar units and $p$ uses the central mass as length unit. Linear longitude quantiles may span the seam.

| 参数 / Parameter | 均匀先验 / Uniform range |
|---|---|
| $p_0,e_0,\lvert x_0\rvert,\chi$ | 预设中心半宽 / Preset half-widths $(0.13,0.014,0.085,0.095)$ |
| 边界 / Bounds | $[13,18],[0.05,0.45],[0.2,0.95],[0.1,0.95]$，固定 $x$ 符号 / fixed sign of $x$ |
| $M,\mu$ | $[985000,1015000],[8,12]$ |
| $\lambda,\sin\beta$ | $[0,360^\circ),[-1,1]$ |

取 $T=1,2,3,4$ 年，每年 365.25 天，在 $0,3T/8,T$ 采样。以 $\tau=tc^3/(GM)$ 表示时间，$\eta=\mu/M$。固定 $x$，用 [Peters 轨道平均损失](https://doi.org/10.1103/PhysRev.136.B1224) 作为弱场演化近似。每个区间用 12 个 RK4 步推进。各历元由 [Kerr 测地线](https://arxiv.org/abs/0906.1420) 计算三个基频的绝对值。

Use $T=1,2,3,4$ Julian years and sample at $0,3T/8,T$. With $\tau=tc^3/(GM)$ and $\eta=\mu/M$, integrate the weak-field Peters drift at fixed $x$ in twelve RK4 steps per interval. Each epoch evaluates three absolute Kerr geodesic frequencies. This approximation omits spin dependence of the flux and inclination evolution.

$$
\frac{dp}{d\tau}=-\frac{64\eta(1-e^2)^{3/2}}{5p^3}\left(1+\frac78e^2\right),\qquad
\frac{de}{d\tau}=-\frac{304\eta e(1-e^2)^{3/2}}{15p^4}\left(1+\frac{121}{304}e^2\right).
$$

## 观测和似然 / Data and likelihood

各历元同时取太极、LISA 和天琴六个复数通道。使用[等臂六链路约化响应](intrinsic44.md)，去掉共同延迟因子，取载频 $2|f_\phi|$ 和固定观测倾角 $57^\circ$。频率观测与通道噪声在此模型中独立。噪声倍率 $s=1,2$。九个频率误差标准差均为 $2.5s$ μHz。各期复增益 $C_k$ 两个分量独立服从标准正态，分别积分消去，不跨期连接相位。共同增益无法测量光度距离。

Use six complex A/E channels per epoch from Taiji, LISA and TianQin together. Evaluate the reduced equal-arm response at $2|f_\phi|$ with fixed ellipticity for $\iota=57^\circ$. The six directed links retain finite-arm effects and orbital positions. The common delay polynomial is divided out. Assume independently measured frequencies and complex channels. The nine frequency errors have standard deviation $2.5s$ μHz for $s=1,2$. Each noise quadrature has standard deviation $s$. Each complex gain has independent standard normal quadratures. Integrating out the three gains leaves no inter-epoch phase or distance information.

$$
h_k=1.25\left[\frac{1+\cos^2\iota}{2}R_{+,k}-i\cos\iota\,R_{\times,k}\right],\qquad y_k=C_k h_k+n_k,\qquad P_k=1+h_k^\dagger h_k/s^2 .
$$

$$
\log L=-\frac12\sum_{j=1}^{9}\left(\frac{f_j-f^{\rm obs}_j}{2.5s}\right)^2+
\sum_{k=1}^3\left(\frac{|h_k^\dagger y_k|^2}{2s^4P_k}-\log P_k\right)+{\rm const}.
$$

## 计算和检验 / Computation and calibration

先用局部频率线性化构建六维条件提议分布，另用等面积天格构建分层抽样提议。提议均混入均匀分布，逐样本用完整非线性似然和实际提议密度加权。初次 4,096 点。若有效样本量低于 250 或最大权重超过 4.5%，则用加宽的先导协方差重新提议，丢弃先导样本，改抽 8,192 点，最多两轮。未达标则隐藏区间。有效样本量不能排除漏峰。JSON 最后三列依次为归一权重、对数边缘似然和对数提议密度与先验密度比。显示注入值后导出才包含真值向量。种子始终保留。

Importance sampling uses conditional proposals from locally linearized frequencies and a stratified equal-area sky proposal. Both include uniform components. Reweight all 4,096 draws with the nonlinear likelihood and actual proposal density. ESS below 250 or peak weight above 4.5% triggers up to two independent 8,192-draw refinements with inflated pilot covariance. Each refinement discards its pilot. Failed diagnostics hide intervals. ESS cannot exclude missing modes. The last three JSON columns hold normalized weight, log marginal likelihood and log proposal-to-prior ratio. Revealing the injection includes it in the export. The seed remains reproducible throughout.

[模拟校准 / Simulation calibration](https://arxiv.org/abs/1804.06788) 用独立的 Python 先验预测注入。独立计算半长轴演化、基频、链路投影和 QR 积分。沿用同一星座坐标。全部 2,048 例纳入统计。下表为八维联合最高后验密度区域，坐标采用 $\sin\beta$。另检验各参数等尾区间。

Independent Python injections use DOP853 in semi-major axis and eccentricity, [pybhpt](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html) frequencies, a separate six-link projection and QR marginalization. Constellation coordinates are shared. The table includes all 2,048 trials at baseline noise and uses eight-dimensional highest-density regions in the flat coordinates including $\sin\beta$. Separate equal-tail marginal coverage is also checked.

| 轨道 / Orbit | 年 / Years | 50% | 90% | 90% 覆盖率的 Wilson 95% 区间 / Wilson 95% interval | 加密 / Retry |
|---|---:|---:|---:|---:|---:|
| 内侧 / Inner | 4 | 238/512 | 455/512 | 85.85%–91.31% | 100 |
| 外侧 / Outer | 4 | 255/512 | 466/512 | 88.22%–93.20% | 0 |
| 逆行 / Retrograde | 4 | 263/512 | 461/512 | 87.14%–92.34% | 3 |
| 内侧 / Inner | 1 | 250/512 | 442/512 | 83.08%–89.03% | 1 |

一年组首次覆盖率偏低。保持算法与先验不变，另取四组新种子，独立复查 1,024 例。90% 联合区域覆盖 919/1024，比例为 89.75%，95% Wilson 区间为 87.74%–91.46%。首批偏低结果没有在复查中重复，尚不能确认持续欠覆盖。四年组的结果仅适用于该模拟的局部先验。双倍噪声、自定轨道及真实信号没有相应保证。4,096 个独立复算点中，对数似然和基频最大绝对差分别小于 $7.64\times10^{-6}$ 和 $3.34\times10^{-6}$ μHz。这些差值衡量数值实现的一致性，物理模型误差仍然存在。

The initial one-year result was low. With four new seeds and the same priors and algorithm, the 90% region covered 919/1024 independent holdouts (89.75%, 95% Wilson interval 87.74%–91.46%). The second batch did not reproduce the shortfall. Persistent undercoverage remains unconfirmed. Four-year results are conditional on these synthetic local priors. Double noise, custom orbits and real sources remain uncalibrated. Across 4,096 cross-checks the maximum absolute differences in log likelihood and frequency were below $7.64\times10^{-6}$ and $3.34\times10^{-6}$ μHz respectively. This checks implementation agreement only.
