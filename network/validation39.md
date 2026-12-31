# 双星数目的配对检验 / Paired binary-count validation

[覆盖率 / Coverage](validation39.html) · [拟合模型 / Fit model](fit39.md) · [试验表 / Trial table](validation39.json)

本页冻结 v3.9 的收敛与源数检验。两组各 64 次模拟分别使用 LISA 和太极响应。每次用同一个注入、噪声实现和采样种子比较两种步数。没有按信噪比、收敛或真值筛除试验。只在单独列出的拥挤子集中要求至少一带注入三个或以上源。这是按真值分组的压力测试，不享有全先验下的标称覆盖保证。

Two neighboring 17-bin windows near 3 mHz are separated by 21 Fourier spacings. The 65,536 samples at 5 seconds start at sample 65,536. Each band has a truncated Poisson(1) count prior from 0 through 5. Frequencies vary continuously within ±5 bins of the band centre. Each source contributes to both windows. Amplitude prior scale 3. Sky, amplitudes, shared instrument power and correlated foreground powers are drawn from the [same model](fit39.md) used for inference. The synthetic observations use the challenge **response**, without challenge strain. Two cold chains, 25% warmup, 384 and 1,536 retained draws in total per trial. For zero-based trial i, seeds for simulation, fitting and rank randomization are 390000+i, 810000+i and 970000+i. The longer run is not an independent replicate.

对 K、各带 K、共享仪器功率 η、各带前景 α 和第一频带最低频偏计算随机秩。频偏单位为傅里叶频格，空频带的统计量定义为零。B 个样本小于真值，E 个与真值相等，N 为总数。秩等于 (B + U(E+1))/(N+1)，U 在 [0,1) 均匀抽取，同一试验两步数共用。标称水平 p 对应中心 [(1−p)/2,(1+p)/2]。离散源数的随机秩覆盖不能直接解释成整数可信集合的命中率。总变差为两条链的源数频率差绝对值之和的一半。众数并列取较小值。

|每链步数 / Steps|K 90%|众数 / Mode|K 诊断通过 / Pass|拥挤子集 K 90% / Crowded|
|---|---|---|---|---|
|256|111/128|72/128|3/128|17/24|
|1024|109/128|81/128|11/128|16/24|

In the CSV, the minimum band-1 offset is in Fourier bins (3.0517578125 μHz per bin). An empty band is encoded as zero, with true_band1_empty set to 1 in 48 of the 128 trials. The same empty-band convention is applied to posterior draws. The instrument and additional band powers are relative to the nominal instrument noise power.

The diagonal is the reference for independent posterior draws under the full prior. Serial dependence, missed modes and finite sample sizes can all distort ranks. Pointwise 95% Wilson intervals describe trial variability only. Diagnostic pass requires both rank-normalized and folded split R-hat at most 1.01 and bulk ESS at least 100. An undefined constant chain is inconclusive. The count histograms compare two sampling budgets. The ten-bin rank histogram reports trial counts on [0,1]. The preset study ends here. Longer chains improve mode recovery in aggregate, while count coverage remains low in crowded bands. No claim of calibration on real observations follows.

[Simulation-based calibration, Talts et al.](https://arxiv.org/abs/1804.06788) · [Rank diagnostics, Vehtari et al.](https://arxiv.org/abs/1903.08008) · [Wilson score intervals](https://doi.org/10.1080/01621459.1927.10502953)
