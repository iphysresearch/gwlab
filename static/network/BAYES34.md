# 已知频率的双星天区后验 / Sky posterior at a known frequency

[定位实验 / Experiment](https://iphysresearch.github.io/gwlab/network/bayes.html) · [计算程序 / Solver](bayes-model.mjs) · [验证 / Tests](https://github.com/iphysresearch/gwlab/blob/v3.4/tests/bayes34-model.cjs)

## 模拟数据 / Simulated data

给定单颗圆轨道双白矮星、频率、有效观测计划和噪声谱。每个星座使用 A/E 两通道，取[有限臂长响应](FORECAST.md)和[复协方差](COVARIANCE33.md)。跨星座相关来自[银河前景](evolution34.md)，仪器底噪独立。模拟使用给定目标并独立生成噪声。没有向页面传送实测空间引力波、私有模板或未发表的后验。

We demodulate at the known frequency of one circular binary. The sky and amplitudes are unknown to the likelihood. Use 24, 48 or 96 equal time panels for spans up to 30, 90 or 365.25 days. Split at boundaries of the alternating TianQin schedule. Use the midpoint response in each panel. For active subset $B$ and exposure $p_B\Delta t$, form the appropriate principal noise submatrix **before** Cholesky factorization. Fractional duty creates independent exposure blocks with deterministic expected durations. This is a compressed experiment with an assumed covariance.

每个通道在仪器噪声单位下计算。用 $C_B=L_B L_B^\dagger$，令 $R_B$ 为按仪器振幅谱密度归一的两列复偏振响应。模型为

$$H_B(\boldsymbol n)=h_0\sqrt{p_B\Delta t}\ L_B^{-1}R_B(\boldsymbol n),\qquad y=H(\boldsymbol n_0)a_0+\epsilon.$$

Here $a_0$ combines the injected inclination, polarization and phase. The real and imaginary parts of each whitened noise component are independent standard normals. A seeded Box–Muller sampler provides repeatable draws. The zero-noise switch sets the draw to zero while retaining the same noise covariance in the likelihood. Changing the schedule or network changes the dimensions of the compressed data. A common seed across networks does not guarantee the same noise on surviving channels.

## 条件贝叶斯后验 / Conditional Bayesian inference

全天先验按立体角均匀。将加偏振与叉偏振的两个复系数写成四个独立实分量，每分量的物理振幅先验为零均值高斯，标准差为 $s h_0$，其中 $s=0.3,1,3$。参考振幅来自模拟注入，是显式条件。此先验没有对光度距离及倾角采用天体物理先验。

For a residual with log likelihood $-\|y-Ha\|^2/2$, integrate over the four real quadratures exactly. With $B=H^\dagger H+s^{-2} I$ and $b=H^\dagger y$, the log marginalized likelihood relative to noise is

$$\ell(\boldsymbol n)=\tfrac12 b^\dagger B^{-1} b -\log\det(s^2 B).$$

The determinant term comes from the volume of the amplitude posterior. Compare the independent four-real-dimensional normal-equations check in the tests. There is no plug-in maximization over the amplitudes.

## 球面网格 / Spherical grid

这是已知注入的模拟一致性实验。注入附近的网格强制细分，不能由此评估盲搜效率或统计覆盖率。旋转坐标使注入方向位于新赤道零经度，横坐标为相对经度 $u$，纵坐标为旋转纬度的正弦 $v$。每个格的立体角为 $\Delta u\,\Delta v$。初始覆盖全天，保留未细分格的概率质量。按密度降序圈定 50% 和 90% 最高后验密度区，同密度格一起纳入。峰位为峰值格中心，偏移采用球面角距。局部视图可能裁掉次峰，面积始终在全天计算。CSV 包括旋转格边长、黄道坐标、相对对数密度、概率质量及两个区域的标记。

Start at 96 × 48 cells or 144 × 72 on the finer grid. Each pass subdivides up to 1,400 or 2,600 high-mass cells within 15 log units of the current peak. Cells touching the injection are always refined as a numerical safeguard. Stop on stability of the normalizer, 90% area and peak mass or after 12 passes. The injected point is checked against the integrated contour. A coarse grid can miss a narrow remote peak. Compare both resolutions, especially at high frequency or large SNR. These tests do not establish statistical coverage.

## Fisher 对照 / Fisher comparison

在注入点使用东西和南北方向的弧度坐标，中心差分步长为 $10^{-6}$。将四个偏振分量作为共同的未知量，累加全部观测后再用 Schur 补消去。频率固定。Fisher 预测使用似然曲率，不加振幅先验。局部高斯面积按 $-2\ln(1-P)$ 缩放，中心固定在注入点。极区坐标失效、低信噪比、矩阵退化或 90% 长半轴超过 30° 时不报告该面积。

Compare like sky coordinates, data weights, waveforms and the same fixed frequency. The separate [time evolution view](galaxy.html) treats frequency as an additional free parameter and integrates with finer time sampling. Its Fisher number should differ. A Bayesian area ratio for one noise draw is not a validation of sky coverage.

## 背景文献 / Reading

- [Littenberg et al., Global analysis of the gravitational wave signal from Galactic binaries](https://arxiv.org/abs/2004.08464). Context for joint inference. This experiment fixes the source count to one.
- [Vallisneri, Use and abuse of the Fisher information matrix](https://arxiv.org/abs/gr-qc/0703086). Limitations of local, high-SNR expansions.
- [Robson, Cornish & Liu](https://arxiv.org/abs/1803.01944), [COSMIC population](https://doi.org/10.5281/zenodo.13872540), [EM source sample](https://doi.org/10.3847/1538-4357/ad2068). See [object-level provenance](population33.md).
