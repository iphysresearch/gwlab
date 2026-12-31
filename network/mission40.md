# 三星座多年联合观测 / Multi-year constellation network

[打开工作区 / Open the simulation](https://iphysresearch.github.io/gwlab/network/mission40.html) · [轨道与 TDI / Orbit and TDI](METHODS.md) · [噪声 / Noise](NOISE.md) · [定位 / Localization](FORECAST.md)

## 如何解读

三个星座观测同一颗**模拟单色双星**。第 0 天地球位于日心黄道坐标的正 x 轴。所有时刻都用从此时起的历时表示。没有指定真实发射日期或使用真实观测数据。三个预设均为合成参数，6.22 mHz 示例取天琴轨道面的法线方向，未拟合具体天体。

1. 将日期设为第 120 天，单选天琴。在隔季观测方案下，第一季结束时的累积信噪比保持不变，时域样本留空。点击“下一季”，观测在第 182.625 天重新开始。关闭隔季观测可比较全年开窗效果。
2. 选择三星座，切换到“天区”。白色虚线表示此时的联合预报。缩放后可比较单台与联合的局部约束。星座开关和占空比作用于从第 0 天开始的**整个计划**，不会仅更改当前时刻之后的结果。
3. 改变初相位会移动 A、E 时域波形。周期平均信噪比保持不变。改变振幅会按比例改变信噪比。信噪比低于 8、半长轴超过 30° 或信息矩阵退化时隐藏定位椭圆。阈值仅用于展示。
4. “混淆前景”选择固定参考曲线。采用 [Robson、Cornish 与 Liu 的 LISA 拟合](https://arxiv.org/abs/1803.01944)，以各自天空平均响应折算入三台仪器。该选项用来比较情景，未建模真实银河系的各向异性、跨星座相关性或随观测进度进行的逐源扣除。

## Reading the display

All three arrays observe the **same synthetic monochromatic binary**. The simulation starts with Earth on the positive heliocentric ecliptic x axis. Dates are elapsed days. No flight ephemerides, strain data or mission launch dates enter the forecast. The 6.22 mHz example lies along the normal to the TianQin plane. It uses illustrative binary parameters.

Try day 120 with TianQin alone. The alternate-quarter schedule retains the SNR accumulated in the first quarter and leaves current time samples blank. The next window opens at day 182.625. Restore all three constellations to compare local sky constraints. Changing the enabled set or live fractions applies to the whole observation from day zero. A fixed, optional [LISA confusion fit](https://arxiv.org/abs/1803.01944) is converted to each instrument through its sky-averaged response. The fit is illustrative for Taiji and TianQin. It omits anisotropy, inter-array correlations and time-dependent subtraction.

## 数值方法 / Numerical model

- **轨道与时标 / Motion.** 太极、LISA 采用一阶日心轨道，天琴沿地心圆轨道运动，周期约 3.64248 天。两种视图共用同一解析星历。图中航天器和星座均有放大。The [orbit conventions](METHODS.md) follow [Cornish & Rubbo](https://arxiv.org/abs/gr-qc/0209011) and [Hu et al.](https://arxiv.org/abs/1803.03368). The rotating triangles and spacecraft are enlarged. An elapsed year is 365.25 days.
- **开窗与采样 / Schedule.** 隔季开关以 91.3125 天为一季，第一和第三季工作。占空比只对窗内积分加权，表示短暂随机掉线的平均效果。The calendar is illustrative, following the [TianQin observing concept](https://arxiv.org/abs/2502.20138). Windows include their start and exclude their end. Exactly at a year boundary the new first quarter opens. The accumulated live time at that instant still covers only the preceding intervals.
- **时域与预报 / Time samples and forecast.** 时域窗口按每周期 48 点采样，两周期共 97 个端点和内点。运动端点的传播时间逐段求解。A and E are signed second-generation TDI fractional-frequency shifts along moving light paths. Delay is the guiding centre's arrival-time offset relative to the heliocentre. The two-cycle trace is noiseless. The long forecast instead integrates carrier-averaged, finite-arm [rigid adiabatic responses](https://arxiv.org/abs/gr-qc/0311069) with [design spectra](NOISE.md). Accuracy declines for rapidly changing geometry or windows of very few carrier cycles.
- **积分 / Integration.** 每段最长 6 小时，季节边界处精确分段，三点 Gauss–Legendre 求积。天琴每圈至少约 43 个积分节点。Worker 预计算累积信息，拖动时另算最后一个未满区间。The worker stores prefix integrals of squared SNR and seven-parameter information matrices for each array. The cursor recomputes the partial final interval. Playback speed affects rendering only. Fast playback can skip revolutions on screen.
- **联合定位 / Localization.** 按星座先加权再相加完整的 Fisher 矩阵，随后消去共享的四个偏振振幅分量与频率。联合信噪比按平方和开方。The [full calculation](FORECAST.md) gives local Gaussian 90% semiaxes in degrees, angle from ecliptic east toward north and area in square degrees. The contour can miss remote modes or mirror degeneracies. It is hidden for SNR below 8, major radius above 30° or degenerate information. The plot does not estimate posterior coverage or detection probability.

## 导出和复核 / Export and checks

JSON 格式 `gwlab.mission/v1`。频率用 Hz，振幅无量纲，角度用度。有效观测量用星座·天，网络有效天数可长于日历天数。导出包含当前参数、计划、此刻结果、短时域读数和抽稀后的累计曲线。读数缺失用 null 表示。

The JSON includes the source, plan, cursor results, selected short trace and a display-resolution history. Units are Hz, dimensionless strain, degrees, accumulated detector-days and seconds for waveform offsets. Unavailable samples are null. With the defaults at day 1461, the predicted network SNR is 325.27 and the local area is 0.02377 square degrees.

Run from the engine root.

```sh
node tests/mission40-model.cjs
python3 tests/mission40-reference.py
BROWSER=chromium node tests/mission40.cjs http://127.0.0.1:8941/gwlab/
```

Node tests 6, 3 and 1 hour integration steps, annual consistency, exact seasonal gaps and phase response. The independent NumPy check reconstructs spacecraft positions, complex phasors and spectra, uses midpoint integration at 1.42676 h, differentiates physical binary parameters and directly inverts the full information matrix. Both calculations share the physical assumptions. 一致性检验验证的是模型实现，不能据此判定真实任务的预报精度。
