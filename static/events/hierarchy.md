# GWTC-3 双黑洞层次模型 / A hierarchical BBH model for GWTC-3

[打开分析 / Open the analysis](https://iphysresearch.github.io/gwlab/events/hierarchy.html) · [选择效应 / Selection effects](https://iphysresearch.github.io/gwlab/events/selection.html) · [权重归约 / Weight moments](https://iphysresearch.github.io/gwlab/events/hierarchy37.json)

## 读图 / Reading the plots

在默认门槛下，68 个事件共提供 1,589,766 条联合后验样本。模型将主星质量谱拆为下降幂律和固定位置的高斯峰。浅蓝和橙色边界分别圈出二维后验密度最高的 50% 和 90% 区域。点选网格或按方向键可查看一个参数组合的探测效率和有效样本量。勾选「全部网格」查看两端尾部。用「去掉此事件」查看单个事件如何改变结果。

At the default cuts the 68 events contribute 1,589,766 joint posterior draws. The model combines a power law and a Gaussian peak in source-frame primary mass. The light and amber outlines enclose the highest-density 50% and 90% regions. Click a cell or use the arrow keys to inspect efficiency and effective sample sizes. The focused view displays the probability in view without renormalizing the posterior. Select **Full grid** to see the tails. **Leave this event out** removes its likelihood and reduces the selection exponent by one.

| 默认设置 / Defaults | 中位数 / Median | 90% 等尾区间 / Equal-tailed interval |
| --- | ---: | ---: |
| 修正选择效应 / With selection, $\alpha$ | 2.77 | 2.42–3.14 |
| 省略选择项 / Selection term omitted, $\alpha$ | 0.89 | 0.56–1.24 |
| 修正后高斯峰占比 / With selection, $f$ | 10.5% | 6.1%–17.5% |

这些区间反映有限模型中的统计不确定性。分类、探测统计量、注入、波形和固定分布等系统误差没有进入区间。以 GW190521 为例，24,545 条样本中只有 12,043 条在模型域内，去掉这个事件会将斜率中位数从 2.771 提高到 2.843。边界选择值得单独研究。

These conditional intervals omit uncertainty in classification, search statistics, finite injections, waveform systematics and the fixed population distributions. For GW190521 only 12,043 of 24,545 samples lie inside the assumed domain. Removing this event increases the median slope from 2.771 to 2.843. The upper mass bound matters.

## 数据和筛选 / Data and sample cuts

数据取自 LVK 的 [GWTC-2.1 PE v2](https://doi.org/10.5281/zenodo.6513631) 和 [GWTC-3 PE v1](https://doi.org/10.5281/zenodo.5546663)。逐个核验文件 SHA-256 和样本数，读取 `*_mixed_cosmo.h5` 中 `C01:Mixed/posterior_samples` 的联合样本，检查探测器系与源系质量变换。使用 [GWOSC GWTC-2.1](https://gwosc.org/GWTC-2.1/) 和 [GWTC-3](https://gwosc.org/GWTC-3/) 目录字段筛选。请参考 [GWTC-2.1](https://arxiv.org/abs/2108.01045) 和 [GWTC-3](https://arxiv.org/abs/2111.03606) 论文的参数估计约定。公开页面仅提供归约权重和校验信息。

The LVK releases above provide the cosmologically reweighted joint PE samples. The reduction verifies the pinned sample counts, file SHA-256 values and the source-to-detector mass transformation. The selected sample is independent of the availability of a strain viewer. Later versions of these releases can differ.

- 90 个目录事件中，固定排除涉及中子星或分类不确定的 GW170817、GW190425、GW190814、GW190917_114630 和 GW200115_042309。另有 16 个 O3 事件的目录误警率不低于每年 1 次。余下 69 个候选事件提供 1,599,332 条样本，1,494,257 条在模型域内。这是本页采用的分类和筛选方案。
- We exclude the five named BNS, NSBH or ambiguous systems and 16 additional O3 events with catalog FAR at least one per year. The widest cuts retain 69 candidates with 1,599,332 draws in total, of which 1,494,257 are in support. The event classification is fixed.
- O1、O2 的目录网络信噪比下限为 9、10 或 11。默认值 10 进一步去掉 GW151012。O3 误警率必须低于每年 1 或 0.1 次。上页的 59 个事件采用目录点估计、10–70 太阳质量、质量比至少 0.5、红移小于 1 的窄域筛选。本页逐样本处理，允许更宽的支持域，不对目录质量点估计设门槛。
- O1/O2 use reported network SNR ≥ 9, 10 or 11. The default of 10 also excludes GW151012. O3 uses reported FAR strictly below 1 or 0.1 per year. The previous page selects 59 events using catalog point estimates of primary mass in [10,70), mass ratio at least 0.5 and redshift below 1. Here domain restrictions act on individual draws in a wider domain. Do not compare the two estimates as if only one correction had changed.

## 模型与先验回收 / Model and PE prior recycling

源系质量 $m=m_1$ 以太阳质量为单位。定义 $5\le m<100$，$q_0(m)=\max(0.1,3/m)$，$q=m_2/m\in[q_0,1]$。给定主星质量后，质量比均匀。自旋方向各向同性，两个幅度独立且在 $[0,0.95)$ 上均匀。源系单位共动体积并合率为常数，$p_z\propto (dV_c/dz)/(1+z)$ 在 $[0,1.5)$ 上归一化。采用平坦 ΛCDM，$\Omega_m=0.3065$，忽略辐射。主星质量分布为

$$
p_m(m\mid\alpha,f)=(1-f)\frac{m^{-\alpha}}{\int_5^{100}x^{-\alpha}dx}
+f\,\mathcal N_{[5,100)}(m\mid35,4^2).
$$

The primary mass $m$ is in source-frame solar masses. Both components are normalized over the same range. The mass ratio is uniform from $q_0(m)$ to 1. Spins are isotropic with independent magnitudes uniform on $[0,0.95)$. The redshift prior corresponds to constant source-frame rate per comoving volume, normalized up to 1.5 using flat ΛCDM with $\Omega_m=0.3065$ and negligible radiation. The Hubble scale cancels. The injection calculation integrates this density on 65,537 nodes with the trapezoidal rule.

宇宙学重加权样本的有效先验按探测器系两分量质量均匀处理。在共同支持域内，红移、自旋和其他未改变的先验相消。变量从 $(m,q,z)$ 变换到 $((1+z)m,(1+z)mq,z)$ 时，雅可比为 $m(1+z)^2$。对每个事件 $i$，在与群体参数无关的乘法常数范围内，

$$
B_i(\alpha,f)=\frac{1}{S_i}\sum_{s\in D_i}
\frac{p_m(m_s\mid\alpha,f)}
{(1-q_0(m_s))m_s(1+z_s)^2}.
$$

We treat the effective PE prior as uniform in detector-frame component masses. For the cosmologically reweighted draws the redshift and spin terms cancel on common support up to event constants. The denominator retains the detector-mass Jacobian and the conditional mass-ratio width. The sum includes in-support draws $D_i$ and divides by the total number $S_i$, so out-of-support draws contribute zero. Event-specific PE cutoffs, differences in waveform mixtures and small cosmology differences can affect results. This approximation cannot recover likelihood outside the sampled PE support.

## 注入与选择项 / Selection from injections

采用 LVK [T2100377 v2](https://doi.org/10.5281/zenodo.5636816) 的联合 BBH 注入文件，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名并归约。289,620 条保留注入中，233,078 条符合模型域。默认门槛恢复 4,782 条 O1/O2 和 30,894 条 O3 注入。权重使用文件的混合权重、采样密度和有效生成总数 73,280,198.73534885。采样密度按源系两分量质量、红移和两个笛卡尔自旋向量给出，相应雅可比不可省略。

$$
\xi=\frac{1}{N_{\rm gen}}\sum_{j\in{\rm found}\cap D}
\frac{w^{\rm mix}_j}{p_{{\rm draw},j}}
\frac{p_m(m_j\mid\alpha,f)p_z(z_j)}{m_j(1-q_0(m_j))}
\prod_{k=1}^2\frac{1}{4\pi\cdot0.95\,a_{kj}^2}.
$$

The combined LVK BBH release retains 289,620 injections. The model support contains 233,078. The default recovery cuts select 4,782 O1/O2 and 30,894 O3 injections. The formula uses the effective generated count from the file. The proposal density uses source-frame component masses and Cartesian spin components. For O1/O2 we threshold semianalytic optimal network SNR. For O3 we threshold the smallest FAR from cWB, GstLAL, MBTA, PyCBC BBH and PyCBC Hyperbank. Catalog statistics differ from the injection cuts, especially in O1/O2. These cuts approximate selection and cannot undo prior catalog incompleteness.

给定 $N$ 个入选事件，群体参数后验为

$$
p(\alpha,f\mid d,N)\propto \pi(\alpha,f)\,\xi(\alpha,f)^{-N}
\prod_{i=1}^N B_i(\alpha,f).
$$

该式按事件数条件化，不推断绝对并合率。橙色曲线省略选择项，仅用于对照。采用 140 × 100 个等面积中点网格，$\alpha$ 在 $[-1,6]$ 上均匀，$f$ 在 $[0,1]$ 上默认均匀，可切换到 $\mathrm{Beta}(1,5)$。离散质量累加得到最高密度区域，边缘分位数在格内线性插值。

The conditional model fixes the event count and infers no absolute merger rate. The orange control omits $\xi^{-N}$. The grid has 140 × 100 equal-area midpoint cells. The prior on $\alpha$ is uniform on $[-1,6]$. The prior on $f$ is uniform on $[0,1]$ or Beta(1,5). Marginal quantiles interpolate within bins. Credible regions accumulate cells by decreasing probability mass. The CSV stores normalized cell masses with selection, without selection and with the chosen event toggled.

## 诊断与核验 / Diagnostics and validation

每个事件和每个注入门槛均保存幂律与高斯分量的权重和、平方和、交叉乘积和。任意峰占比的混合权重平方和包含 $2f(1-f)\sum_j w_{j,P}w_{j,G}$。据此计算 $\mathrm{ESS}=(\sum_jw_j)^2/\sum_jw_j^2$。页面标出注入 ESS 低于 $4N$ 或任一事件 ESS 低于 50 的后验占比。这些经验阈值用于提示有限采样风险。

The stored sums, squares and cross-products reproduce the mixed-weight Kish ESS on the slope grid. ESS measures weight concentration and ignores chain autocorrelation. The warning thresholds are diagnostics. The displayed $N/\sqrt{\mathrm{ESS}_{\rm inj}}$ estimates pointwise log-selection noise under a Poisson approximation. It omits intercell covariance and is not propagated into the intervals. At the default joint mode $(2.775,0.095)$, efficiency is 0.364%, injection ESS is 14,639 and the smallest event ESS is 1,325 for GW200216_220804. The log-selection estimate is 0.56.

原始文件独立复核覆盖 69 个事件、全部门槛的注入及所有斜率节点。复核通过源系次星质量密度、独立嵌套数值积分和三次样条重算。混合权重 ESS 在四个参数点直接检查。默认、无选择修正和去除 GW190521 三种 14,000 格后验，与浏览器计算的总变差距离均低于 $2\times10^{-8}$。这些是数值一致性检查，不能验证天体物理假设。

An independent audit reads the original HDF5 files, uses the conditional secondary-mass density, nested quadrature and cubic splines, and checks all slope nodes and four mixed-weight ESS points for each event and injection cut. Total variation distances from the browser implementation are below $2\times10^{-8}$ for the three default grids. This checks numerical consistency only. A repeated reduction yielded the same SHA-256, `52b73a0c5e1835116ba14c055c1c55e8fab84778dd210662b040bd566cf0e046`.

### 方法文献 / Methods

- [Mandel, Farr & Gair on selection bias](https://arxiv.org/abs/1809.02063) · [Thrane & Talbot on hierarchical inference](https://arxiv.org/abs/1809.02293)
- [LVK GWTC-3 population analysis](https://arxiv.org/abs/2111.03634) · [Tiwari on injection estimates](https://doi.org/10.1088/1361-6382/aac89d)
- [Farr on finite injection accuracy](https://doi.org/10.3847/2515-5172/ab1d5f) · [Essick on mixture weights](https://doi.org/10.3847/2515-5172/ac2ba7)
