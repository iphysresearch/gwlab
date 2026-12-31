# 从挑战时序到多频带似然 · From challenge time series to the multi-band likelihood

[运行实验 · Open the fit](https://iphysresearch.github.io/gwlab/network/challenge.html#fit38) · [文件格式 · Formats](challenge.md) · [联合推断 · Catalog inference](fit38.md)

## 操作与解释 · Using the model

1. 打开本机有权使用的 Sangria 或 TDC II 文件。选取起始行和窗口长度，训练分量设为「不扣除」。建议从 65,536 点开始。出现缺测时只分析三通道共同有效的最长连续片段，等长时选第一段。
2. 输入 2 至 6 个频带中心，单位为 mHz。先试 1.2、2、3、4。每带取最近的离散频点和左右各 8 个频点。频带之间至少留两个空频点。选定中心可在 0.5 至 10 mHz 之间。
3. 运行「联合推断」。查看各带源数的后验、共享噪声权重和残差。对太极数据，在相同窗口、频带和先验下切换两种轨道，比较结果。记录相同窗口指纹和投影指纹，确认只改变了模板。

Open an authorized local file. Keep training subtraction set to **None**. Start with 65,536 samples and the four default bands. Use the longest contiguous stretch common to X, Y and Z, breaking ties in favor of the earliest. Choose 2–6 centers between 0.5 and 10 mHz. Each band contains the nearest bin and eight neighbors on each side. Leave at least two unused bins between bands. For Taiji, switch ephemerides and repeat the fit at fixed data and priors. The two data digests should agree across the two fits.

**适用范围**　这里的原始观测是挑战文件中给出的模拟 Michelson TDI 时序。程序不会从单向链路重新合成整套仪器数据。默认演示谱线没有轨道调制，只用于熟悉操作。先验模拟另行生成观测。每带最多两个离散候选源，跨频带共享仪器和前景功率参数。短片段一般不足以定位。频带内振幅、频率和天区的简并可非常强。

**Scope**　The inputs are original simulated Michelson TDI series. One-way link products need separate preprocessing. The demo tones lack orbital modulation. The prior simulation generates fresh data. The [finite catalog model](fit38.md) permits at most two candidate sources per band and couples all bands via shared noise and foreground scales. It assumes monochromatic barycentric waves with free complex polarization amplitudes. A short segment can leave severe degeneracies in direction, amplitude and frequency. These estimates do not establish a detection, determine a physical binary catalog or calibrate a full-year Global Fit.

## 数据、星历与时标 · Products and ephemerides

| 输入 · Input | 轨道与读出 · Orbit and observable |
|---|---|
| [LDC 2a Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a) | `obs/tdi` with `TDI_GENERATION=1.5`. Use the analytic cartwheel from the Sangria manual, §§6.2–6.3. Nominal 2.5 Gm arms, both phases zero. |
| [TDC II](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) | `time` and `XYZ/{X2,Y2,Z2}` in the TDIXYZ companion. Use the bundled [Triangle-Simulator](https://github.com/TriangleDataCenter/Triangle-Simulator/tree/e6c7d0d6caa29232139d8b8a6947c211f6a676d7) MicroSateOrbitEclipticTCB position splines by default. |
| [TDC II training](https://zenodo.org/records/17538642) | `data/time`, `data/XYZ`. The same numerical option is available. For both TDC II layouts the training manual §0.4 also supplies an equal-arm fit with nominal 3 Gm arms and phases 1.40281201 and 4.54255889 rad. |

时间单位为秒，使用文件起点约定，保留非零起始时间。训练集与盲测数据的生成器、噪声和响应实现可能不同。仅识别文件结构不足以验证产品身份。Sangria 与太极分别拟合，不直接拼接时序。读取既有观测不需要网络上传。训练分量扣除时禁用推断。

Treat the supplied timestamps as barycentric seconds relative to the product's orbit epoch. No UTC conversion, time reset, detector concatenation or source-key lookup occurs. Layout checks cannot certify the identity of a file. The noise and response conventions of training and blind products can differ. The fit accepts 8,192–524,288 contiguous samples spanning up to 32 days. The selected HDF5 stays in the browser. Subtracting a known component disables the fit.

数值轨道与本站 TDI 页面共用 [orbit.bin](../tdi/orbit.bin)。加载后先验证 SHA-256，随后只用位置样条求位置、速度和加速度。支持第 0 至 364 天。仅为起点之前的推迟光路，允许首个样条段向前延伸最多 120 秒。超出覆盖范围或校验失败时停止推断，可显式改用拟合等臂轨道。

The numerical option verifies the pinned digest in [the orbital reader](../tdi/model.mjs). Position, velocity and acceleration come from the same piecewise cubic. The observation must be inside days 0–364. Only nested light paths may extend up to 120 seconds before the initial knot, using the first polynomial. If verification or coverage fails, select another window or explicitly choose the analytic fit. For the two analytic orbits we adopt the [cartwheel equations](METHODS.md) with the phases above, a sidereal year of 31,558,149.763545603 s and 149,597,870,700 m per AU for LISA. The Taiji fit uses the simulator convention of 149,600,000,000 m per AU.

## 时变响应 · Time-dependent response

令位置以光秒表示，$s$ 指向黄道坐标给出的波源，$n$ 沿光子传播方向。每段从接收时刻反推发射时刻。后一段的发射时刻就是前一段的接收时刻。每条链路包含有限臂长响应和多普勒调制。

For each leg, solve the flat-background light-time equation with positions in light seconds. Here $s$ points toward the source, $p$ is ecliptic north, $q$ east, and $n$ points from emitter to receiver.

$$
 \tau=|x_r(t)-x_e(t-\tau)|,\qquad
 n=\frac{x_r(t)-x_e(t-\tau)}{\tau},\qquad
 z=\frac{\omega\tau}{2}(1+s\cdot n).
$$

Use $F_+=(n\cdot p)^2-(n\cdot q)^2$ and $F_\times=2(n\cdot p)(n\cdot q)$. The complex light-time perturbation for one unit polarization follows the [finite-arm response](https://arxiv.org/abs/gr-qc/0209011) with the moving-emitter factor from linearizing the emission time at fixed reception.

$$
 \delta\tau_P(t)=
 \frac{\tau F_P}{2(1-n\cdot v_e)}
 \frac{\sin z}{z}\,
 \exp\left[i\omega\left(t-\frac{\tau}{2}+s\cdot\frac{x_r+x_e}{2}\right)\right].
$$

对光行时扰动求负时间导数得到分数频率。计算包含传播时间、方向、极化投影和相位的变化。沿路径组合时保留各推迟时间映射的导数。光路不计太阳引力时延、高阶相对论改正、电子学滤波或精确任务标定。

Compute the fractional-frequency perturbation as $-d\delta\tau_P/dt$, including changing direction, travel time, antenna factors and phase. Every delayed leg carries the product of all later reception-to-emission derivatives, each equal to $(1-n\cdot v_r)/(1-n\cdot v_e)$. See [Bayle, Hartwig and Staab](https://arxiv.org/abs/2103.06976) and [Tinto, Dhurandhar and Malakar](https://arxiv.org/abs/2212.05967). Use two round trips in each order for X₁.₅ and four in the orders ABBA and BAAB for X₂. A and B in these words denote the two arms. Rotate vertices cyclically to obtain Y and Z, then use $A=(Z-X)/\sqrt2$ and $E=(X-2Y+Z)/\sqrt6$. Overall signs depend on the subtraction convention. The calculation omits Solar gravitational delays, higher-order relativistic effects, instrument electronics and detailed mission calibration.

## 频带与噪声 · Projections and noise

取 $T=n\Delta t$，$r_j=j-(n-1)/2$。以连续片段的中点为相位原点，按实际采样时刻投影。输入独立于上方 Welch 谱和 FFT 长度选择。所有候选频率以 $1/T$ 为单位相对于每带中心偏移。

$$
 Y_k=\frac{2}{n}\sum_{j=0}^{n-1}
 w_j y_j e^{-2\pi i k r_j/n},\qquad
 w_j=\cos^2(\pi r_j/n).
$$

The centered Hann projections have the [same row covariance](challenge37.md) in both real quadratures under locally flat noise. The first three diagonals are $3/8,1/4,1/16$. Solve against its Cholesky factor, then divide each real and imaginary component by $\sqrt{S_{\rm inst}(k/T)/T}$. Retain A real, A imaginary, E real and E imaginary at each frequency. Data remain unrounded. The **same** linear operations apply to each complex template.

模板使用 $17+\lceil 3T/86400\rceil$ 个等间隔时刻计算缓变响应，再用四点局部三次插值，直接对各原始采样点的窗函数和载频求和。该窄带近似忽略负频镜像。低频、短窗口或频带边缘更易出现镜像污染。比较更长窗口可以检查结果稳定性。

For each trial direction and barycentric tone, evaluate the slowly varying complex envelope at the stated knots and project its local cubic interpolant against the exact discrete carrier. The input signal convention is the real part of $(h_+R_+ + h_\times R_\times)e^{2\pi i f(t-t_m)}$, with complex coefficients measured in units of $10^{-22}$ and midpoint $t_m$. The narrow-band approximation drops the negative-frequency image. It matters most in short windows at low frequency. Templates for one band do not include leakage from sources fitted in other bands. Frequency drift, eccentricity and annual changes of foreground anisotropy are outside this fit.

仪器参考谱采用[本站设计噪声](NOISE.md)的等臂模型。令 $x=2\pi fL/c$，X₁.₅ 的功率因子为 $4\sin^2x$，X₂ 还需乘 $4\sin^2(2x)$。先验模拟与演示使用已知演示白噪声水平。前景采用统一的一年参考情景，实际分析窗口长度并不等于该情景的扣除时长。

The [nominal instrument spectrum](NOISE.md) is an equal-arm reference even when the signal uses numerical orbits. The foreground reference is the one-year unresolved LISA fit of [Robson, Cornish and Liu](https://arxiv.org/abs/1803.01944), eq. 14 and table 1, projected through the sky-averaged response. It serves as a shape prior for both missions. Neither reference is estimated from a challenge answer key. The fit varies their common power multipliers. It neglects residual A/E cross-noise, spectral slopes within the whitening kernel, transient contamination and correlations between disjoint bands. For the built-in demo the white-noise reference is $2\Delta t\,10^{-42}$.

## 验证 · Checks

| 核验 · Test | 结果与边界 · Result and scope |
|---|---|
| 本机原始观测 · Local observations | Chromium, Firefox and WebKit each ran two 65,536-sample windows from Sangria v2 (rows 0 and 6200000), TDC II GlobalFit TDIXYZ and TDCII1.1 (rows 0 and 6144000). Repeating one TDC II run with the analytic orbit yielded 21 fits and 84 band checks. SHA-256 over the retained AET rows matched Python. Maximum relative discrepancy in whitened energy against independent FFT and dense Gram calculations was below $4.1\times10^{-12}$. |
| 模板复核 · Independent templates | At one direction and a tone near 3 mHz, differentiate total optical paths numerically and project a real time-domain injection by FFT. Across both polarizations and all three orbit options the largest relative template norm error was below $2.4\times10^{-8}$ for 65,536 samples. |
| 边界测试 · Edge cases | At 8,192 samples, 5 s cadence and a 0.3784 mHz tone offset from the 0.5 mHz band center, the largest relative error reached 0.109%. At 524,288 samples and 10 mHz the tested numerical-orbit case stayed below $9\times10^{-8}$. These examples are not a bound over parameter space. |

上述检验针对代码与模型的数值一致性。它们不验证挑战目录恢复率、源数后验覆盖率或真实任务的星历精度。浏览器合成测试另行验证星历错误、越界和已扣除训练分量均不能静默推断。真实文件仅在回环服务器上测试，保留数值误差摘要，不保留原始时序。

The tests check implementation of the stated model. They do not measure catalog completeness or astrophysical posterior coverage. The optional private-file check requires local authorized files, NumPy, SciPy, h5py and Playwright. It rejects non-loopback targets and retains aggregate errors only.

```sh
node tests/raw38-model.cjs
python3 -B tests/raw38-compare.py
python3 -B tests/raw38-compare.py --stress
BROWSER=chromium node tests/raw38.cjs BASE_URL OUTPUT_DIR
BROWSER=chromium node tests/raw38-files.cjs LOCAL_URL OUTPUT_DIR SANGRIA TDIXYZ TRAIN
```

Repeat browser commands with `firefox` and `webkit`.
