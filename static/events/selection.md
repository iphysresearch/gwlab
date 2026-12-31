# GWTC-3 选择效应实验 / Selection effects in GWTC-3

[打开实验 / Open the experiment](https://iphysresearch.github.io/gwlab/events/selection.html) · [输入摘要 / Aggregates](selection36.json) · [目录和应变 / Catalog and strain](GWTC3.md)

## 读图 / Reading the plots

质量分布图比较目录中的双黑洞、假定的内禀质量模型以及该模型经过探测选择后预计出现的分布。每条曲线独立归一化为 1。下图显示按主星质量分箱的探测效率。两图共用横轴，点选区间或按方向键可查看相应事件。两个拟合按钮只改变模型斜率，改变阈值会重新选择目录样本、注入与拟合。

The blue bars show fractions of selected catalog events. The dashed line is an assumed intrinsic mass model. The solid line is its prediction for detected binaries. All three distributions sum to one. The lower panel shows mass-dependent detection efficiency. Click either plot or use arrow keys to inspect a bin. The two fit buttons change only the slope. Thresholds change the included events, injection weights and fits.

这是一项对选择效应敏感性的前向建模演示。90 个目录事件已受探测条件和目录收录标准限制。我们采用源系质量和红移中心值，不传播各事件测量误差，不推断天体物理并合率，也不复现 LVK 的层次贝叶斯分析。事件是否附带公开应变不影响本实验。

This demonstration conditions on an already selected catalog. It uses point estimates, omits event-level uncertainty, and cannot establish an intrinsic population slope or merger rate. The LVK hierarchical analysis has a different event selection, likelihood and population model. All 90 catalog entries are eligible for screening, independent of local strain availability.

## 数据来源 / Data sources

- LIGO Scientific Collaboration, Virgo Collaboration and KAGRA Collaboration. [GWTC-3 sensitive spacetime volume and injection summaries](https://doi.org/10.5281/zenodo.5636816), LIGO-T2100377 v2. The v3.6 aggregates are derived from the combined O1+O2+O3 BBH mixture. Data are used and transformed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- GWOSC [GWTC-2.1](https://gwosc.org/GWTC-2.1/) and [GWTC-3](https://gwosc.org/GWTC-3/) catalog summaries. The exact release keys and source hashes are in [gwtc3.json](gwtc3.json). The 79 O3 catalog false alarm rates (FAR per year) in the aggregates match their event keys. See the [LVK population paper](https://arxiv.org/abs/2111.03634).
- [Tiwari on Monte Carlo sensitive volume](https://doi.org/10.1088/1361-6382/aac89d), [Farr on finite injection accuracy](https://doi.org/10.3847/2515-5172/ab1d5f) and [Essick on mixture weights](https://doi.org/10.3847/2515-5172/ac2ba7).

## 注入效率 / Injection efficiency

参考域为源系主星质量 10 至 70 个太阳质量、质量比 0.5 至 1、红移小于 1，质量箱左闭右开。假设箱内主星质量与质量比均匀，自旋方向各向同性、幅度在 0 至 0.95 间均匀。假设单位共动体积源系并合率恒定，含源系到观测系的时间膨胀因子。宇宙学取平坦 ΛCDM，物质密度参数 0.31。

Use twelve 5-solar-mass bins in source-frame primary mass, $10\le m_1<70$. Within each bin use uniform primary mass, independent uniform $q=m_2/m_1$ on $[0.5,1]$, and independent isotropic spins with uniform magnitudes $a_k$ on $[0,0.95)$. The redshift density is proportional to differential comoving volume divided by $1+z$, normalized over $0\le z<1$. For flat ΛCDM with $\Omega_m=0.31$ the Hubble scale cancels. We integrate on 65,537 grid points with the trapezoidal rule and interpolate the normalized density.

$$
E(z)=\sqrt{0.31(1+z)^3+0.69},\quad
p(z)\propto \frac{1}{E(z)(1+z)}\left[\int_0^z\frac{du}{E(u)}\right]^2 .
$$

The archived sampling density is per component mass, Cartesian spin components, and redshift. The target density for bin $i$ therefore includes the mass and spin Jacobians. Inside the bin and reference domain it is

$$
\pi_i(\theta)=\frac{p(z)}{5\, (0.5)\,m_1}
\prod_{k=1}^{2}\frac{1}{4\pi (0.95) a_k^2}.
$$

O1、O2 采用半解析最优网络信噪比门槛 9、10 或 11，O3 采用五条实际搜索流水线的最低误警率小于每年 0.1、1 或 10 次。真实目录分别使用报告的网络信噪比和误警率，二者与注入统计量未必一致。目录筛选不切自旋。

For O1 and O2 we require optimal network SNR at least 9, 10 or 11 using the release's semianalytic statistic. For O3 we require minimum FAR below 0.1, 1 or 10 per year across cWB, GstLAL, MBTA, PyCBC BBH and PyCBC Hyperbank. On the catalog we apply the mass, mass ratio and redshift domain and the analogous cuts using reported network SNR or FAR, with no spin cut. These statistics are only approximate counterparts.

The 289,620 retained rows already omit many weak injections. Of these, 127,472 are in our modeling domain. We use the supplied mixture weights and effective generation normalization $N_g=73\,280\,198.73534885$ for the full combined file. For each recovered injection $j$ in bin $i$ compute

$$
w_j=\frac{\mathrm{mixture\_weight}_j}{N_g}
\frac{\pi_i(\theta_j)}{\mathrm{sampling\_pdf}_j},\qquad
\epsilon_i=\sum_j w_j,\qquad V_i=\sum_j w_j^2.
$$

Each run and threshold stores a list of 12 triples containing recovery count, $\epsilon_i$, and $V_i$. Add the three runs at their respective thresholds before forming any ratios. Kish effective sample size is $\epsilon_i^2/V_i$. The lower-panel whiskers show the approximate Poisson Monte Carlo scale $\sqrt{V_i}$. These omit covariance, model and catalog systematics, and uncertainty from omitted low-SNR injections. They are not credible intervals.

## 质量模型 / Forward prediction

将幂律在每个质量箱的积分归一化为内禀权重。探测占比再按效率加权并归一化。固定总数，以条件多项分布似然在 −4 至 6、步长 0.01 的网格上比较两个斜率。若忽略选择效应，则所有箱使用相同探测效率。

$$
P_i(\alpha)\propto\int_{m_{i,\min}}^{m_{i,\max}}m^{-\alpha}\,dm,\quad
\sum_iP_i=1,\quad
\bar\epsilon=\sum_iP_i\epsilon_i,\quad
D_i=P_i\epsilon_i/\bar\epsilon,\quad
N_\mathrm{eff}=\bar\epsilon^2/\sum_iP_i^2V_i .
$$

Integrate the power law exactly to obtain the bin probabilities, using the logarithmic limit at $\alpha=1$. The density stays uniform within each bin to match the injection weights. For catalog counts $n_i$, maximize $\sum_i n_i\ln D_i$ over the slope grid from −4 to 6 in steps of 0.01. Replacing $D_i$ by $P_i$ gives the comparison that ignores selection.

默认门槛下有 59 条目录事件和 23,576 条恢复注入。输入斜率 2.30 时，平均探测效率约 2.05%，加权有效样本量约 19,601。忽略与加入选择效应得到的示范斜率分别为 0.71 和 2.62。它们仅反映本模型与门槛的影响。

At the default cuts the catalog contributes 59 events and 23,576 recovered injections enter the weighted sums. For slope 2.30 the average detection efficiency is approximately 2.05% and the Kish ESS is 19,601. The grid maxima are 0.71 ignoring selection and 2.62 including selection. These illustrate model and threshold dependence.

## 复现 / Reproduction

Download the exact BBH mixture HDF5 from the linked release into RAW36. The SHA-256 of the original is 81883c571a9fe0b30747c7bc9daca6d358fcd68ef375c7ace0b93aa9ea2e74fe. RAW contains the two catalog JSON inputs and OUTPUT the derived catalog described in [GWTC3.md](GWTC3.md). No raw injection file is served by the site.

~~~sh
python3 tests/selection36-build.py RAW36 RAW OUTPUT
node tests/selection36-model.cjs
BROWSER=chromium node tests/selection36.cjs http://127.0.0.1:8000/
~~~
