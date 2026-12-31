# 未知频率的联合定位 / Joint sky and frequency inference

[实验 / Experiment](https://iphysresearch.github.io/gwlab/network/joint.html) · [模型 / Model](joint-model.mjs) · [数值检验 / Numerical tests](../../tests/joint35-model.cjs) · [批量复算 / Calibration](../../tests/joint35-coverage.mjs)

## 先验范围内能定位到哪里？ / How well can we locate one source?

先选一颗参考双星。逐个关闭星座，观察黄经与频率的联合分布怎样倾斜。关闭噪声可隔离先验与离散化的影响。开启噪声并更换种子，检验偏移能否重复。更换网络或时长后白化数据维度可能变化，即使种子相同，观测噪声也不保证逐项配对。

Select a reference binary, compare the longitude–frequency density for different networks and repeat with new noise. Turning noise off exposes prior and quadrature effects. Changing the network or span can change the white-noise dimension. The same seed does not enforce paired noise between configurations.

本页用独立的窄带模拟数据估计一个圆轨道、无啁啾的双白矮星信号。五个参考天区依据 [Kupfer 等 2024](https://doi.org/10.3847/1538-4357/ad2068) 的电磁参数预设，[源表说明](population33.md) 记录筛选、归属与转换。由[盲搜页](https://iphysresearch.github.io/gwlab/network/blind.html)进入时，只传方向、载频、振幅、倾角和时长。新信号在该载频上加指定频偏，偏振角与窗中心相位取零，另抽噪声。不能解读为对原始混合数据的再次拟合。

These are independent, local, narrow-band simulations of one circular, nonchirping binary. Five preset fields use electromagnetic parameters from [Kupfer et al.](https://doi.org/10.3847/1538-4357/ad2068) as documented in the [catalog](population33.md). A blind-search candidate supplies the direction, carrier, strain amplitude, inclination and duration. The new injection adds the chosen frequency offset, sets polarization angle and midpoint phase to zero and draws fresh noise. No likelihood is evaluated against the original mixed data. The [known-frequency experiment](BAYES34.md) uses different data, priors and numerical integration.

## 模型与边缘化 / Model and marginalization

令 $v=\sin\beta$，$\lambda$ 为黄经，$T$ 为总时长，$z=T(f-f_0)$。以角度输入、弧度计算。在预设局部矩形中对 $\lambda,v$ 取均匀先验，频偏先验为 $z\sim U(-0.4,0.4)$。手动注入限于 $|z|\le0.35$。批次从整个连续先验抽取真值。角度格和频率格都在看数据前确定。

The field is uniform in ecliptic longitude $\lambda$ and $v=\sin\beta$, with equal prior mass per sky cell. Longitudes unwrap around the field center. The frequency coordinate $z=T(f-f_0)$ spans $[-0.4,0.4]$ cycles. The single-source slider allows $|z|\le0.35$ while batches sample the entire prior. Grid positions are fixed before simulation. This local prior excludes remote aliases and secondary sky modes.

在每个时间段中点取太极、LISA、天琴的 [A/E 响应](FORECAST.md)。默认 96 段，按需在天琴季度交界处再切分。用当时工作的通道子矩阵做 [Cholesky 白化](COVARIANCE33.md)。银河混淆来自[演化前景](evolution34.md)，可关闭。去源年限与观测时长独立，前者指定一组残余功率谱。工作时仪器占空比为 1。各段的高斯噪声条件独立。

We use [finite-arm A/E response](FORECAST.md) for the selected network and 96 time midpoints, splitting at TianQin duty transitions. We whiten the active submatrix of the [complex channel covariance](COVARIANCE33.md), including the [correlated foreground](evolution34.md) for the chosen subtraction horizon. Scheduled detectors operate continuously within their active intervals. The foreground scenario is independent of data span. Noise between epochs is conditionally independent.

$$
H_j(\lambda,v,z)=\sqrt{\Delta t_j}\,h_*
  \exp[2\pi i z(t_j/T-1/2)]\,L_j^{-1} R_j(\lambda,v;f_0),
\qquad L_jL_j^\dagger=C_j(f_0).
$$

$R_j$ 包含轨道相位和有限臂长传递函数。仪器响应与噪声谱均固定在载频 $f_0$，只有相干相位随试探频率改变。这是窄带近似。默认载频约 2.614 mHz、时长 365.25 天，先验半宽约 12.68 nHz。未包含频率导数、仪器系统误差或其它已分辨源。

The carrier response includes orbital phase and arm transfer functions. Only the coherent phase evolves with the trial frequency. This narrow-band approximation keeps Doppler and finite-arm factors and noise spectra at the carrier. The default half-width at 365.25 days is about 12.68 nHz. Frequency derivatives, instrumental systematics and additional resolved binaries are omitted. See [Littenberg et al.](https://arxiv.org/abs/2004.08464) for the broader Galactic binary problem.

将两个复偏振的振幅写成四个实数，独立先验宽度为 $\sigma=0.25$，实际应变尺度为 $\sigma h_*$。这个易于计算的先验不代表双白矮星族群的距离和倾角分布。实数化的白噪声各分量服从标准正态分布。记 $X$ 为实数化的 $H$，$y$ 为白化观测数据。去掉对各参数都相同的常数后，

We analytically integrate the real and imaginary parts of two polarization amplitudes with independent zero-mean Gaussian priors of width $\sigma=0.25$ in units of $h_*$. These priors simplify the calculation and do not describe population distances or inclinations. In real coordinates the whitened noise has unit variance. For the real design matrix $X$ and whitened data $y$, up to a parameter-independent constant,

$$
B=X^\mathsf{T}X+\sigma^{-2}I_4,\quad b=X^\mathsf{T}y,\quad
\log p(y\mid\lambda,v,z)=\tfrac12 b^\mathsf{T} B^{-1} b
-\tfrac12\log\det(\sigma^2 B).
$$

同一时段内频偏相位对所有通道相同，可先累加两个复匹配滤波量再旋转相位。$B$ 对频偏不变，$b$ 随频偏改变。对联合网格指数化归一、沿各轴求和得两两边缘分布和一维等尾区间。对粒度的检验使用相同观测数据。

The common phase per epoch leaves $B$ unchanged. The code rotates two complex matched-filter sums per epoch to compute $b$ at each offset. Normalizing the resulting 3D masses and summing the unwanted axes gives each density. Grid refinement reuses the same data.

| 载频 / Carrier | 标准 / Standard | 加密 / Fine |
| --- | --- | --- |
| ≤ 3.5 mHz | 48 × 48 × 97 | 80 × 80 × 161 |
| > 3.5 mHz | 64 × 64 × 257 | 96 × 96 × 385 |

## 怎样解释图与导出？ / Reading and exporting the results

- 实线是各二维边缘分布的 90% 最高后验密度区，包含密度相同的边界格。天区面积按 $\Delta\lambda\,\Delta v$ 累加。绘图会放大，读数显示可见概率。色阶按相对密度平方根着色。方向误差是两个角坐标的边缘中位数组成的方向与注入方向的角距。
- The solid line encloses at least 90% mass of the corresponding 2D marginal, including tied cells. The sky area uses $\Delta\lambda\,\Delta v$ per cell. A square-root color scale displays relative density. Zoom changes only the displayed window. The sky offset compares the direction of the marginal medians to the injection.
- 虚线是注入处七参数 Fisher 信息的边缘预测，包含四个实振幅、频偏及两个角参数。它不使用先验边界。信噪比小于 8 或矩阵不可靠时不画虚线。此处 8 仅作显示门槛。参见 [Vallisneri](https://arxiv.org/abs/gr-qc/0703086)。
- Dashed [Fisher predictions](https://arxiv.org/abs/gr-qc/0703086) use the full seven-parameter likelihood derivatives at the injection before marginalizing. They ignore prior bounds. The display hides unstable inversions and simulations below SNR 8. This threshold is a display rule only.
- 若任一坐标的单格边缘概率超过 20%，提示欠分辨。天区外圈质量超过 2.5% 或频率两端格总质量超过 1% 时提示边界效应。这些阈值用于排查，不能证明收敛。
- Check refinement when any one-dimensional bin exceeds 20% mass, and check prior sensitivity when the outer sky ring exceeds 2.5% or the outer frequency bins together exceed 1%. These flags are diagnostic heuristics.
- CSV 包含三幅二维边缘图的完整格点、坐标、步长、概率质量和 50%/90% 标记。NPY 是三维概率质量，按 $(v,\lambda,z)$ 存储，频率变化最快。首行设置链接可重建参数，角度坐标中的黄经以弧度记录。频率为 $f=f_0+z/T$。
- The pair CSV contains centers, steps, masses and 50%/90% flags. The NPY cube stores probability masses in C order $(v,\lambda,z)$ with frequency fastest. Use the CSV centers to label each axis. The first data row includes a reproducible link. Longitudes use radians, $f=f_0+z/T$.

## 覆盖率 / Coverage

每次都从连续先验重抽方向、频率与四个偏振振幅，并生成独立噪声。天区和三维联合覆盖以真值处的后验密度为阈值，累计网格中密度更高的概率质量，所得秩不超过标称值即计入。真值仅用于注入、后验完成后的秩评估和 Fisher 参考。频偏比较等尾秩 $|2F(z_\mathrm{true})-1|$，其中 $F$ 由频偏边缘分布逐格线性插值得到。所有试验计入，保留弱信号与告警。方法背景见 [Talts 等](https://arxiv.org/abs/1804.06788)。

Each prior-predictive trial draws continuous positions, offsets, quadratures and new noise. For the sky and 3D HPD test, sum the mass above the posterior density at the continuous truth after inference. For frequency use the equal-tailed rank $|2F(z_\mathrm{true})-1|$ with a piecewise linear CDF. Ranks at or below the requested level count as covered. All draws count. The injection does not guide mesh refinement. See [Talts et al.](https://arxiv.org/abs/1804.06788) for the calibration principle.

从仓库根目录执行以下命令。Run from the project root.

    node tests/joint35-model.cjs
    node tests/joint35-coverage.mjs > coverage.json

默认 SDSS J0651、三网、365.25 天、天琴逐季开关、1 年前景、种子 35。加密复用前 64 个种子。下表给出实际计数。

Default SDSS J0651 field, full network, 365.25 days, alternating TianQin quarters, one-year residual foreground, seed 35. Fine and paired standard runs use the same first 64 simulations.

| 网格 / Grid | 标称 / Nominal | 天区 / Sky | 频偏 / Offset | 三维 / Joint |
| --- | ---: | ---: | ---: | ---: |
| 标准 Standard | 50% | 131/256 | 113/256 | 128/256 |
| 标准 Standard | 90% | 234/256 | 226/256 | 231/256 |
| 配对标准 Paired standard | 50% | 41/64 | 25/64 | 36/64 |
| 配对标准 Paired standard | 90% | 59/64 | 57/64 | 59/64 |
| 配对加密 Paired fine | 50% | 41/64 | 26/64 | 36/64 |
| 配对加密 Paired fine | 90% | 60/64 | 57/64 | 59/64 |

标称 90% 时，256 次的逐点 [Wilson](https://doi.org/10.2307/2276774) 95% 区间依次为 87.33–94.26%、83.76–91.67%、85.98–93.30%。配对加密样本的 50% 天区覆盖区间为 51.82–74.71%，未覆盖标称值。配对欠分辨告警由 14 降到 4，边界告警由 51 降到 39。更细网格仍可能有偏差，不能据此宣称所有置信水平已校准。

At 90% nominal coverage the 256-trial pointwise [Wilson](https://doi.org/10.2307/2276774) 95% intervals are 87.33–94.26%, 83.76–91.67% and 85.98–93.30%. For 50% sky coverage the fine subset gives 51.82–74.71%, missing the target. In the paired subset resolution flags decrease from 14 to 4 and edge flags from 51 to 39. These are pointwise intervals, with several correlated comparisons. The experiment checks inference under the assumed generator. It cannot establish calibration at all levels, search completeness, astrophysical population coverage or performance on real data.
