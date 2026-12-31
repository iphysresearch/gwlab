# GWTC-3 双黑洞群体演化 / Binary black hole population evolution

[打开分析 / Open the analysis](https://iphysresearch.github.io/gwlab/events/evolution38.html) · [归约网格 / Reduced grid](https://iphysresearch.github.io/gwlab/events/evolution38.json) · [前一实验的样本筛选 / Sample cuts](https://github.com/iphysresearch/gwlab/blob/v3.7/static/events/hierarchy.md)

## 并合率假设如何影响质量谱？ / How does rate evolution affect the mass spectrum?

在相同的 68 个事件和同一套选择修正下，假设源系并合率恒定时，主星质量幂律斜率 $\alpha$ 的后验中位数为 2.77。让并合率随红移变化后，斜率中位数升至 3.22。质量较大的双黑洞可在更远处被探测到。在本模型内，增加远处并合的相对数量会改变观测样本中的质量构成。默认网格给出的 $\alpha$ 与并合率指数 $\kappa$ 的后验 Pearson 相关系数约为 0.61。

With the same 68 events and the same selection model, the posterior median primary-mass slope rises from 2.77 for a constant rate to 3.22 when the rate can evolve. More massive binaries can be detected at larger distances. Increasing the relative weight of distant mergers changes the mass mix in a detected sample. The default posterior correlation between $\alpha$ and $\kappa$ is about 0.61.

| 默认均匀超先验 / Default uniform hyperpriors | 中位数 / Median | 90% 等尾区间 / Equal-tailed interval |
| --- | ---: | ---: |
| 主星质量斜率 / Primary mass slope $\alpha$ | 3.22 | 2.77–3.69 |
| 平均自旋幅度 / Mean spin magnitude $\mu$ | 0.246 | 0.187–0.316 |
| 并合率指数 / Merger-rate exponent $\kappa$ | 3.01 | 1.25–4.69 |
| 并合率比 / Rate ratio $R(1)/R(0)$ | 8.08 | 2.38–25.84 |

这些是有限模型下的条件区间。**只有单位共动体积的源系并合率随红移变化。** 质量分布和自旋分布均不随红移变化，模型不估计绝对并合率。若对 $\kappa$ 改用零均值、标准差为 2 的截断正态先验，其中位数降至 2.36。页面给出的 $P(\kappa>0)$ 仅属于所选先验下的连续演化模型，不能当作两个模型的后验赔率或探测显著性。

These are conditional intervals for a restricted model. **Only the source-frame rate per comoving volume evolves with redshift.** The mass and spin distributions remain fixed across redshift. Conditioning on the count removes the absolute rate. A truncated zero-mean normal prior with standard deviation 2 moves the median $\kappa$ to 2.36. The displayed $P(\kappa>0)$ describes the selected continuous model. It does not give model odds or a detection significance.

## 如何读图 / Reading the plots

- 选择两项参数，热图对其余参数做边缘化。轮廓按概率密度从高到低圈出 50% 和 90% 的概率。局部视野保留原始归一化。ρ 使用完整网格。点选格子或按方向键移动，第三个显示参数随该格的条件峰值变化。Home 键返回三维后验峰值。
- Select two axes. The map marginalizes the remaining parameters. Contours enclose 50% and 90% of the probability in highest-density cells. Zooming preserves the global normalization and correlation. Clicking or using arrow keys sets the hidden grid parameter to its conditional mode. Home returns to the three-dimensional posterior peak.
- 蓝绿色曲线展示自由演化模型的边缘概率密度。橙色虚线对应固定 $\kappa=0$ 后重新归一化的条件模型。指数图中的橙色竖线表示点质量。下方调节红移只改变读数，既不修改事件样本，也不重新拟合。
- Teal curves show marginal densities. Amber dashes give the model conditioned on $\kappa=0$ and normalized separately. The vertical amber line in the exponent plot marks a point mass. The redshift slider reads off a pointwise posterior band and the ratio at the cursor. It does not alter the sample or refit the model. At $z=1.5$ the graph shows the limiting value at the model boundary.

## 数据与筛选 / Inputs and selection

采用 LVK [GWTC-2.1 PE v2](https://doi.org/10.5281/zenodo.6513631) 和 [GWTC-3 PE v1](https://doi.org/10.5281/zenodo.5546663) 的宇宙学重加权联合样本 `C01:Mixed/posterior_samples`。沿用 [v3.7 事件清单及校验值](https://iphysresearch.github.io/gwlab/events/hierarchy37.json) 的默认筛选。O1/O2 采用目录网络信噪比至少 10，O3 采用目录误警率每年低于 1 次，并固定排除 GW170817、GW190425、GW190814、GW190917_114630 和 GW200115_042309。68 个事件共含 1,589,766 条样本，1,485,131 条处于模型域内。

We use the LVK cosmologically reweighted mixed PE samples linked above. SHA-256 values and sample counts are checked against the previous reduction. The default O1/O2 catalog SNR cut is 10. The O3 catalog FAR cut is strictly below one per year. We retain the five fixed exclusions above. The 68 events supply 1,589,766 joint draws, with 1,485,131 inside the model domain. See the [GWTC-2.1](https://arxiv.org/abs/2108.01045) and [GWTC-3](https://arxiv.org/abs/2111.03606) parameter estimation descriptions.

选择函数使用 LVK [LIGO-T2100377 v2](https://doi.org/10.5281/zenodo.5636816) 的 O1+O2+O3 联合 BBH 注入，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名并重加权、归约。O1/O2 用半解析最优网络信噪比筛选，恢复 4,782 条。O3 采用 cWB、GstLAL、MBTA、PyCBC BBH 和 PyCBC Hyperbank 的最小误警率，恢复 30,894 条。上述统计量与目录筛选并不完全等价。

The LVK combined BBH injection file is transformed into a reduced selection likelihood under CC BY 4.0. We recover 4,782 O1/O2 injections using semianalytic optimal network SNR and 30,894 O3 injections using minimum FAR across the five searches above. These thresholds approximate catalog selection. The input is already a selected catalog, and we do not model uncertain event membership.

## 群体模型 / Population model

源系主星质量 $m$ 以太阳质量为单位，在 $[5,100)$ 上取归一化幂律和截断高斯的混合。质量比 $q=m_2/m$ 在 $[q_0(m),1]$ 上均匀，$q_0(m)=\max(0.1,3/m)$。高斯峰占比 $f$ 在 $[0,1]$ 上均匀，并在似然中积分消去。

$$
p_m(m\mid\alpha,f)=(1-f)\frac{m^{-\alpha}}{\int_5^{100}x^{-\alpha}\,dx}
  +f\,\mathcal{N}_{[5,100)}(m\mid35,4^2).
$$

The primary mass in source-frame solar masses follows a power law plus a truncated Gaussian. The conditional mass ratio is uniform from $q_0$ to 1. Both mass components normalize on $[5,100)$. The Gaussian fraction $f$ has a uniform prior on $[0,1]$ and is marginalized in the likelihood.

两个自旋方向各向同性。两个幅度 $a_j$ 相互独立，并服从相同的缩放 Beta 分布。这里 $\mu$ 表示单个黑洞的平均无量纲自旋幅度，取向投影后的 $\chi_{\mathrm{eff}}$ 是另一种量。

$$
a_\star=0.95,\qquad b=a_\star/\mu-1,\qquad
p_a(a\mid\mu)=\frac{b}{a_\star}(1-a/a_\star)^{b-1},\quad 0\le a<a_\star .
$$

Spin directions are isotropic. Each independent magnitude follows the same scaled Beta$(1,b)$ law with mean $\mu$. This parameter measures the dimensionless spin magnitude of a component. Inferring it does not directly constrain the aligned effective spin $\chi_{\mathrm{eff}}$ or a spin tilt distribution.

每单位共动体积和源系时间的并合率满足 $R(z)/R(0)=(1+z)^\kappa$。红移分布在 $[0,1.5)$ 上归一化，包含源系时间到观测时间的转换。采用平坦 ΛCDM，$\Omega_m=0.3065$，忽略辐射，哈勃常数在归一化时相消。

$$
p_0(z)\propto\frac{dV_c/dz}{1+z},\qquad
Z_\kappa=\int_0^{1.5}p_0(z)(1+z)^\kappa\,dz,\qquad
p_z(z\mid\kappa)=\frac{p_0(z)(1+z)^\kappa}{Z_\kappa}.
$$

The source-frame rate per comoving volume scales as $(1+z)^\kappa$. Both $p_0$ and $p_z$ normalize on $[0,1.5)$. Time dilation contributes $(1+z)^{-1}$. We adopt flat ΛCDM with $\Omega_m=0.3065$ and negligible radiation. The Hubble scale cancels. The reduction uses 65,537 integration nodes.

## 后验回收与注入 / PE recycling and injection weights

在共同支持域内，混合后验的有效先验按探测器系分量质量均匀、自旋幅度均匀且方向各向同性、红移密度 $p_0$ 处理。质量雅可比为 $m(1+z)^2$。除去与超参数无关的事件常数，事件项为

$$
B_i=\frac{1}{S_i}\sum_{s\in D_i}
 \frac{p_m(m_s\mid\alpha,f)}
 {m_s(1-q_0(m_s))(1+z_s)^2}\,
 \frac{(1+z_s)^\kappa}{Z_\kappa}
 \prod_{j=1}^2 a_\star p_a(a_{js}\mid\mu).
$$

The effective PE prior is approximated as uniform in detector-frame component masses, isotropic in spin direction, uniform in magnitude and cosmologically reweighted to $p_0(z)$. The mass Jacobian is $m(1+z)^2$. The sum includes only in-domain draws $D_i$ and divides by the original count $S_i$. Event constants cancel. This approximation cannot reconstruct likelihood outside the support of each PE run.

注入采样密度使用源系两分量质量、红移和笛卡尔自旋分量。每一格均同时重算事件重加权和选择效率。$N_{\rm gen}=73\,280\,198.73534885$ 取自归档的有效生成总数。

$$
\xi=\frac{1}{N_{\rm gen}}\sum_{s\in\mathrm{found}\cap D}
 \frac{w^{\rm mix}_s}{p_{{\rm draw},s}}
 \frac{p_m(m_s\mid\alpha,f)\,p_z(z_s\mid\kappa)}
 {m_s(1-q_0(m_s))}
 \prod_{j=1}^2\frac{p_a(a_{js}\mid\mu)}{4\pi a_{js}^2}.
$$

The injection density uses source component masses, Cartesian spins and redshift. We apply the archived mixture weights and effective generated count. The Cartesian spin factors and the mass Jacobian convert the population density into the proposal measure. The conditional posterior for $N=68$ is

$$
p(\alpha,\mu,\kappa\mid d,N)\propto\pi(\alpha,\mu,\kappa)
 \int_0^1\frac{\prod_{i=1}^{68}B_i(\alpha,\mu,\kappa,f)}
 {\xi(\alpha,\mu,\kappa,f)^{68}}\,df .
$$

每格用 128 个 Gauss–Legendre 节点同时积分分子与选择项的比值。仅在报告游标处的 $\xi$ 和 ESS 时，才使用 $f$ 的条件均值。以均值代替积分会改变后验。

We integrate the complete ratio at 128 Gauss–Legendre nodes per cell. The cursor diagnostics use the conditional mean of $f$ at that cell. The posterior itself retains the dependence of the selection term on $f$ throughout the integral.

## 网格、风险与复核 / Grid, diagnostics and checks

| 参数 / Parameter | 边界 / Bounds | 步长 / Step | 超先验 / Hyperprior |
| --- | --- | ---: | --- |
| $\alpha$ | [1, 5] | 0.1 | 均匀 / Uniform |
| $\mu$ | [0.05, 0.475] | 0.0125 | 均匀或对数均匀 / Uniform or log-uniform |
| $\kappa$ | [−4.6875, 7.6875] | 0.375 | 均匀或截断正态 / Uniform or truncated normal $\mathcal{N}(0,2^2)$ |

- 44,880 个中点格子在归一化前乘以所选超先验。分位数按格内密度常数插值。CSV 的 `p_cell`、`p_kappa0`、`p_split_a`、`p_split_b` 分别为完整模型、固定并合率和两种分组选择估计的归一化格概率。分组只替换选择项，同一批 68 个事件始终保留。
- Apply the selected hyperprior to 44,880 equal-volume midpoint cells. Interpolate quantiles with constant within-cell densities. The four probability columns in the CSV normalize separately for the full, constant-rate and two split-injection fits. Each split retains the same events. Seed 3802026 splits recovered injections within O1/O2 and O3 into equal halves. Each half receives twice the original injection weights.
- 用 $\mathrm{ESS}=(\sum w)^2/\sum w^2$ 诊断重加权集中程度，保留两个质量分量的交叉项。完整后验中，注入 ESS 低于 $4N$ 的概率不足 0.001%，任一事件 ESS 低于 50 的概率约为 0.37%。游标处的选择项对数误差近似 $N/\sqrt{\mathrm{ESS}_{\rm inj}}$。这些指标忽略链自相关和格间协方差。
- Kish ESS includes the mass mixture cross term. Risk probabilities integrate over $f$ and all grid parameters. At the default 3D mode the conditional-mean diagnostics give injection ESS 4,848 and minimum event ESS 251 for GW190805_211137. The pointwise Poisson estimate of log-selection noise is about 0.98. Thresholds are heuristic. One random split cannot propagate the full Monte Carlo uncertainty.
- 独立读取原始 HDF5，改用次星质量条件密度、嵌套积分及三次样条，按 192 个 $f$ 节点复核全部格子。三组后验与发布网格的总变差距离均低于 $1.3\times10^{-6}$。逐轴将步长减半后，359,040 格默认模型的 5%、50%、95% 分位数最大变化依次为 0.00237、0.000264、0.00767 以内。
- An independent raw-HDF5 calculation uses the conditional secondary-mass density, nested quadrature, a cubic spline and 192 nodes in $f$. Full and split posterior total variation distances are below $1.3\times10^{-6}$ relative to the distributed grid. Halving every axis step gives 359,040 cells. Maximum shifts among the 5th, 50th and 95th percentiles are below 0.00237 for $\alpha$, 0.000264 for $\mu$ and 0.00767 for $\kappa$. These tests assess numerical consistency. They do not establish physical completeness, interval coverage or agreement with the full LVK analysis.

数据文件 SHA-256 / Data SHA-256

`891f1f2734d0a60cf15c07e7facaa5ce993133805030aa7a8cec423e6d909691`

### 方法文献 / Methods

- [Mandel, Farr & Gair on selection bias](https://arxiv.org/abs/1809.02063) · [Thrane & Talbot on hierarchical inference](https://arxiv.org/abs/1809.02293)
- [LVK GWTC-3 population analysis](https://arxiv.org/abs/2111.03634) · [Tiwari on injection integration](https://doi.org/10.1088/1361-6382/aac89d)
- [Farr on finite injection accuracy](https://doi.org/10.3847/2515-5172/ab1d5f) · [Essick on mixture weights](https://doi.org/10.3847/2515-5172/ac2ba7)
