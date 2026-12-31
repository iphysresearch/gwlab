# 多峰后验与模拟覆盖率 / Modes and simulation coverage

[四组采样链 / Inspect four ladders](https://iphysresearch.github.io/gwlab/network/inference.html?case=close&starts=4#mixAudit) · [逐次结果 / Trial records](calibration37.json) · [模型 / Mixture](inference.md)

## 如何读图 / Interpretation

同一模拟数据由两组或四组独立初始化的温度梯采样。只保留各梯冷链。对每个标量，将链对半分，取普通秩正态化和围绕合并中位数折叠后秩正态化的两个分链诊断中较大的一个，另列 bulk ESS。常数链不能证明收敛。各链天区分区占比的最大总变差距离反映它们对峰权重的分歧。源数不同的样本单独计入。所有链都可能遗漏同一个峰。

The experiment retains the cold chain from each independent temperature ladder. It reports the larger of rank-normalized split and folded split R-hat and estimates bulk ESS from autocorrelation pairs. Constant chains are indeterminate. A separate occupancy comparison uses the maximum pairwise total variation across the sky partitions, including draws outside the modal source count. Agreement cannot exclude a missed mode. See [Vehtari et al.](https://arxiv.org/abs/1903.08008).

## 128 次先验预测实验 / Prior-predictive experiment

90 天与 365.25 天各 64 次。按模型从截断泊松分布抽取 0 到 7 颗双星，全天区各向同性，频偏在允许区间内均匀，四个实偏振系数分别为标准正态。按等概率抽取前景倍率，以完整协方差生成噪声。模拟和采样使用不同种子。每次运行四组温度梯，各 512 步，丢弃前四分之一，每条冷链等距取 12 个样本。短链有自相关，检验包含有限采样误差。

Draw 64 data sets per duration, alternating 90 and 365.25 days. For trial i starting at 0, use seeds 370000+i for simulation and 710000+i for inference. The count prior is Poisson with mean 3 before truncation to 0–7. Draw independent isotropic directions, uniform in-band frequencies, standard normal quadratures and an equally weighted foreground grid value. Simulate full correlated noise. Run four ladders for 512 iterations each, discard 25% and take 12 stratified cold draws per ladder.

For each scalar and truth, let L and E count strictly smaller and equal draws. A randomized rank (L + U × (E + 1)) / 49 with uniform U handles ties. A central probability p covers if the rank lies between (1−p)/2 and (1+p)/2. The last two summaries use the source with the largest sum of squared quadratures and zero for empty catalogs. They are permutation invariant. Intervals on observed proportions are pointwise Wilson intervals. Levels share the same simulations. See [Talts et al.](https://arxiv.org/abs/1804.06788).

| 量 / Summary | 90% 命中 / Hits |
| --- | --- |
| 源数 / Count | 108/128 |
| 前景倍率 / Foreground scale | 116/128 |
| 系数总功率 / Total coefficient power | 114/128 |
| 最强分量频偏 / Dominant frequency offset | 111/128 |
| 最强分量黄纬 / Dominant ecliptic latitude | 114/128 |

本检验仅针对模拟单频带混合模型。它不能验证真实天空定位、四频带新模型、挑战文件推断或地面群体推断。19 次模拟只访问一个源数。Wilson 区间按各标称水平分别计算。

This diagnostic covers only the synthetic single-band mixture. It cannot validate sky regions on real data, the four-band sampler, challenge-file inference or ground-based population inference. Nineteen trials visited just one count. Correlated draws and limited chain length affect the observed ranks.
