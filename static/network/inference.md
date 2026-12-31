# 同一份混合数据的联合推断 / Inference from one mixture

[启动实验 / Run](https://iphysresearch.github.io/gwlab/network/inference.html) · [Short observation / 短观测](https://iphysresearch.github.io/gwlab/network/inference.html?case=short) · [Model](inference-model.mjs)

v3.7 可选四组独立温度梯，默认为两组。参见[多峰与覆盖率](calibration37.md)。 / Two ladders by default or four on request. See [mixing and coverage](calibration37.md).

## 数据与问题 / Inputs

从[盲搜](blind.md)或[四频带拟合](global.md)进入时，当前标签页传递原始的 3 mHz 复数窄带模拟观测。太极、LISA、天琴各提供 A/E 两路，共 512 个历元，按实部和虚部交错。可选 90、180 或 365.25 天。没有注入真值、已减除的残差或先前的点估计。对解析后重新序列化的 JSON 计算 SHA-256，下载的链和 CSV 均带指纹。传递失败会停下，禁止自动换成新数据。可清除本地观测，或下载后重新导入。

Use the original **simulated baseband data** from the 3 mHz window. The sampler receives the data-only `gwlab.dwd-ae/v1` JSON. It performs its own search and does not regenerate noise. The digest is SHA-256 of UTF-8 `JSON.stringify` on the parsed record. The [v3.5 local experiment](joint.md) separately simulates a candidate. [Challenge](challenge.md) time series have their own sampling, units, noise and detector geometry. They cannot be treated as these six channels.

## 模型 / Model

从原始观测向量出发，用带通道间相关的复协方差白化。每个双星在两个偏振上有四个实正交系数。所有源共享同一个残差，保留模板之间的交叉项。解析积分这组线性系数后，在冷链每一步按条件高斯分布抽样，再转换为振幅、倾角、偏振角和相位。此振幅先验不等效于距离与取向的天体物理先验。采用载频处的有限臂响应和轨道多普勒调制、连续观测以及按历元独立的噪声模型。

Let \(y\) and \(H\) be the whitened, real-stacked data and all template quadratures. The covariance \(C_t(\alpha)\) is the six-channel complex matrix in [the simulation](blind-model.mjs), normalized so each whitened real component has variance one. For coefficient prior \(a\sim N(0,s^2 I)\) in units of \(10^{-22}\), set \(G=H^T H+s^{-2} I\) and \(b=H^T y\). Up to an additive constant independent of every sampled parameter,

$$
\log L=-\tfrac12 y^T y-\sum_t\log\det C_t
+\tfrac12 b^T G^{-1} b-\tfrac12\log\det(s^2 G).
$$

Draw \(a\mid y\sim N(G^{-1}b,G^{-1})\) by triangular solves. For zero sources both terms involving templates vanish. The fixed angular template for confusion noise has either unit power multiplier or a uniform discrete prior on 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3 and 4. Each source has uniform ecliptic longitude and sine latitude, with uniform frequency offsets within ±floor(2 × 10⁻⁶ T)/(2T) Hz for T in seconds.

## 变维采样 / Sampling

源数先验为截断到 0–7 的泊松分布。盲搜只用于初始位置和固定提议分布，全天区均有正概率。每个温度组都尝试增减源、全局与局部跳转、黄纬反射和前景倍率更新。两组独立随机流共享搜索初始化，逆温度均为 1、0.22、0.035。只对边缘似然回火，每组去掉前 25% 后保留冷链。

In unit-cube coordinates, the log Hastings correction for a birth at \(u\) is \(\log[\mu/(K+1)]-\log q(u)\). Insertion and deletion use uniform slots with equal attempt probabilities including boundary rejections. Death uses the reverse ratio. Proposal density sums overlapping search boxes and a uniform component with at least 20% weight. Local proposals use frozen likelihood curvature and account for a change of nearest center in the reverse proposal. Alternate adjacent-temperature swaps. The acceptance counters cover evaluated proposals only.

## 怎样判断结果 / Checks and interpretation

按访问过的源数筛选，再按频率排序。频序并非恒定的源身份。每列的区间为 5% 和 95% 分位数，可能跨过低密度区。黄经围绕最大样本簇展开。天图采用等面积投影，标注的是访问样本，不代表经过校准的可信面积。将距已有中心小于 8° 且频率相差小于 0.3/T 的点并入该簇，这个显示规则依赖访问次序。不同簇的访问比例不能替代证据比。短链可能漏掉整类解。

The diagnostic is classical split R-hat with a paired, truncated autocorrelation ESS estimate. Constant traces are uninformative. Conditional traces may skip visits to other counts. Do not interpret a single observed count as certainty. Compare several seeds, priors and lengths before interpreting summaries. In the 90-day crowded example the injected count is four. With seed 36 and 2,048 steps, counts from three through six were visited and the log-likelihood split R-hat was about 1.44. Treat this result as **unconverged**.

Run `node tests/inference36-model.cjs` for direct real-valued normal-equation checks and `node tests/inference36-study.mjs` for the seeded sensitivity study. Browser tests compare data digests, retained draws, imports, missing sessions and the main-thread fallback. Recalculation of log likelihood tests the evaluator, not convergence or frequentist coverage.

方法背景 / Background · [Galactic binary catalog inference](https://arxiv.org/abs/2004.08464) · [GLASS](https://arxiv.org/abs/2301.03673) · [Green, reversible jump](https://doi.org/10.1093/biomet/82.4.711) · [Replica exchange](https://arxiv.org/abs/cond-mat/9512035). This is a small independent browser model. The four-window optimizer does not sample a joint full-mission posterior.
