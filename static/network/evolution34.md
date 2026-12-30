# 双白矮星前景随频带与观测年限的变化 / The binary foreground across frequency and mission duration

[双星定位实验 / Explore the network](https://iphysresearch.github.io/gwlab/network/galaxy.html) · [源族 / Population](population33.md) · [矩阵与轨道调制 / Covariance](COVARIANCE33.md) · [核验程序 / Test](https://github.com/iphysresearch/gwlab/blob/v3.4/tests/evolution34-model.cjs)

## 读图 / Reading the chart

每格显示在给定引力波频率附近，未分辨模拟源的应变平方中来自银道面两侧各 10° 内的比例。比例越高，功率越集中于银道面。比较同列时改变去源年限，同一行则改变频率。即使总功率减少，银道面占比也可能上升。图中展示四组统计情景，时间轴则累积给定情景下的探测信息。

Each cell shows the fraction of unresolved strain power within 10° of the Galactic plane, near the selected GW frequency. Compare a column to change the subtraction horizon, or a row to change the frequency. The plane fraction can rise when overall noise power falls. Each of the four scenarios has a fixed subtraction horizon. Moving the observation cursor accumulates data within the chosen scenario.

| 去源年限 / Subtraction horizon | 移除 / Removed | 保留 / Retained | 银道面占比 / Plane fraction at 2.613673 mHz | 有效源数 / Effective count |
| ---: | ---: | ---: | ---: | ---: |
| 0.5 yr | 225 | 795,278 | 77.72% | 430 |
| 1 yr | 548 | 794,955 | 78.61% | 557 |
| 2 yr | 683 | 794,820 | 78.55% | 995 |
| 4 yr | 1,705 | 793,798 | 79.78% | 1,404 |

表中移除与保留数为 30 kpc 内全频段源数。有效源数由特定频带的相对功率算出，数值小意味着结果更容易受少数强源影响。移除最强的几颗双星后，剩余功率若分配得更均匀，有效源数就会上升。

Removed and retained counts cover the whole local sample within 30 kpc. The effective count measures how widely power is shared at this frequency. Removing a few bright binaries can leave the remaining power more evenly distributed and increase that count.

## 模型 / Model

采用 [Delfavero 等的 COSMIC 模拟星系](https://doi.org/10.5281/zenodo.13872540) 的 CEb60_m12i-000_LISA.hdf5，原始 1,030,152 条，保留 $D\leq30$ kpc 的 795,503 条。每一期独立计算取向平均的 LISA 参考信噪比，移除 $\bar\rho_i \geq 7$ 的候选源。$H_i$ 取原文件 h0 列，已包含相对正视振幅的 $\sqrt{4/5}$ 因子。$S_{\rm inst}$ 为 A/E 合并的[等效应变谱](NOISE.md)。$S_{\rm conf}$ 采用 [Robson、Cornish 和 Liu 的公式 14、表 1](https://arxiv.org/abs/1803.01944)，遵循[现有谱定义](SCIENCE32.md)。

We retain 795,503 of the 1,030,152 entries of the CEb60 Milky Way analogue within 30 kpc. At each horizon we remove candidates with orientation-averaged LISA reference SNR of at least 7. The HDF5 h0 column $H_i$ already includes $\sqrt{4/5}$ relative to face-on strain. The instrument curve combines A and E. The one-sided residual PSD uses equation 14 and table 1 of Robson, Cornish & Liu. $T$ in the numerator is in seconds.

$$
\bar\rho_i^2(T)=\frac{H_i^2 T}{S_{\rm inst,LISA}(f_i)+S_{\rm conf}(f_i,T)} .
$$

为每期建立 31 个对数等间距控制频率 $f_j$，覆盖 0.1–4 mHz。核宽取 $\sigma_{\ln f}=0.23$，平滑单次星系抽样的尖峰。高频尾部较稀疏，低频邻源会显著影响加权平均频率。

For each horizon, 31 logarithmically spaced control frequencies span 0.1–4 mHz. The smoothing width $\sigma_{\ln f}=0.23$ reduces the influence of individual bins in one synthetic Galaxy. At the sparse high-frequency end, lower-frequency neighbours can pull the weighted mean well below the selected frequency.

$$
p_{ij}=\frac{u_{ij}}{\sum_k u_{kj}},\qquad
u_{ij}={\bf 1}_{\bar\rho_i<7} H_i^2
 \exp\left[-\frac{\ln^2(f_i/f_j)}{2(0.23)^2}\right].
$$

按 $\ln f$ 用非负二次 B 样条混合相邻三行，端点镜像延拓。以 $B_j$ 表示归一的样条权重，$p_i=\sum_j B_j p_{ij}$。银纬 $b_i$ 用[黄道至银道的旋转](population33.md)得到。统计量来自全部筛后模拟源，保留相邻行间交叉项以计算有效源数。

We blend up to three adjacent rows using nonnegative quadratic B-splines in log frequency with reflected end controls. Galactic latitudes use the mean J2000 ecliptic-to-Galactic rotation. Statistics use all retained sources. The effective count includes overlaps between neighbouring kernels.

$$
P_{10}=\sum_{|b_i|<10^\circ}p_i,\quad
N_{\rm eff}^{-1}=\sum_i p_i^2=\sum_{jk} B_j B_k \sum_i p_{ij}p_{ik},\quad
\langle f\rangle=\sum_i p_i f_i .
$$

浏览器将角积分压缩成正权方向。对每行做非负最小二乘，匹配实球谐矩。控制频率低于 0.8、1.4、2.35 mHz 时分别采用最高 8、10、12 阶，其余至 14 阶。一次积分至多 675 个方向。每颗卫星的响应与传播相位按实际频率和轨道重新计算。

For fast integration we match real spherical harmonics on positive synthetic directions by nonnegative least squares. The maximum degree rises from 8 to 10, 12 and 14 at 0.8, 1.4 and 2.35 mHz, respectively. Each integral uses at most 675 nodes. These are quadrature directions. They should not be counted as individual binaries. The detector responses and baseline phases are evaluated at the actual frequency and epoch.

## 适用范围 / Limits

- 使用相同的 LISA 参考门槛筛选四期模板，忽略逐源拥挤、啁啾、真实观测空档和网络参数协方差。表中移除数是统计代理值，独立于窄带注入恢复实验。公开合成目录保持四年筛选，短期前景中仍可能包含当前选中模拟双星的统计贡献。
- LISA selections omit source crowding, chirps, gaps and network parameter covariances. The cut is a statistical proxy independent of the narrow-band injection experiment. The selectable synthetic list retains its four-year cut. Shorter-horizon templates may include power from a selected synthetic example.
- 角分布总权重固定为一，总谱由 LISA 拟合外推至联合观测。高于 4 mHz 时沿用边界角分布，谱与仪器响应仍随真实频率变化。关闭前景时不使用角模板。
- Directional weights sum to one. The overall spectrum extrapolates a LISA fit to the network. Above 4 mHz the angular shape stays at the boundary while the spectrum and response continue to vary with frequency. Switching off confusion bypasses the angular template.
- 合成源数据及衍生角积分表按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。原作由 V. Delfavero, K. Breivik, S. Thiele, R. O’Shaughnessy & J. Baker 发布于 [Galactic Populations of LISA DWD Binaries, v1.0](https://zenodo.org/records/13872540), [paper](https://arxiv.org/abs/2409.15230). GWLab applies the distance cut, SNR selections, smoothing and positive quadrature above.
