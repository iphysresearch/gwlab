# 振幅边缘化与全天区定位 / All-sky inference with uncertain amplitudes

[顺行 EMRI / Prograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=1461&sky=marginal) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=1461&sky=marginal&p=17&e=0.4&x=-0.45&spin=0.85) · [固定振幅 / Fixed](sky41.md) · [Kerr 轨道 / Kerr orbits](emri42.md)

## 试一试 / Try it

打开顺行案例，等天区日期与时间轴一致。保留相同的时刻、星座和观测计划，切换振幅模型。四年末，固定振幅时的 90% 天区约为 2.08 平方度，边缘化后约为 2.19 平方度。再单独关闭一座星座，观察信噪比和定位面积是否按相同比例改变。浅色轮廓圈出 90% 最高密度区域，局部放大会截去远处的峰。

Open the prograde case and wait for the sky epoch to match the cursor. Switch amplitude models while keeping the epochs and arrays fixed. The four-year 90% area changes from about 2.08 to 2.19 square degrees. Then remove one array and compare the changes in SNR and area. The pale contour encloses the 90% highest-density set. Zooming can hide distant modes.

**适用范围**　这是零噪声模拟。噪声谱仍进入权重。四个积分参数描述正交偏振的振幅及相位自由度。它们共享同一演化轨迹，不能分别调节每个谐波的相位。质量、自旋、轨道初值、历表、到达参考时间和校准都保持固定。此先验不能用作距离或取向的天体物理分布。面积仅在这些假设下有意义，尤其要谨慎解读高信噪比的微小天区。

**Scope**　These are zero-noise injections with PSD weighting. Four real coefficients describe the amplitude and phase freedom of the two polarizations. The intrinsic trajectory, harmonic offsets, reference epoch, ephemeris and calibration stay fixed. The coefficient prior has no astrophysical interpretation as a distance or orientation distribution. In particular, the very small high-SNR areas depend on these assumptions.

## 振幅积分 / Amplitude integral

对每个试探方向，将所有星座、时间层、谐波及 A/E 通道的复响应按实部、虚部堆叠。每个观测量由正偏振和交叉偏振的复系数共同确定。系数以该模型的应变包络为单位，所有观测量共享一组系数。背景噪声按星座及频率独立处理。

For each direction $n$, stack the real and imaginary parts of the A/E data across arrays, epochs and frequencies. The complex design columns are the directed-arm responses to unit plus and cross polarizations, including orbital phase delays. Splitting their complex coefficients gives a real design matrix $X_n$ with four columns and one **shared** vector $a$ for the entire network. Amplitudes are in units of the model strain envelope. The model assumes independent A/E noise with equal PSD within each array and frequency.

$$
a=(\Re a_+,\Im a_+,\Re a_\times,\Im a_\times)^T\sim\mathcal N(0,I_4),
\qquad a_0=\left(\tfrac{1+\cos^2\iota}{2},0,0,-\cos\iota\right)^T .
$$

Each design block and its data are multiplied by $\sqrt{\Delta\rho^2}/\|z(n_0)\|$, where $z$ is the reduced injected A/E pair. The fixed track phase and common transfer factors cancel in the whitened mismatch. At each epoch the [Kerr model](emri42.md) divides the detector's stratum power among retained harmonics using their instantaneous detector responses and noise weights. The integration treats harmonics as resolved. Strongly overlapping lines can violate this assumption even when the coherent time series appears smooth. The effective polarization inclination is distinct from orbital tilt relative to the Kerr spin.

各频率分量分别计算有限臂响应和噪声功率谱。每层的信噪比平方增量按各谐波的瞬时功率贡献分配。时域波形保留相对相位，天区似然和累计信噪比则假设谐波可分辨，忽略跨谐波干涉项。近简并谱线可能破坏此假设。有效偏振倾角与绕 Kerr 自旋轴的轨道倾角含义不同。

With whitened data $d$, define $G=I_4+X_n^TX_n$ and $b=X_n^Td$. Completing the square gives

$$
-\log p(d\mid n)=\tfrac12(d^Td-b^TG^{-1}b)+\tfrac12\log\det G+\text{constant}.
$$

保留行列式项，并对四个振幅分量同时积分。数值上先以注入系数为中心平移变量，避免在高信噪比处相减两个极大的数。若偏离注入的方向也能很好地拟合数据，则用最优系数直接重算残差和先验代价。算法采用与实数四维方程等价的复数二阶厄米矩阵消元。

The determinant term accounts for the volume of supported amplitudes. The solver shifts coordinates by the injected coefficient vector for numerical stability and uses the equivalent two-column complex Hermitian system. In near-cancellation cases it recomputes the regularized residual at the posterior mode directly. The integral is analytic under the stated linear Gaussian model. Time and sky integration remain numerical.

## 读数与分辨率 / Reading the numerical checks

- 天区先验在立体角上均匀。边缘化着色的零点是采样网格最大后验密度，固定模式则相对注入。两种模式分别细分网格。面积比等于边缘化 90% 面积除以固定 90% 面积，不预设比值大于一。
- The isotropic prior is uniform in longitude and sine latitude. Marginalized colors show log density relative to the best sampled cell. Fixed colors use the injected direction as reference. The 50% and 90% areas accumulate cell probability in descending density order, fractionally counting the boundary cell. The area ratio divides the marginalized 90% area by an independently refined fixed-amplitude area.
- “网格变化”仅比较最后两次角向加密。没有上次结果时留空。网络 SNR 低于 8 或分辨率检查未通过时不报告面积。加密过程参考注入和黄道镜像方向，仍可能遗漏狭窄次峰。[网格与时间分层规则](sky41.md)。
- Grid change compares the final two angular refinements. It cannot detect all missing modes or measure time-sampling error. Areas are withheld at network SNR below 8 or if the refinement tests fail. The [adaptive grid](sky41.md) uses the injection and its ecliptic reflection as proposals, without adding point masses.

