# 源数覆盖率与目录跳转 / Source-count coverage and catalogue moves

[打开实验 / Open](inference.html?case=close&starts=4#calibration38) · [逐次试验 / Trials](calibration38.json) · [v3.7](calibration37.md) · [多频带 / Multiple bands](fit38.md)

## 为什么要看两组覆盖率

短链可能困在一个星表附近。四组温度梯队除局部更新和温度交换外，还会从盲搜峰附近整表提议，保留均匀成分。对每个候选源和提议位置求密度矩阵，以积和式对源标号的全部排列求和，再按反向与正向提议密度修正接受概率。前景强度在离散网格上按条件概率更新。双梯队保留旧算法，便于对照。即使似然诊断通过，也可能漏掉别的源数组合。

这里用单频带模拟观测检查统计性质。源数服从均值参数为 3、截断到 0 至 7 的泊松分布。每组试验交替使用 90 天和 365.25 天，四个梯队各走 512 步，去掉前 128 步。每条冷链均匀抽取 12 个位置，与注入真值计算随机秩，平局随机化，报出中心区间的命中率及逐点 Wilson 区间。抽样点可能相关，随机秩仅作诊断。

另用全部 1536 个冷链样本构造源数预测集合。令分数为 1 − n(k)/1536。用 128 个校准试验（编号 0–127）中真值分数排序，取第 ⌈129p⌉ 个作为阈值。纳入不超过阈值的源数和全部并列众数。试算组 10000–10255 不参与检验。固定算法后，在新编号 20000–20255 上报告覆盖率和平均集合大小。可交换性假设下的边际覆盖不能保证单个源、特定观测时长或挑战数据的覆盖。两种时长按固定比例分层，本页报告实测比例。预测集合不改变后验权重。

## How to read the checks

Four independent temperature ladders add whole-catalogue independence proposals around blind peaks, with a uniform component. The permanent of the slot-by-source density matrix accounts for all label permutations in the Metropolis–Hastings ratio. A conditional discrete draw updates foreground power. The two-ladder option retains the earlier sampler. A stable log likelihood alone cannot establish mixing between counts.

This is a single-band prior-predictive study with Poisson rate 3 truncated to 0–7, alternating 90 and 365.25 days. Each cold chain retains 384 of 512 iterations. Twelve evenly spaced draws per chain give randomized ranks with random tie breaking. We show central rank hits with pointwise Wilson intervals. Correlated draws limit their interpretation.

The second check uses a score of 1 − n(k)/1536 across all cold draws. The cutoff is the ⌈129p⌉-th smallest true-count score on IDs 0–127. Include ties and all modes. Pilot IDs 10000–10255 are excluded. Settings were fixed before evaluating IDs 20000–20255. Read coverage alongside mean set size. Split conformal prediction concerns marginal coverage under exchangeability. The durations here are balanced by design, so these are empirical frequencies, with no claim of conditional validity or transfer to raw LDC or TDCII files. Posterior weights are unchanged.

[Angelopoulos & Bates, 2021](https://arxiv.org/abs/2107.07511) · [Talts et al., 2018](https://arxiv.org/abs/1804.06788) · [Vehtari et al., 2021](https://arxiv.org/abs/1903.08008)
