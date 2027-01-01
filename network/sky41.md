# 全天区定位 / All-sky localization

> v4.5 默认采用[自适应长期预测](mission45.md)。本文的固定 15 条包络预测保留为对照。
> [Adaptive forecasts](mission45.md) are the default in v4.5. The fixed 15-mode forecast remains available as a control.

[打开联合观测 / Open the workbench](https://iphysresearch.github.io/gwlab/network/voyage41.html) · [轨道与波源 / Source tracks](evolution41.md)

## 怎样读这张图

将光标移到第一年末，选择验证双星，逐个启用星座。在相同星座组合下改变观测时长。菱形标出模拟注入，点击地图会在所选网格中心标出十字。黄经向左增大，黄纬向上。全图采用 Mollweide 等积投影，局部图用以注入为中心的圆柱等积坐标。局部图的 ± 读数是纵轴黄纬在中心附近的角半径。显示视场可能截掉其他峰。

色条表示相对注入方向的对数似然差，零表示完全匹配。为看清次峰，颜色采用按当前视场最大损失缩放的反双曲正弦变换。不同视场和时刻请比较数值。暖色区域可以具有很低的绝对似然。只有白色边界表示条件 90% 最高密度天区。如果天区小于一像素，请局部放大。图标大小与误差无关。

这是**已知波形、零噪声注入**的预报。噪声功率谱仍然用于加权。位置之外的参数全部固定，包括距离、取向、相位、固有频率演化和并合时刻。特别是高信噪比并合事件，报告的面积可能极小。若同时推断这些参数，或加入波形、校准和星历误差，结论会改变。实际覆盖率未经验证。这里没有进行盲搜或多源拟合。

## Reading the map

Try the verification binary at the end of year one. Compare individual arrays and their combination before moving the time cursor. The diamond marks the simulated injection. A click selects the cell centre and draws a cross. Ecliptic longitude increases to the left and latitude increases upward. The full map uses the equal-area Mollweide projection. The equal-area cylindrical detail view centres on the injection. Its ± scale is the vertical half-span in local angular units. Other modes can lie outside the zoom.

Color represents the log likelihood relative to the injection. Zero denotes a perfect match. An inverse hyperbolic sine stretch adapts to the visible maximum loss, so a warm sidelobe can have negligible likelihood. Use values when comparing times or views. A white boundary traces the conditional 90% highest-density set. Zoom in to inspect regions smaller than a screen pixel. The markers have no statistical size.

These are **zero-noise, fixed-track forecasts**. The noise PSD still enters the weights. Distance, orientation, phase, intrinsic frequency history and coalescence time are all held fixed. This can yield extremely small areas at high SNR. Allowing uncertain source parameters, ephemerides, calibration or waveforms would change these results. Coverage has not been established.

## 计算方法 / Calculation

For detector $d$ and epoch $k$, $z_{dk}(n)$ is the complex pair of reduced A/E responses to direction $n$. Each term retains the antenna pattern, finite-arm sinc functions and the phase at the heliocentric arm midpoint. The orbital model follows the [mission response convention](FORECAST.md). Common transfer factors and the source phase cancel from the ratio below. The present independent-noise model assigns the same PSD to A and E in each array.

$$
\Delta\ln L(n)=-\frac{1}{2}\sum_{d,k}\Delta\rho^2_{dk}
\frac{\|z_{dk}(n)-z_{dk}(n_0)\|^2}
{\|z_{dk}(n_0)\|^2}.
$$

每个星座按实际累计信噪比平方分成 64 层，在各层取一个确定性的代表时刻。天琴关机和频带外区间不累积权重。恒星级黑洞在高频端的多普勒相位更敏感，层边界使用 $1-(1-u)^2$ 加密尾段。各层保留实际的信噪比平方增量。采用瞬时频率近似，快速并合时的跨星座到时差不能由单个频域相位完整表示。

Each array contributes 64 deterministic quadrature nodes stratified by cumulative SNR squared. Gaps carry no weight. The stellar binary uses a quadratic knot map $1-(1-u)^2$ to resolve the high-frequency tail, preserving each stratum's own power. Rapid chirps across detector delays can violate the instantaneous-frequency approximation.

以黄经和黄纬正弦为坐标，从 80 × 40 等立体角网格开始。递归四分高密度网格并探查分离的局部峰。为解析极窄信号，也在已知注入和黄道反射位置加密，两个点不另加概率。球面先验均匀，质量为似然乘以单元立体角，按密度排序累积至 90%，最后一个单元按实际所需比例计入面积。网络信噪比低于 8 或未通过分辨率检查时隐藏面积。细化仍可能漏掉狭窄次峰。阈值用于显示，不用于宣布发现。

The initial 80 × 40 grid is uniform in longitude and sine latitude. Recursively split cells near high density and several separated modes. The injected and ecliptic-reflected directions guide refinement, with no extra point mass. These are equal-area base cells with different final levels. Weight each by its solid angle and likelihood for an isotropic prior. Sort by density and include just enough of the final boundary cell to reach 90%. The display withholds areas below network SNR 8 or when resolution checks fail. Finite sampling can miss secondary peaks. These thresholds do not establish detection significance.

## 网格与抽样敏感性 / Grid and sampling sensitivity

下表给出第 1461 天、默认三星座计划、关闭混淆前景时的条件 90% 面积。对照列同时提高角向网格和各星座时间分层数。两者共用演化模型。差值衡量这两种数值配置的一致程度，不能当作真实任务的误差上限。

At day 1461 with all three arrays on their default schedules and the confusion foreground off, compare the standard 80 × 40 starting grid with 64 strata per array against a 112 × 56 grid with 128 strata. Differences are relative to the finer result. They measure sensitivity to this pair of numerical settings only.

| 波源 / Source | 默认 / Standard (deg²) | 加密 / Finer (deg²) | 相对差 / Difference |
| --- | ---: | ---: | ---: |
| SDSS J0651 | 0.468448 | 0.468267 | 0.039% |
| 超大质量双黑洞 / Massive binary | 1.75679 × 10⁻⁶ | 1.75455 × 10⁻⁶ | 0.128% |
| EMRI | 0.0270035 | 0.0269339 | 0.258% |
| 恒星级双黑洞 / Stellar binary | 0.0436166 | 0.0436185 | 0.0043% |

另按四年各时间段的三点高斯节点直接积分复响应差，比较 4 类源、2 种前景设置和 3 个偏移方向，共 24 组。默认每星座 64 层的**对数似然损失**相对差在两组近轴方向中最高约 1.92%，全部方向最高约 4.47%，出现在恒星级双黑洞偏移 (+15°, −5°) 的远处方向。改为 256 层后所有这些方向的偏差均低于 0.63%。这些百分数描述损失函数，不能直接应用于面积或覆盖率。

A separate four-year check directly integrates complex response differences at all three Gaussian nodes per evolution interval. For each source, test the foreground switched off and the four-year reference curve. Perturb longitude and latitude separately by 0.2° for J0651 and EMRI, 0.0001° for the massive binary, and 0.04° for the stellar binary. Also test the joint offset (+15°, −5°). In these 24 comparisons, the largest relative difference in **log likelihood loss** was about 1.92% near the injection and 4.47% overall at the distant stellar-binary direction. Increasing to 256 strata reduced every measured loss discrepancy below 0.63%. These numbers do not bound sky area errors or statistical coverage.

## 复核与出处 / Checks and references

The model test compares the complex projections with the independent forecast implementation, checks live windows and normalization, then repeats all four default four-year maps on a 112 × 56 base grid with 128 time samples per array. The NumPy audit rebuilds all directed links and loss values for six directions per source at the same representative epochs. It checks the response algebra separately from the time quadrature.

- [Cornish & Rubbo, The LISA Response Function](https://arxiv.org/abs/gr-qc/0209011) · orbital Doppler and amplitude modulation.
- [Sky localization of space-based gravitational wave detectors](https://arxiv.org/abs/2009.03476) · mission geometry and localization context.
- [Singer & Price, Rapid Bayesian position reconstruction for gravitational-wave transients](https://arxiv.org/abs/1508.03634) · context for adaptive sky refinement. This implementation uses its own longitude and sine-latitude grid and conditional likelihood.
