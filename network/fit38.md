# 原始观测的跨频带变维拟合 / A trans-dimensional fit across observation bands

[先验注入实验 / Prior injection](https://iphysresearch.github.io/gwlab/network/challenge.html?fit=prior#fit38) · [打开本机文件 / Open a local file](https://iphysresearch.github.io/gwlab/network/challenge.html#fit38) · [轨道和响应 / Orbits and response](raw38.md) · [六通道模拟 / Six-channel experiment](transband.md)

## 这个实验回答什么问题？ / What does this experiment test?

给定**一台星座**的模拟挑战原始窗口，在多个不重叠窄带里，哪些频率和天区格点可能包含信号？在改变同时允许的仪器功率谱尺度后，总源数会怎样变化？先试运行先验注入，再勾选“显示注入”。切换“扩展 η 上限至 512”可检查噪声先验对推断的影响。比较固定数据时请使用同一个观测窗口，先验模拟切换后会生成新数据。

For **one constellation** and several non-overlapping bands, ask which frequency and sky cells could contain signals, and how a wider prior on instrument power changes the inferred total count. Start with a prior injection, then reveal its labels. For a sensitivity check on the same data, use a fixed observation window. Changing the prior also changes a prior-predictive simulation.

- 支持 [LDC 2a Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a) 的 TDI 1.5、[TDC II 第二代 XYZ](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) 和 [TDC II 训练数据](https://zenodo.org/records/17538642)。分析只接受未扣除训练分量的完整 XYZ 或其 AET 变换。数据留在浏览器。内置谱线为简单正弦，缺少轨道调制，适合演示模型失配。
- The input is a local Sangria 1.5 or TDC II second-generation XYZ record, optionally transformed to AET. Subtracting any supplied training component disables this fit. The ordinary built-in tones lack orbital modulation. A separate prior simulation replaces them with model-generated data and is unavailable on challenge files.

[GLASS](https://arxiv.org/abs/2301.03673) 与 [Littenberg 等的银河系双星分析](https://arxiv.org/abs/2004.08464) 提供多源联合建模背景。这里采用浏览器可枚举的有限模型。每带只允许零、一或两颗单色圆轨道双星。证据和天图对这个模型求和，局限包括角分辨率、离散频率、固定前景形状、每带源数上限、未建模的宽带源和跨带泄漏。它无法验证真实天体探测、连续天区可信面积或完整任务星表。

The method is a reduced finite calculation informed by work on [GLASS](https://arxiv.org/abs/2301.03673) and [Galactic binaries](https://arxiv.org/abs/2004.08464). Each window permits 0, 1 or 2 monochromatic circular binaries. Angular and frequency quantization, the limit on multiplicity, unmodeled broadband sources, inter-band leakage and a fixed foreground shape limit interpretation. The results cannot establish an astrophysical detection, continuous sky credible area or full-mission catalog.

## 数据、噪声与先验 / Observations, noise and priors

1. 从最长连续片段取 2–6 个频带，输入的载频对齐至 $1/T$ 的傅里叶频格。每带含中心及左右各 8 个频点的 A/E 复投影。频率偏移 $u=Δf T$ 取 −5 至 +5，间距为 1 或 0.5。窗口相关性的消除、轨道运动、TDI 相位及适用范围见[响应说明](raw38.md)。
2. 每源占一个黄经、黄纬正弦及频率的格点。黄经与黄纬正弦采用均匀区间中心。每带独立抽取截断到 0–2 的泊松源数，参数 $μ$。给定源数后从全体格点中均匀无放回选择。两颗源可同频，但不能使用同一天区和频率的同一格点。
3. 标称仪器谱单位下，投影实部与虚部的方差均为 $v=η+α F$。$F$ 是每个频点的参考前景与仪器功率比，由[标称设计](NOISE.md)和 [Robson、Cornish 与 Liu 的一年期参考谱，式 14 与表 1](https://arxiv.org/abs/1803.01944)计算。跨带共享倍率。忽略去除 Hann 窗相关后残余的频点相关和 A/E 相关。
4. $η$ 的默认网格为 0.5、1、2、8。宽网格保留原四点，另加 4、16、32、64、128、256、512。$α$ 取 0、0.5、1、3。每种网格内所有组合等权。改变网格会改变先验分布。若角功率谱、前景谱形或仪器模型失配，$η$ 会吸收未解析信号的功率。

Each of 2–6 bands uses 17 complex A/E projections on the longest common gap-free stretch of duration $T$. Centers snap to Fourier bins. Source offsets run from −5 to +5 bins in unit or half-bin increments. See the [response model](raw38.md) for window decorrelation, orbital dynamics and TDI phase. A grid cell combines uniform longitude and sine-latitude bin centers with one offset. In each band, draw a Poisson count with parameter $μ$ truncated at two. Conditional on count, select distinct cells uniformly without replacement. Co-frequency sources at different sky cells are allowed.

Both quadratures use variance $v=η+α F$ in nominal instrument units. The foreground-to-instrument power ratio $F$ varies across bins, using the [instrument model](NOISE.md) and the [one-year reference foreground](https://arxiv.org/abs/1803.01944). Each pair of multipliers has equal prior mass. The default $η$ grid is 0.5, 1, 2, 8. The wide option adds 4, 16, 32, 64, 128, 256, 512. Both use $α$ in 0, 0.5, 1, 3. We neglect remaining inter-bin and A/E correlations after Hann decorrelation. Unresolved signals or errors in the assumed spectrum can affect $η$.

| 网格 / Grid | 黄经 × 黄纬 / Sky | 频偏 / Offsets | 格点 / Cells | 每带目录 / Catalogs per band |
| --- | ---: | ---: | ---: | ---: |
| 快速 / Quick | 4 × 2 | 11 | 88 | 3,917 |
| 标准 / Standard | 4 × 3 | 11 | 132 | 8,779 |
| 精细 / Fine | 6 × 4 | 21 | 504 | 127,261 |

## 有限求和与全局抽样 / Finite summation and global sampling

在频带 $i$、给定目录 $s$ 和噪声格点 $q=(η,α)$ 时，用 $\sqrt v$ 逐项归一化投影和模板。每源两列复模板对应加偏振、叉偏振。四个实正交系数的先验均为独立零均值高斯，宽度为 $σ$，单位为 $10^{-22}$。这在倾角、物理振幅上诱导非均匀先验。设归一化数据为 $y$，归一化模板乘以 $σ$ 后为 $X$。保留不同源之间的所有交叉项。

For band $i$, catalog $s$ and noise pair $q$, divide each complex observation and each template by $\sqrt v$. The two columns per source are plus and cross. Their real and imaginary coefficients have independent zero-mean Gaussian priors with standard deviation $σ$ in units of $10^{-22}$. This induces nonuniform priors on physical amplitude and inclination. Let $y$ be the whitened data and $X$ the whitened template matrix multiplied by $σ$. Retain cross terms between sources. With a complex Cholesky factor,

$$
G=I+X^\dagger X=LL^\dagger,\qquad z=L^{-1}X^\dagger y.
$$

$$
\log L_i(s,q)=-\tfrac12\Vert y\Vert^2-\sum_{a}\log v_a
+\tfrac12\Vert z\Vert^2-\log\det G+\mathrm{const}.
$$

每个复数据只计一次 $\log v$。每带枚举 $1+N+N(N-1)/2$ 个目录，按先验加权求和。记 $π_i(s)$ 为每个目录的先验质量，$Z_i(q)=\sum_s π_i(s)L_i(s,q)$。所有频带用同一个噪声格点。

The log variance sum counts each complex observation once. With $N$ cells, enumerate $1+N+N(N-1)/2$ catalogs per band. For catalog prior mass $π_i(s)$ let $Z_i(q)=\sum_s π_i(s)L_i(s,q)$. The same noise state couples all bands.

$$
P(q\mid d)\propto π(q)\prod_i Z_i(q),\qquad
P(K\mid d)=\sum_q P(q\mid d)\left[*_i P(K_i\mid d_i,q)\right](K).
$$

卷积先在给定噪声时进行，再按噪声后验加权。程序每次只为一个频带和噪声组合建立完整目录表，记录条件源数、格点包含概率及条件抽样索引。全局独立抽样先抽 $q$，再选各带目录并由条件高斯分布抽取振幅。图中总变差距离为重抽与精确离散概率之差的绝对值之和的一半。它衡量抽样误差。格点包含概率之和给出期望源数。混合模型对全空目录的证据比包含混合先验中的空表权重。

Convolve **conditional** count distributions before averaging over the noise posterior. Each temporary catalog array serves one band and noise state. Keep its conditional marginals and independently drawn indices. Global draws first select $q$, then the corresponding independent conditional catalogs and Gaussian amplitudes. Total variation is half the absolute difference summed over outcomes. It measures resampling error. Cell inclusion probabilities sum to the expected count. The displayed evidence ratio compares the mixture, including its empty-catalog prior mass, with an all-empty model.

## 先验预测检验 / Prior-predictive checks

采用 [SBC 随机秩思路](https://arxiv.org/abs/1804.06788)，各运行 96 组 LISA 与太极响应下的合成实验。每组为 65,536 个时刻，采样间隔 5 秒，首个时刻 327,680 秒。按默认先验、标准网格与参考协方差生成新数据。注入种子为 380000+i，重抽种子为 810000+i，随机秩种子为 481000+i，$i$ 从 0 至 191。每组独立重抽 512 次。

We ran 96 synthetic trials per constellation with the default prior and standard grid. Each uses 65,536 five-second samples beginning at 327,680 seconds. For trial $i$ from 0 to 191, seeds were 380000+i, 810000+i and 481000+i for injection, posterior sampling and randomized ranks. LISA and Taiji responses alternate. Each trial contains 512 independent draws. These [simulation-based calibration](https://arxiv.org/abs/1804.06788) checks cover the assumed finite model only.

| 90% 随机秩检验 / Central 90% ranks | LISA | 太极 / Taiji | 合计 / Total |
| --- | ---: | ---: | ---: |
| 总源数 / Total K | 84/96 | 87/96 | 171/192 |
| 仪器倍率 / Instrument η | 89/96 | 87/96 | 176/192 |
| 前景倍率 / Foreground α | 84/96 | 87/96 | 171/192 |
| 3 mHz 源数 / Count | 85/96 | 85/96 | 170/192 |
| 3 mHz 最强分量频偏 / Loudest offset | 88/96 | 82/96 | 170/192 |

前四行以真值以下的精确质量加真值处的质量乘均匀随机数。最后一行用偏振系数平方和最大的源，空目录记零。对 512 个样本中低于及等于真值的个数 $L,E$，采用 $(L+U(E+1))/513$。命中判据为秩落在 0.05 至 0.95 内。总源数众数等于真值仅 71/192 次。重抽访问了包含概率至少 2% 的全部 2,746 个格点，阈值降至 1% 后漏掉 5,233 个中的 6 个。总源数 TV 中位数为 0.033，95% 分位数为 0.058。格点可来自同一后验峰，这些计数不能视为独立天体数。

For the first four rows use exact posterior mass below truth plus a uniform fraction of its atom. For the last row choose the largest sum of squared quadratures and assign zero offset to empty catalogs. For $L$ smaller draws and $E$ ties use $(L+U(E+1))/513$. A hit requires rank in [0.05, 0.95]. The count mode matched truth in only 71/192 trials. Draws visited all 2,746 cells with at least 2% inclusion probability and missed 6 of 5,233 above the 1% threshold. Median total-count TV was 0.033 and the 95th percentile was 0.058. Adjacent cells can belong to the same mode.

## 挑战文件与先验敏感性 / Challenge windows and prior sensitivity

取三份挑战模拟开头 65,536 行，用 1.2、2.0、3.0 和 4.0 mHz、标准网格、默认振幅及源数先验。投影使用 [Sangria 1.5 或太极二代数值星历响应](raw38.md)。仅改变 $η$ 网格，表中列出最高联合权重的 $η,α$ 及总源数边缘众数。

The following sensitivity check keeps the first 65,536 samples and the default bands, count, scale and standard sky grid fixed. Only the $η$ prior changes. The table lists the highest-weight noise pair and the marginal mode of total K for each [response convention](raw38.md).

| 模拟产品 / Product | 默认 / Default (η, α, K) | 扩展 / Wide (η, α, K) |
| --- | --- | --- |
| LDC2 Sangria | 8, 0, 3 | 4, 0, 6 |
| TDC II XYZ | 8, 3, 5 | 128, 0, 5 |
| TDC II training | 8, 3, 5 | 128, 0, 4 |

Sangria 指明无量纲读出和 TDI 1.5。TDC II 文件按配套产品约定读取分数频率。A、E 采用正交变换。对太极标称等臂仪器谱，二代相对 1.5 代的功率因子为 $4\sin^2(4π f L/c)$，四个标称频点对应 0.090、0.248、0.543、0.930。误用代次会引入依赖频率的偏差。

Sangria specifies dimensionless data and TDI 1.5. For TDC II the fractional-frequency convention follows the companion product. The A/E transform is orthonormal. For nominal equal-arm Taiji noise the second-generation to 1.5 power factors are 0.090, 0.248, 0.543 and 0.930 across the four requested frequencies. Using the wrong generation would introduce a frequency-dependent error.

在 [TDC II 训练数据](https://zenodo.org/records/17538642) 上另做离线诊断，按相同投影对已知分量**只算功率**。四带原始混合信号的平均归一化功率为 39.35、101.82、239.07、199.27。仅仪器噪声为 1.04、1.26、1.15、1.31，仅银河系双星为 37.93、100.48、236.97、199.25。功率含交叉项，不能简单相加。训练文件提供的 A 与 E 噪声谱约为设计参考的 1.20 和 1.05 倍。该窗口明显受双星前景主导，尤其是高频带。固定一年期前景谱与两源模型会将未建模功率推入 $η$。**不能把 128 解读为实际仪器噪声倍率，也不能由 $α=0$ 判定没有银河系前景。** 其他产品不能直接沿用这一归因。

For a separate offline check on the [training file](https://zenodo.org/records/17538642), the supplied components were projected for power measurements only. The four normalized mixture powers were 39.35, 101.82, 239.07 and 199.27. Instrument-only powers were 1.04, 1.26, 1.15 and 1.31. Galactic binaries alone gave 37.93, 100.48, 236.97 and 199.25. Cross terms prevent simply adding component powers. The tabulated A/E instrument spectra were about 1.20 and 1.05 times the design. Unmodeled binary power can shift into $η$ under the fixed one-year foreground and two-source cap. **Neither an instrument calibration of 128 nor an absence of binaries at $α=0$ follows.** This attribution is specific to the training example.

最后，用 NumPy 实矩阵在三个首窗和演示数据上独立枚举快速网格目录，复用投影和模板。与复数实现相比，条件对数证据最大绝对差小于 $8×10^{-12}$，格点包含概率之差小于 $5×10^{-14}$。此项核对验证边缘化与离散求和的实现。它无法消除波形、星历或噪声假设的系统误差。

A separate NumPy real-matrix enumeration on the quick grid reused the projections and templates for the three first windows and the demo. Maximum absolute errors against the complex implementation were below $8×10^{-12}$ for conditional log evidence and $5×10^{-14}$ for cell inclusion probability. This validates the marginalization and finite summation. Waveform, ephemeris and noise systematics remain.