四年、默认占空比、三星座、关闭混淆前景。面积单位为平方度。后四列均为振幅边缘化结果，括号内为黄经列数和每个星座的时间层数。黄纬正弦分箱数为列数的一半。

Four years with all three arrays, default schedules and no confusion foreground. Areas in square degrees. Column labels give the initial longitude bins and time strata per array. The number of sine-latitude bins is half the longitude count.

| 波源 / Source | 固定 90% / Fixed | 50% (80, 64) | 90% (80, 64) | 90% (112, 128) | 90% (80, 256) |
|---|---:|---:|---:|---:|---:|
| J0651 | 0.46845 | 0.14359 | 0.47596 | 0.47466 | 0.48056 |
| 超大质量双黑洞 / Massive binary | 1.7568 × 10⁻⁶ | 1.6727 × 10⁻⁶ | 5.5577 × 10⁻⁶ | 5.5452 × 10⁻⁶ | 5.5478 × 10⁻⁶ |
| 圆赤道 / Circular equatorial EMRI | 0.027004 | 0.008989 | 0.029798 | 0.029872 | 0.029954 |
| 恒星级双黑洞 / Stellar binary | 0.043617 | 0.014807 | 0.049289 | 0.049375 | 0.049332 |
| 顺行 / Prograde EMRI | 2.0810 | 0.65986 | 2.1930 | 2.1560 | 2.1601 |
| 逆行 / Retrograde EMRI | 54.255 | 17.397 | 58.371 | 57.751 | 57.423 |

初始 $(p,e,x,\chi)$ 分别为 $(13,0.25,0.7,0.7)$ 和 $(17,0.4,-0.45,0.85)$。这两例同时改变了多个参数，不宜只归因于轨道方向。相对较细配置，六例中仅改变角网格的最大面积差为 0.81% 以内，仅改变时间层数为 1.66% 以内，同时加密到 (112, 128) 时为 1.72% 以内。

The two inclined examples differ in all four initial elements. They do not isolate the effect of orbital sense. Relative to each finer configuration, the largest absolute area change among these six cases was below 0.81% for (112, 64), 1.66% for (80, 256) and 1.72% for (112, 128). These observed differences give no general error bound.

## 独立复核与模拟覆盖率 / Independent checks and simulated coverage

独立复核使用相同的位置、频率与积分权重，用 NumPy 重新构建六条有向链路，并以实数四列设计矩阵计算增广最小二乘和 QR 行列式。六例各取八个方向，边缘化代价的绝对差除以参考代价与 1 的较大者，最大低于 $10^{-12}$。此项检查不验证外部星历、轨道通量或真实数据。

A separate NumPy implementation rebuilds the six directed links from the same positions, frequencies and weights. An augmented least-squares fit and real QR determinant check the complex analytic integration at eight directions for each of the six examples. The maximum absolute cost difference divided by the larger of one and the reference cost was below $10^{-12}$. This checks the numerical algebra only.

另做有限网格的先验预测检验。取 J0651 的频率轨迹和每座星座八个时刻，固定白化权重并将先验均方根 SNR 缩放至 6。在 32 × 16 等立体角网格中心均匀抽取方向，独立抽取四个标准正态振幅并加入单位高斯噪声。全部样本进入检验，未作检出筛选。用真实方向的密度排名计算后验累积概率，在所在离散格的概率范围内均匀随机化。

For the separate discrete calibration test, sample from 512 equiprobable directions, four standard normal quadratures and unit white Gaussian noise. Use the J0651 frequency history at eight epochs per array, fixed weights and an RMS SNR of six under the prior. Include every draw. Compute the posterior mass above the true pixel density plus a uniform fraction of that pixel's mass.

| 标称 / Nominal | 首批 / First 512 | 全部 / All 4,096 | 覆盖率 / Coverage | 95% Wilson interval |
|---|---:|---:|---:|---:|
| 50% | 231 | 2,027 | 49.49% | 47.96–51.02% |
| 90% | 468 | 3,696 | 90.23% | 89.29–91.11% |

首批 50% 覆盖率为 45.12%，因此在保留首批的基础上扩大到八批，随机种子依次为 420217 至 420224。区间仅描述样本波动。检验限于上述离散生成模型，实际观测、连续天区的自适应加密和探测筛选后的覆盖率均未得到验证。

The first 512 trials gave 45.12% coverage at nominal 50%, motivating seven more batches. The table includes the pilot and uses consecutive seeds 420217–420224. Intervals describe sampling variation. This finite-grid exercise does not certify the continuous adaptive map, detection-selected coverage or performance on measured data.

## 文献 / References

- [Prix & Krishnan (2009)](https://arxiv.org/abs/0907.2569) · 四振幅表述与先验选择 / four-amplitude parameterization and prior dependence. The unit Gaussian prior here is a modeling choice.
- [Cornish & Rubbo (2003)](https://arxiv.org/abs/gr-qc/0209011) · 空间激光干涉响应 / orbital modulation and finite-arm response.
- [Singer & Price (2016)](https://arxiv.org/abs/1508.03634) · 自适应天区积分背景 / background on adaptive sky integration. GWLab uses its own equal-area cells.
- [Talts et al. (2018)](https://arxiv.org/abs/1804.06788) · 先验预测模拟校准 / simulation-based calibration. This exercise uses randomized discrete sky ranks.
