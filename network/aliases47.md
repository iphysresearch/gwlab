# 跨空档的整周相位 / Cycle counting across gaps

[交互实验 / Experiment](https://iphysresearch.github.io/gwlab/network/aliases47.html?orbit=inner&windows=3) · [原始振幅表 / Amplitude tables](teuk46.md) · [局部五维模型 / Local five-dimensional model](coherent46.md)

## 相位模型 / Phase model

从 W1 和 W4 开始。首尾相隔 $T=1420.092$ 天。如果漂移相差整数周，最后一个窗起点的方位相位完全重合。窗内随时间累积的小偏差与六链路传递函数仍可区分这些假设。加入第 444.144 天的 W2 和第 959.877 天的 W3，会在不同相位处观测同一波源。在图上选一个整周区间，比较两组指针的位置。指针显示各区间内概率密度最高的**模型预测**，没有直接测量方位角。

W1 and W4 are separated by $T=1420.092$ days. At the start of W4, offsets differing by an integer have identical phase modulo a full turn. Finite window lengths and the frequency dependence of the link response weakly lift this degeneracy. W2 and W3 at days 444.144 and 959.877 probe different fractions of the same baseline. The clock hands show model predictions at two within-bin density peaks.

在固定的参考轨道上，令 $x$ 表示跨越整个基线所多走的方位周数，$u$ 表示初始方位偏移（周），$A$ 表示相对振幅。独立均匀先验取

On a fixed track, $x$ counts excess azimuthal cycles accumulated across the baseline, $u$ is the initial azimuth offset in turns and $A$ is a relative amplitude. Independent uniform priors are

$$x\in[-4.5,4.5),\quad u\in[-0.5,0.5),\quad A\in[0.7,1.3].$$

每个复振幅频率组使用同一相位钟。对于整数指标 $(m,k,n)$，

Every frequency group shares the same clock. For integer indices $(m,k,n)$,

$$\Phi_{mkn}=m\Phi_\phi+k\Phi_\theta+n\Phi_r+2\pi m(u+xt/T),\qquad
f'_{mkn}=f_{mkn}+mx/T.$$

$t$ 和 $T$ 同时以秒计，$x/T$ 是方位频率偏差。采用 [Hughes 等的绝热多谐波表示](https://arxiv.org/abs/2102.02713)，沿用参考轨道的全部保留复振幅、$57^\circ$ 观察极角和 800 Mpc 参考距离。偏差只改变相位和链路响应频率。这是一个现象学时钟检验。它不改变轨道或辐射通量。若错过的周数超出先验，本实验无法恢复。质量、自旋、初始轨道形状与天区保持固定。九个区间不等于完整物理后验中的九个独立模式。

Both times are in seconds, so $x/T$ is a frequency offset. We use all retained complex groups from the [adiabatic multivoice model](https://arxiv.org/abs/2102.02713), viewing angle $57^\circ$ and reference distance 800 Mpc. The phenomenological residual shifts phases and transfer frequencies. It leaves orbital evolution, fluxes and amplitudes fixed. Offsets outside the prior are inaccessible. Masses, spin, orbital elements and sky position are fixed. A cycle bin need not correspond to one physical mode.

## 观测与推断 / Data and inference

每窗有太极、LISA、天琴的 A/E 六个通道，每通道 48 点，采样间隔 25 秒。每座星座的 A、E 使用相同的噪声标准差。将 $x=u=0,A=1$ 的四窗参考波形在三座星座上的白化功率分别标定至 $\rho^2/3$。$\rho$ 是参考网络 SNR。实际信号功率取决于参数与使用的窗口数。测试假设各采样点和通道噪声独立且为白高斯噪声，未纳入有色前景、任务故障与相关噪声。

Each window samples A/E for Taiji, LISA and TianQin 48 times at 25 s spacing. White noise is independent across channels and samples. Each constellation gets one standard deviation calibrated for reference squared SNR $\rho^2/3$ over all four windows at $x=u=0,A=1$. Selecting fewer windows retains the noise realization and scales. The reference SNR differs from the actual injected SNR. Mission outages, foregrounds and correlations are omitted.

令 $p=d^Th$, $q=h^Th$，其中 $d$ 是白化数据，$h$ 为单位振幅的白化模板。对振幅在先验内积分。初步网格在两个方向每周各取 256 个中点。每个窗口的固定方位指标的正弦和余弦基在频率偏置先验的两个端点取值，再线性插值。相位起点的内积以每周 4,096 点的周期表进行三次插值。整周编号 $j=\lfloor x+1/2\rfloor$ 对应的概率是该区间所有网格点的后验质量之和。

For whitened data $d$ and a unit-amplitude whitened waveform $h$, let $p=d^Th$ and $q=h^Th$. Integrate over the amplitude analytically. The pilot grid uses 256 midpoint cells per turn on both axes. Sine and cosine templates grouped by azimuthal index interpolate linearly between the frequency prior edges. Inner products use cyclic cubic interpolation on 4,096 phase points per turn. The mass in cycle bin $j=\lfloor x+1/2\rfloor$ sums all cells in that bin.

$$P(x,u\mid d)\propto\int_{0.7}^{1.3}\exp(Ap-A^2 q/2)\,dA.$$

## v4.8 的局部积分与检验 / Local integration and checks in v4.8

[复现种子 4720010 / Replay seed 4720010](https://iphysresearch.github.io/gwlab/network/aliases47.html?orbit=outer&seed=4720010&snr=18&windows=3&stream=paired&reveal=1)

**操作。** 在外侧顺行轨道选择三窗、参考 SNR 18、“覆盖率序列”和种子 4720010。显示注入值并放大所选峰。初算和自适应积分都把 +4 周排在首位。密度高于注入点的后验质量从 88.7768% 变为 90.5421%，跨过 90% 的判定线。勾选四倍预算得到 90.5284%。用每周 2,048 个中点的均匀网格复核得到 90.5214%。判定的是二维联合域能否覆盖连续参数真值，与选对整周区间是两个问题。

**Try it.** Select the outer prograde orbit, three windows, reference SNR 18, Study seeds and seed 4720010. Reveal the injection and zoom to the selected peak. Both quadratures favor +4 cycles. The posterior mass at higher density than the injection rises from 88.7768% to 90.5421%, moving the true point outside the joint 90% region. A fourfold budget gives 90.5284%. A separate uniform grid with 2,048 steps per turn gives 90.5214%. Ranking the cycle bin and covering the continuous parameters answer different questions.

每个整周区间先按 $256^2$ 个等面积像素做中点积分。设粗像素归一概率为 $p_i$。标准预算 $B=2^{20}$，最密细分 $F=16$。提高预算时 $B=2^{22}, F=32$。取 $f_i$ 为不超过 $F$ 的最大二的幂，满足 $f_i^2\le Bp_i$，下限为 1。原像素按 $f_i\times f_i$ 个中点重算，未细分像素保留原积分值。自适应分配只读观测数据，不依据注入真值挑节点。新增似然评估总数不超过 $B$。

Each cycle bin starts with $256^2$ equal-area midpoint pixels. Let $p_i$ denote normalized pilot mass. The standard budget and maximum subdivision are $B=2^{20}$ and $F=16$. The larger run uses $B=2^{22}$ and $F=32$. Select the largest power of two $f_i\le F$ satisfying $f_i^2\le Bp_i$, with a floor of one. Recompute the original integral on an $f_i\times f_i$ grid, retaining unsplit estimates. Only data and priors enter the allocation. Extra likelihood evaluations are bounded by $B$.

记 $L_{ij}$ 为振幅边缘化后的似然，$L_*$ 为连续注入点处的似然。热图和导出文件保留 256 像素每周的总质量 $P_i$，密度秩 $R$ 先比较**密度**再用子像素的面积积分。$R\le 0.90$ 计作真值落入 90% 最高后验密度域。总变差衡量九个整周区间的概率差。由于分辨率有限，最初就漏掉的尖峰仍可能未获加密。局部最密网格和总变差都不能保证误差上界。

Let $L_{ij}$ denote the amplitude-marginalized likelihood and $L_*$ its value at the continuous injection. The heatmap and export retain integrated masses $P_i$ at 256 pixels per turn. The density rank $R$ compares **densities** and integrates with subpixel area weights. Coverage of the 90% highest posterior density region requires $R\le0.90$. Total variation compares the two nine-bin distributions. A missed pilot peak may evade refinement. Neither the maximum resolution nor total variation bounds the quadrature error.

$$
Z=\sum_i f_i^{-2}\sum_j L_{ij},\quad
P_i=\frac{f_i^{-2}\sum_j L_{ij}}{Z},\quad
R=\frac{\sum_i f_i^{-2}\sum_j L_{ij}\,\mathbf{1}(L_{ij}>L_*)}{Z}.
$$

这里 $Z$ 省略各粗像素共有的面积和先验常数。$Z$ omits the common coarse-pixel area and prior constants.

### 配对注入 / Paired injections

每条轨道使用 384 个种子，共 1152 组独立模拟。每组从同一真值和白噪声出发，按三档参考 SNR 重新生成观测并对三种窗口安排求后验。使用旧版随机序列的同一子集，所有后验均在本次重新计算。网页的覆盖率始终指标准预算。四倍预算仅复核每条轨道前 12 组。区间采用逐项 [Wilson 95% 公式](https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm)，不把配对观测当作新增独立样本。见 [Talts 等](https://arxiv.org/abs/1804.06788) 的模拟校准讨论。这里仅报告选定分位数的覆盖和整周恢复，不能替代完整的秩均匀性检验。

Each track has 384 seeds for 1152 independent simulations in total. For each truth and white-noise realization, regenerate observations at three reference SNRs and fit all three schedules. The seeds overlap the previous study, but all posteriors were recomputed. The page always reports coverage at the standard budget. The first 12 seeds per track were repeated at four times the budget. Intervals use pointwise [95% Wilson scores](https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm). The repeated observations are paired. Following the validation principles of [Talts et al.](https://arxiv.org/abs/1804.06788), we check selected levels and cycle recovery, without claiming a full rank-uniformity test.

|参考 SNR|窗口 / Windows|整周命中 / Top bin|二维 90% 命中 / Joint hits|Wilson 95%|初算至标准判定改变 / Pilot flips|标准至四倍改变 / 4× flips|
|---|---:|---:|---:|---:|---:|---:|
|6|2|134/1152|1046/1152|88.99–92.33%|0/1152|0/36|
|6|3|375/1152|1031/1152|87.59–91.14%|0/1152|0/36|
|6|4|725/1152|1030/1152|87.50–91.06%|0/1152|0/36|
|12|2|121/1152|1039/1152|88.34–91.78%|3/1152|0/36|
|12|3|718/1152|1036/1152|88.06–91.54%|1/1152|0/36|
|12|4|1006/1152|1038/1152|88.24–91.70%|2/1152|0/36|
|18|2|123/1152|1034/1152|87.87–91.38%|4/1152|0/36|
|18|3|885/1152|1025/1152|87.04–90.66%|3/1152|0/36|
|18|4|1084/1152|1034/1152|87.87–91.38%|4/1152|0/36|

四倍预算比较中，九区间的最大总变差为 0.000115，密度秩最大变动 0.002072。长时钟偏差仍基于固定轨道、独立白噪声和有限偏差先验，未把其他轨道的振幅或演化接入这一覆盖率实验。

In the larger-budget checks, the maximum total variation across nine bins is 0.000115 and the maximum density-rank shift is 0.002072. This benchmark uses a fixed reference track, independent white noise and bounded clock offsets. It does not transfer amplitudes or evolution from other tracks.

## v4.7 历史基准 / v4.7 historical baseline

每条轨道从连续先验独立抽取 512 次，$\rho=12$。注入逐时间点使用偏移后的频率和六条有向链路，绕开恢复时的模板插值。注入和恢复仍共用基础轨道模型与复振幅表。比较同一次注入在三种排期下的结果。二维联合域按概率密度降序构造，真值密度直接在连续参数处计算。整周集合按区间质量降序累加到至少 90%。因此离散集合的真实覆盖率可以超过 90%。区间为逐项 Wilson 95% 区间，未做多重检验修正。

Each track contributes 512 independent draws from the continuous priors at $\rho=12$. The injection evaluates shifted frequencies on six directed links at every timestamp without template interpolation. Injection and recovery share the orbital and amplitude tables. The same draws are used for all schedules. Joint regions use density ordering with the density at the true point evaluated off-grid. Integer sets accumulate bin masses down from the largest until at least 90% is included. Discrete sets can overcover. Wilson 95% intervals are pointwise. See [Talts et al. on simulation-based calibration](https://arxiv.org/abs/1804.06788) for prior-predictive checks.

|窗口 / Windows|二维 90% 域 / Joint hits|Wilson 95%|首选整周区间命中 / Top bin correct|离散 90% 集合命中 / Discrete set hits|
|---|---:|---:|---:|---:|
|2|1387/1536|88.72–91.68%|167/1536|1536/1536|
|3|1381/1536|88.30–91.32%|963/1536|1466/1536|
|4|1385/1536|88.58–91.56%|1352/1536|1513/1536|

每条轨道前 24 例将两个坐标的分辨率各加倍。整周概率的最大总变差距离为 0.00067965，连续真值密度的最高后验密度秩最大偏移 0.049769，共 0 个 90% 命中判断发生变化。阈值附近的单次判断受有限网格影响。覆盖率只适用于这里的模拟和先验。

The first 24 draws per track also used twice the resolution on both axes. The largest total variation distance for bin masses was 0.00067965. The maximum shift in the truth's HPD rank was 0.049769. There were 0 changes of 90% classification. Individual near-threshold cases remain sensitive to quadrature. Coverage is conditional on these priors and simulations.
