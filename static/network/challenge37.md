# 原始观测中的谱线 · Bayesian line inference from local observations

[打开 A/E 推断 · Open the fit](https://iphysresearch.github.io/gwlab/network/challenge.html#bayes37) · [文件与通道 · File conventions](challenge.md)

## 先做一次实验 · Quick experiment

1. 保留合成示例的 3 mHz 中心，点击「推断原始窗口」。查看相位参考时刻、90% 最高后验密度区域与噪声相关系数。把中心改为 7.5 mHz 再试。第二条线在 X、Y、Z 中同相，变换到 A、E 时会相消。在 T 中能看到这条线。
2. 打开有权使用的 [LDC 2a Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a)、[TDC II TDIXYZ](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) 或 [TDC II 训练文件](https://zenodo.org/records/17538642)。在频谱游标处点击「在此频带推断」，或直接填写中心。调整窗口、中心或任一先验会清除旧结果。训练集的已知分量扣除功能与原始观测推断互斥。
3. 固定窗口、中心和半宽，比较不同系数先验下的结果。查看是否有多个不连通的可信区、先验边界截断或异常残差。切换显示 XYZ / AET 不应改变相同频带的结果。

Select **Fit original window** at 3 mHz in the demo. Try 7.5 mHz next. This second tone is common to all three Michelson channels, so it appears in T and cancels from A and E. Load an authorized local file, choose the window and enter a center or copy the frequency cursor. Vary the coefficient prior at fixed center and width. Check for separated modes, boundary truncation and unusual residuals.

**适用范围**　这是模拟挑战观测的探测器系窄带拟合。模型假定片段内频率、通道幅相和局部噪声谱近似恒定。有效噪声可包含未分辨双星和邻线残差。结果无法区分仪器噪声与银河系前景，不能确定天区、内禀应变、源数或探测显著性。长窗口中的轨道调制、时延响应和频率演化可能使这个模型失效。本站多频带多源模拟使用另一套观测模型。

**Scope**　The challenge files contain simulated TDI observations. This fit estimates one stationary **detector-frame** line and a locally constant effective noise covariance. Unresolved binaries and unmodeled lines can enter that covariance. The fit cannot separate instrumental and confusion noise, recover sky position or intrinsic strain, infer source count, or establish a detection. It omits annual motion, the time-dependent TDI response and chirps. For a longer span those effects can dominate. The separate multi-band simulation has its own likelihood.

## 似然输入 · Likelihood inputs

推断读取所选窗口中的原始双精度采样值。Welch 估计只辅助选频，不向似然提供谱值。对三个通道使用共同有效掩码，取最长连续片段，等长取最早的一段。不插值、不使用训练分量或波源目录。需至少 256 点，最多 524288 点。相位以该片段首末样本之间的中点为基准。

Use the longest contiguous finite stretch shared by all three channels in the loaded window, breaking ties in favor of the earliest. The fit uses 256–524288 samples. It never interpolates across a gap or consumes a source catalog, supplied training component or Welch spectrum. The optional **Fit this frequency band** action copies the Welch cursor as a prior center. The nearest Welch bin may differ from the frequency entered above it.

$$
 A=(Z-X)/\sqrt{2},\qquad E=(X-2Y+Z)/\sqrt{6}.
$$

Let $n$ be the retained length, $T=n\Delta t$, $r_i=i-(n-1)/2$, and $t_m$ the midpoint of the first and last retained timestamps. The two channels share $f$ and have separate real cosine and sine coefficients in the rows of $B$. The phase convention is

$$
 c_j\cos\theta_i + s_j\sin\theta_i = a_j\cos(\theta_i+\phi_j),\quad
 \theta_i=2\pi f r_i\Delta t,\quad \phi_j=\operatorname{atan2}(-s_j,c_j).
$$

频率均匀先验为 $[f_c-h/T,f_c+h/T]$。两端向外取整到傅里叶频点，再各保留 12 个频点来估计局部噪声。改变半宽也会改变参与计算的数据范围。不能把不同半宽的证据值当成固定数据的模型比较。

The frequency prior is uniform over the stated band. Use $d$ consecutive integer bins from $\lfloor f_cT-h\rfloor-12$ through $\lceil f_cT+h\rceil+12$, inclusive. Require $k_{\min}\ge 2$ and $2k_{\max}\le n-3$ to exclude edge couplings. Changing $h$ changes the data band as well as the prior. Local evidence for a band selected after inspecting the spectrum does not account for that selection.

对时序和两个模板使用同一居中 Hann 窗。分别投影到余弦、正弦两组基。投影产生的行间相关性通过带状 Cholesky 分解白化。再拟合通道间的实协方差，这一步保留 A、E 之间的相关性。

Project the original samples and both templates using the same centered Hann window. For channel vector $y$ the cosine rows are

$$
 Y_{k,c}=\frac{2}{n}\sum_i w_i y_i\cos(2\pi k r_i/n),\qquad
 w_i=\tfrac12[1+\cos(2\pi r_i/n)].
$$

Use positive sine for the second block. The design matrix $X$ is this projection applied to the two columns $\cos\theta_i,\sin\theta_i$. The implementation uses the analytic finite-sample kernel, including the negative-frequency image,

$$
 D(x)=\frac{\sin(\pi x)}{n\sin(\pi x/n)},\qquad
 P(x)=\tfrac12D(x)+\tfrac14[D(x-1)+D(x+1)].
$$

The nonzero blocks are $P(fT-k)+P(fT+k)$ for cosine and $P(fT-k)-P(fT+k)$ for sine. Use the continuous limit at zero. The tapered projections have row covariance $V$ with identical cosine and sine blocks. Diagonals at offsets 0, 1 and 2 are $3/8,1/4,1/16$ respectively. All other entries vanish under the flat-noise assumption. We absorb channel scale into the real, symmetric $2\times2$ matrix $\Sigma$. Its diagonal times $T$ gives the local **one-sided** PSD. A complex cross-spectrum or a rapidly changing noise floor would require a different model.

## 参数边缘化 · Marginalization

采用[矩阵正态多元回归](https://statproofbook.github.io/P/mblr-post.html)。两个正交系数的先验行独立，各自的通道协方差为 $s^2\Sigma$，其中 $s$ 为页面的 σ。协方差先验在有线和无线两个假设中相同。检验的对象是此局部频带内的单一谱线。

With $m=2d$ real rows and two channels, the model and priors are

$$
 Y\mid B,\Sigma,f\sim \mathcal{MN}(XB,V,\Sigma),\qquad
 B\mid\Sigma\sim \mathcal{MN}(0,s^2 I,\Sigma),\qquad
 p(\Sigma)\propto |\Sigma|^{-3/2}.
$$

The same improper covariance prior and parameterization appear under both hypotheses. Its common multiplicative constant cancels in this ratio. Define

$$
 S=Y^\top V^{-1}Y,\quad
 G=X^\top V^{-1}X+s^{-2}I,\quad
 M=G^{-1}X^\top V^{-1}Y,\quad R=S-M^\top G M.
$$

Integrating the two coefficient rows and then $\Sigma$ gives a natural log ratio against noise alone,

$$
 \ell(f)=-\log |s^2G|-d\log (|R|/|S|).
$$

The reported local log Bayes factor is the log of the uniform-prior average of $\exp(\ell)$. We integrate by adaptive midpoint quadrature starting at 32 subintervals per Fourier bin. Local maxima are probed before refinement. Near the peak, intervals with log variation above 0.05 subdivide to depth 18. Bin widths enter both posterior mass and evidence. The 90% highest posterior density set accumulates whole cells in descending density order. Its mass may slightly exceed 90%. Approximation error can be larger for narrow unresolved modes.

条件于频率，协方差服从逆 Wishart 后验，系数服从矩阵正态后验。基于归一化频率分布分层抽取 4096 次，固定种子 37167。振幅、相位、PSD 和相关系数均报告 5%、50%、95% 分位数。相位围绕圆均值展开后再折回主值区间。相位集中度很低时不宜解读单个中心值。

At each of 4096 stratified frequency draws (seed 37167) sample $\Sigma\sim IW(R,m)$ and $B\sim\mathcal{MN}(M,G^{-1},\Sigma)$. Channel summaries use 5th, 50th and 95th percentiles. Phase quantiles are taken after unwrapping around the circular mean and wrapped back into the principal interval. A small phase resultant indicates weak concentration.

预测检验使用白化后各行的最大马氏距离平方 $D_{\max}$。重复数据在给定参数下的尾概率为 $1-[1-\exp(-D_{\max}/2)]^m$，页面显示其后验均值。它用于诊断局部模型，不能解释为误警率。

The posterior predictive check takes the largest squared Mahalanobis distance among the $m$ residual rows after whitening by $V$. The replicate tail area given each draw is averaged over the posterior. It is a model check and has no false-alarm interpretation.

## 导出与复核 · Reproduction

后验 JSON 仅在本机点击导出，包含模型、窗口索引、频率网格、后验摘要和诊断，不含原始时序、文件名或训练分量。安全上下文中还记录显示基底下三个通道完整窗口的 SHA-256。报告可透露派生参数，请按原数据条款处理。

The optional JSON download uses `gwlab.challenge-line/v1`. The profile columns are frequency in Hz, posterior density per Hz, cell mass, 90% membership, fixed-frequency log ratio and cell width in Hz. The window digest, when available, covers all three displayed channels in order as little-endian doubles including the common missing mask. It excludes timestamps and is **not** a whole-file checksum. No original time series or local names are included. Treat derived parameters according to the applicable data terms.

| 核验 · Check | 结果 · Result |
|---|---|
| 内置示例 · Demo | 44,686 retained samples out of 65,536. The 90% region contains 3 mHz. A/E local log factors at 3 and 7.5 mHz are 266.409 and −8.469. |
| 匹配模型注入 · Matched-model injections | 128 draws at fixed noise correlation 0.4. The frequency HPD covered 120/128. The amplitude intervals covered 119/128 and 111/128. The PSD intervals covered 108/128 and 113/128. These counts do not calibrate challenge-file recovery. |
| 独立复算 · Independent computation | Sangria v2 at rows 0 and 6200000, TDC II TDIXYZ and TDCII1.1 at rows 0 and 6144000. Use 65,536 samples at 5 s cadence per window and centers 3 and 6.22 mHz respectively. Chromium, Firefox and WebKit completed 18 fits. At 138 frequency points a direct sampled-template FFT and dense covariance calculation agreed in log ratio to within $2.1\times10^{-10}$. This checks implementation on selected windows only. |

The independent calculation uses $K=V+s^2XX^\top$ and subtracts the noise-only score at $K=V$ from $-\log|K|-d\log|Y^\top K^{-1}Y|$. It also recomputes the integrated log ratio **on the exported grid**. A separate analytic two-peak test checks quadrature. The optional local verification needs h5py, NumPy, SciPy, Playwright and authorized copies of the three products. Only numerical summaries are retained. No challenge files ship with the site.

```sh
node tests/challenge37-model.cjs
node tests/challenge37-sweep.mjs
BROWSER=chromium node tests/challenge37.cjs BASE_URL OUTPUT_DIR
BROWSER=chromium node tests/challenge37-files.cjs LOCAL_URL OUTPUT_DIR SANGRIA TDIXYZ TRAIN
```

Repeat the browser tests with `firefox` and `webkit`. The last command accepts a loopback origin only.
