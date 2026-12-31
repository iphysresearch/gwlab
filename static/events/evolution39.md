# GWTC-3 质量、自旋与并合率的联合演化 / Joint evolution of mass, spin and merger rate

[打开实验 / Open the experiment](https://iphysresearch.github.io/gwlab/events/evolution39.html) · [公开后验归约 / Reduced posterior](https://iphysresearch.github.io/gwlab/events/evolution39.json) · [固定质量与自旋分布的实验 / Fixed mass and spin distributions](https://iphysresearch.github.io/gwlab/events/evolution38.html)

## 先看结论 / Interpretation

在这组假设下，68 个双黑洞候选事件偏向高红移处更高的 35 太阳质量峰占比和更大的平均自旋幅度。两者同时增加的后验概率约为 72.4%。**两项变化量的 90% 等尾区间均包含零。** 对高红移行为的约束受端点先验、线性演化假设及选择模型影响。不能据此声称已探测到质量或自旋分布的演化。

Under the model below, 68 binary black hole candidates favor a larger fraction in the 35-solar-mass peak and a higher mean spin magnitude at larger redshift. The posterior probability of both increasing is about 72.4%. **Both 90% equal-tailed intervals include zero.** The high-redshift behavior depends on the endpoint priors, linear evolution law and selection model. These results do not establish a detection of either population trend.

| 参数 / Parameter | 默认中位数 / Median | 90% 等尾区间 / Equal-tailed interval | 选择项标准差 / $\sigma_{\rm sel}$ |
| --- | ---: | ---: | ---: |
| 峰占比变化 / Change in peak fraction $\Delta f$ | 0.140 | [−0.045, 0.402] | 0.008 |
| 平均自旋幅度变化 / Change in mean spin magnitude $\Delta\mu$ | 0.132 | [−0.075, 0.260] | 0.014 |
| 主星质量幂律指数 / Primary mass exponent $\alpha$ | 3.03 | [2.60, 3.51] | 0.029 |
| 并合率演化指数 / Rate exponent $\kappa$ | 1.93 | [0.08, 3.94] | 0.140 |

两个变化量均取 $z=1.5$ 处的极限值减去 $z=0$ 处的值。峰占比增加 0.140 代表上升 14.0 个百分点。在传播注入构成不确定性后，$P(\Delta f>0)=86.1\%$，$P(\Delta\mu>0)=84.4\%$。采用一次固定的选择效率估计时，两者同时增加的概率为 72.9%。这些概率不等同于演化模型相对静态模型的后验赔率。

Both changes use the limiting value at $z=1.5$ minus the local value at $z=0$. A change of 0.140 in $f$ is 14 percentage points. With injection composition uncertainty propagated, $P(\Delta f>0)=86.1\%$ and $P(\Delta\mu>0)=84.4\%$. The fixed-efficiency estimate gives a 72.9% probability of both trends being positive. These sign probabilities do not compare the evidence for an evolving model with a static one.

## 如何操作 / Working with the plots

1. 选择「演化量」查看两个端点差值的联合后验。「同一红移」随滑块重算该处的 $f$ 与 $\mu$。其余两幅图展示每项变化与 $\kappa$ 的关系。改变红移只改变读数和相应投影。
2. 地图按格内概率着色，轮廓按密度从高到低依次圈入至少 50% 和 90% 的概率，同密度格同时计入。$\rho$ 为所示两个参数的样本 Pearson 相关系数。方向键或点选可移动游标，Home 键回到概率最高的格子。紫线是选中格内最靠近格心的一组联合参数，按格宽归一化距离。空格不画紫线。青色带是逐红移的 90% 点区间。
3. 切换「固定效率估计」与「传播注入不确定性」，比较区间和方差。CSV 每行保留同一份样本的所有参数，便于复算紫线。两个模式分别抽取等权样本，不要把相同行号当成配对样本。

Choose **Trends** for the endpoint differences or **At z** for the joint distribution of $f(z)$ and $\mu(z)$. The other projections pair each trend with $\kappa$. Moving the redshift slider reads the model without changing the event sample. Contours include at least 50% and 90% of the probability using highest-density bins, with ties included. The displayed $\rho$ is the sample Pearson correlation. Click or use arrow keys to inspect one bin. Home returns to the most populated bin. The violet curves trace a single joint draw nearest the bin center in bin-width units. An empty bin has no such draw. Teal bands are pointwise 90% intervals. CSV rows preserve within-draw correlations. Draw numbers do not pair samples between the two selection modes.

## 输入 / Inputs

- LVK [GWTC-2.1 PE v2](https://doi.org/10.5281/zenodo.6513631) 与 [GWTC-3 PE v1](https://doi.org/10.5281/zenodo.5546663) 的宇宙学重加权联合样本 `C01:Mixed/posterior_samples`。沿用 [v3.7 的默认目录筛选及文件校验值](https://iphysresearch.github.io/gwlab/events/hierarchy37.json)，逐事件核对 SHA-256 和样本量。68 个事件共有 1,589,766 条样本，1,485,131 条在模型域内。
- The LVK mixed cosmologically reweighted PE files supply 1,589,766 joint draws from 68 events, of which 1,485,131 lie inside the model. We verify counts and SHA-256 values and apply the [same cuts](https://github.com/iphysresearch/gwlab/blob/v3.7/static/events/hierarchy.md) as the previous experiment. We use catalog network SNR at least 10 in O1/O2 and FAR below one per year in O3, with five fixed exclusions for neutron-star or ambiguous systems. See [GWTC-2.1](https://arxiv.org/abs/2108.01045) and [GWTC-3](https://arxiv.org/abs/2111.03606) for PE assumptions.
- LVK [LIGO-T2100377 v2](https://doi.org/10.5281/zenodo.5636816) 的 O1+O2+O3 双黑洞联合注入文件，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 重加权和归约。在模型域内，O1/O2 以半解析最优网络信噪比至少 10 恢复 4,782 条，O3 以五条搜索管线的最小误警率每年低于 1 次恢复 30,894 条。注入门槛对真实目录选择只有近似意义。
- We transform the combined LVK BBH injection file under CC BY 4.0. In the model domain the O1/O2 semianalytic optimal SNR cut yields 4,782 recoveries. O3 yields 30,894 using the lowest FAR across cWB, GstLAL, MBTA, PyCBC BBH and PyCBC Hyperbank. These proxy thresholds and fixed event classifications limit physical interpretation.

## 六参数模型 / Six-parameter model

主星源系质量 $m$ 以太阳质量为单位，$5\le m<100$。质量比 $q=m_2/m$ 在 $[q_0,1]$ 上均匀，$q_0=\max(0.1,3/m)$。记 $u=z/1.5$。质量幂律斜率为 $-\alpha$。高斯峰中心和宽度固定，峰占比 $f$ 随红移变化。

$$
f(z)=(1-u)f_0+u f_{1.5},\qquad
p_m(m\mid z)=
(1-f(z))\frac{m^{-\alpha}}{\int_5^{100}x^{-\alpha}\,dx}
 + f(z)\mathcal{N}_{[5,100)}(m\mid35,4^2).
$$

Source-frame primary mass is in solar masses. The mass ratio is conditionally uniform on $[q_0,1]$. The power-law slope, peak position and width remain fixed with redshift. The peak fraction changes linearly between its endpoints.

两个黑洞的自旋幅度在给定红移下独立同分布，自旋方向各向同性。设 $a_\star=0.95$，$g_c$ 为缩放到 $[0,a_\star)$ 且均值为 $c$ 的 Beta 分布。高自旋分量权重 $s$ 由平均幅度 $\mu$ 确定。

$$
g_c(a)=\frac{b_c}{a_\star}(1-a/a_\star)^{b_c-1},\qquad b_c=a_\star/c-1,
$$
$$
\mu(z)=(1-u)\mu_0+u\mu_{1.5},\qquad
s(z)=\frac{\mu(z)-0.12}{0.30},\qquad
p_a(a\mid z)=(1-s(z))g_{0.12}(a)+s(z)g_{0.42}(a).
$$

Conditional on redshift, each spin magnitude is drawn independently from this two-component mixture. Directions are isotropic. The parameter $\mu$ measures mean dimensionless spin magnitude. The model does not infer spin tilts or use aligned effective spin as a proxy for magnitude. Mass and spin can correlate through redshift. We impose independence at fixed redshift.

单位共动体积的源系并合率比为 $R(z)/R(0)=(1+z)^\kappa$。设 $p_0(z)\propto (dV_c/dz)/(1+z)$，在 $0\le z<1.5$ 上归一化，取平坦 ΛCDM，$\Omega_m=0.3065$。红移概率密度为

$$
p_z(z\mid\kappa)=p_0(z)(1+z)^\kappa/Z_\kappa,\qquad
Z_\kappa=\int_0^{1.5}p_0(z)(1+z)^\kappa\,dz .
$$

The source-frame rate density per comoving volume scales as $(1+z)^\kappa$. Time dilation contributes $(1+z)^{-1}$ to $p_0$. The Hubble scale cancels under normalization. The six independent uniform hyperpriors are $\alpha\in[1,5.8]$, $\kappa\in[-5.25,10.25]$, $f_0,f_{1.5}\in[0,0.5]$ and $\mu_0,\mu_{1.5}\in[0.12,0.42]$. These bounds and the mixture components are modeling choices.

六项超先验均独立均匀。$\alpha$ 取 1 至 5.8，$\kappa$ 取 −5.25 至 10.25，两个峰占比端点各取 0 至 0.5，两个平均自旋幅度端点各取 0.12 至 0.42。这些界限来自模型设定。与上一页的自旋分布族和先验也有差别，不能把两个页面之间的差异完全归因于演化。

## 先验回收与选择项 / Prior recycling and selection

按公布的宇宙学重加权版本，将有效 PE 先验近似为探测器系分量质量均匀、自旋幅度均匀、自旋方向各向同性和红移密度 $p_0$。探测器系分量质量到 $(m,q)$ 的密度变换保留 $m(1+z)^2$。忽略与超参数无关的事件常数后，

$$
B_i(\Lambda)=\frac{1}{S_i}\sum_{j\in D_i}
 \frac{p_m(m_j\mid z_j)}{m_j(1-q_{0j})(1+z_j)^2}
 \frac{(1+z_j)^\kappa}{Z_\kappa}
 \prod_{k=1}^2 a_\star p_a(a_{kj}\mid z_j).
$$

The effective PE prior uses uniform detector-frame component masses, uniform spin magnitudes and cosmologically reweighted redshift. The Jacobian in the denominator converts detector-frame component masses to $(m,q)$. We sum over in-domain draws $D_i$ but divide by the original count $S_i$. Event-specific PE bounds, waveform choices and prior approximations remain sources of systematic error.

注入采样密度按源系分量质量、红移及两个笛卡尔自旋向量给出。$N_{\rm gen}=73\,280\,198.73534885$ 取自归档。保留注入混合权重、质量和自旋雅可比。给定 68 次探测，绝对并合率归一化相消。

$$
\xi_b(\Lambda)=\frac{1}{N_{\rm gen}}\sum_{j\in\mathrm{found}\cap D}
  r_{bj}\frac{w^{\rm mix}_j}{p_{{\rm draw},j}}
  \frac{p_m(m_j\mid z_j)p_z(z_j\mid\kappa)}{m_j(1-q_{0j})}
  \prod_{k=1}^{2}\frac{p_a(a_{kj}\mid z_j)}{4\pi a_{kj}^2},
$$

$$
p_b(\Lambda\mid d,N)\propto
\pi(\Lambda)\,\xi_b(\Lambda)^{-68}\prod_{i=1}^{68}B_i(\Lambda).
$$

The proposal uses source component masses, Cartesian spin vectors and redshift. We retain the archived mixture weights, effective generated count, mass Jacobian and Cartesian spin factors. Conditioning on $N=68$ removes the absolute rate.

## 如何传播有限注入的不确定性 / Propagating finite injection uncertainty

固定估计取全部 $r_{bj}=1$。重采样模式将 O1/O2 与 O3 分层，各层独立生成均值为 1 的指数随机数，再除以层内样本均值，等价于将 Dirichlet$(1,\ldots,1)$ 权重乘以该层恢复总数。每次重采样为每条注入生成一个权重，所有参数组共用，保留不同位置的选择效率估计之间的相关性。

For the fixed estimate all multipliers are one. In the Bayesian bootstrap, independently within each era, we scale Dirichlet$(1,\ldots,1)$ weights to sum to the recovered count. One draw of these multipliers is reused across the entire hyperparameter space, preserving correlations in the selection function. Seed 3902026 produces 128 realizations. Each conditional posterior is normalized separately, then combined with equal weights.

$$
p_{\rm mix}=\frac{1}{128}\sum_b p_b,\qquad
\sigma^2=\mathbb E_b[\mathrm{Var}_{p_b}(X)]
+\underbrace{\mathrm{Var}_b[\mathbb E_{p_b}(X)]}_{\sigma_{\rm sel}^2}.
$$

这是按校准样本传播误差的模块化方法。天体事件不会反向调整校准重采样的权重。固定各期恢复总数、搜索门槛和注入支持域，未传播恢复计数、背景污染、波形系统误差、事件样本有限性或模型失配。$\sigma_{\rm sel}$ 仅表示不同选择函数导致的后验均值散布。对 $\kappa$，该项约占总方差的 1.44%。

This modular propagation conditions on the recovered counts and input search model. Astrophysical observations do not reweight the calibration realizations. The between-replicate variance accounts for about 1.44% of total variance in $\kappa$. It excludes count uncertainty, search systematics, background contamination, finite PE chains and model misspecification. The exercise does not provide a full joint posterior over the astrophysical model and the search pipeline.

## 数值核验 / Numerical checks

- 网格采用 48 × 62 个 $\alpha,\kappa$ 中点。每格使用 2,048 个独立扰动 Sobol 序列点，积分四个端点参数。合计 6,094,848 组参数。利用质量混合对 $f$ 的一次依赖和两个自旋密度乘积对 $s$ 的二次依赖，预先归约出 18 个系数。所有超参数共享同一批原始联合样本。
- The 48 × 62 midpoint lattice uses a separately scrambled 2,048-point Sobol sequence per cell for the four endpoint parameters, starting at seed 3907000. The mass mixture is linear in $f$ and the pair of spin densities is quadratic in $s$. Their product yields 18 coefficients from three mass and six spin endpoint monomials. This expansion is algebraic.
- 对 128 组分层抽取的显示参数，独立读取原始 HDF5，按直接概率密度和嵌套积分复算。68 项事件权重最大相对误差为 $2.55\times10^{-10}$ 以内，129 种选择函数最大相对误差为 $7.36\times10^{-9}$ 以内。抽查点的最小事件 ESS 约为 51，最小注入 ESS 约为 1,257。抽查不保证整个支持域均有足够的有效样本。
- Independent direct-density evaluation on 128 systematically spaced exported draws reads the raw HDF5 files and uses nested cosmological quadrature. Maximum relative errors are below $2.55\times10^{-10}$ across the 68 event terms and $7.36\times10^{-9}$ across 129 efficiency estimates. The smallest event and injection weight ESS in those checks are about 51 and 1,257. These local checks cannot establish adequate support everywhere.
- 对照计算使用 24 × 31 网格、每格 8,192 点，另换扰动种子。两次积分的四项符号概率最大变化小于 0.19 个百分点。这个检验不涉及区间覆盖率。
- An alternative 24 × 31 lattice with 8,192 Sobol points per cell and a different scramble changes the four sign probabilities by less than 0.19 percentage points. It checks numerical sensitivity only.
- 概率和方差使用完整积分。页面与 CSV 各模式保留 24,576 条系统等权重采样，可能重复，不能按同等数量的独立探测或独立链样本解释。端点和变化量按经验分位数作图，$\alpha,\kappa$ 在网格内按常密度插值。复算六项标准差时，显示样本与完整积分最大相对差约 0.88%。
- Probabilities and variances use the full integration. Charts and CSV use 24,576 systematic equal-weight resamples per mode. Repeated rows are possible. The sample count does not measure independent detections or chain ESS. Empirical quantiles describe the endpoints and their changes. Quantiles of $\alpha,\kappa$ interpolate within each lattice bin. The largest relative standard-deviation difference between these resamples and full integration is about 0.88%.

### 参考文献 / References

- [LVK GWTC-3 population analysis](https://arxiv.org/abs/2111.03634) · [Mandel, Farr & Gair on selection effects](https://arxiv.org/abs/1809.02063)
- [Rubin, The Bayesian Bootstrap](https://doi.org/10.1214/aos/1176345338) · [Farr on injection accuracy](https://doi.org/10.3847/2515-5172/ab1d5f) · [Essick on injection mixture weights](https://doi.org/10.3847/2515-5172/ac2ba7)
