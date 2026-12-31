# LISA 与太极长时程观测 · Long-baseline LISA and Taiji observations

[打开工作区 · Open the workspace](https://iphysresearch.github.io/gwlab/network/joint39.html) · [轨道和 TDI 响应 · TDI response](raw38.md) · [短窗多频带 · Multi-band fit](fit38.md)

## 先选科学问题 · Which experiment?

**Sangria 和 TDC II 是独立模拟。** 即使两个文件的时间列都从零开始，也不能推出它们的物理历元、天区坐标、相位约定或信号相同。没有独立依据时使用「并列诊断」。本页研究给定天区和取向的一条单色信号，不做全天区盲搜。

**Sangria and TDC II are independent simulations.** Equal timestamps alone establish neither a common clock nor a shared astrophysical source. Use independent analysis unless the intended experiment explicitly defines compatible conventions. This workspace targets one monochromatic tone at fixed sky position and orientation.

| 模式 · Mode | 计算内容与边界 · Meaning |
|---|---|
| 合成同源信号 · Shared synthetic signal | 在同一质心时标上生成一条可控信号，按各自轨道和 TDI 组合投影。独立高斯噪声直接在压缩后的观测空间生成。One signal is projected through two moving detectors. Independent Gaussian noise is drawn in the compressed observation space. |
| 并列诊断 · Independent | 每台仪器使用自己的文件时标、振幅、相位与频率后验。禁止合并似然。Each mission keeps its native timestamps and its own frequency and complex amplitude. No joint evidence is calculated. |
| 叠加同源注入 · Shared injection | 先读取两份文件，再把同一人造信号叠加于各自的 A/E 投影。原背景未扣除。Add a common synthetic tone to projections of the two independent backgrounds without subtracting known components. |
| 同源假设检验 · Common-source hypothesis | 不添加信号。比较一个共享频率和复振幅的条件假设与单台独立信号模型。结果不能证明两个挑战有共同源。Fit one shared amplitude and frequency conditionally, without injecting anything. This comparison cannot establish that the challenge populations share a source. |

开始时可把观测长度从 32 天延至 360 天，再拖动截止时刻。分段响应图描述单位振幅在每个片段内的相干信噪比，A、E 综合响应为平方和开根号。切换至「观测功率」查看数据而非模板。第一幅图保留完整观测轨迹，竖线表示用于参数推断的截止时间。频率图的阴影为联合等尾 90% 区间，白色虚线为注入频率。

Compare 32 and 360 days, then move the cutoff. The response plot shows expected SNR per amplitude of $10^{-22}$ with A and E combined in quadrature, or the measured sum of squared whitened components. Its full track remains visible while the vertical cursor selects complete blocks for inference. The shaded frequency range is the joint equal-tailed 90% interval. In injection modes a dashed line marks the true frequency. Changing the **span** also changes the width of the frequency prior and the injection offset. To follow exactly the same event under one prior, move the **cutoff** within a run.

## 本地文件与时标 · Local products and time

- [LDC 2a Sangria](https://lisa-ldc.lal.in2p3.fr/challenge2a) uses the compound `obs/tdi` time/X/Y/Z product and requires `instru/config/TDI_GENERATION=1.5`. The orbit follows the Sangria manual §§6.2–6.3.
- [TDC II TDIXYZ](https://github.com/TriangleDataCenter/Taiji-Data-Challenge-II-Docs-Links) uses `time` and `XYZ/{X2,Y2,Z2}`. [TDC II training](https://zenodo.org/records/17538642) uses `data/time` and `data/XYZ`. Both use X₂ and the pinned [Triangle-Simulator](https://github.com/TriangleDataCenter/Triangle-Simulator/tree/e6c7d0d6caa29232139d8b8a6947c211f6a676d7) numerical position spline on days 0–364, with the same endpoint treatment as the [response model](raw38.md).

选择有权使用的文件。后台线程用本站打包的 [h5wasm](https://github.com/usnistgov/h5wasm) 只读挂载文件，每次最多读取 16,384 行，累计一个八日片段后做复数投影。只读取文件头部所需的起始时间与步长、指定片段和格式元数据。文件、原始窗口、训练答案与波源表均不上传。导出包含派生功率、时间、后验和模型设置，请按原数据约定保存。

The worker reads at most 16,384 rows per HDF5 slice and retains one eight-day sample window per detector reader before compression. It opens no supplied answer keys or source catalogs. The optional JSON download contains derived block powers, timestamps, posteriors and settings. It excludes file names and original time samples. Respect the terms for your data products.

If epochs are explicitly mapped, the time convention is

$$
 t_{\rm common}=t_{\rm LISA}=t_{\rm Taiji}+\Delta t .
$$

该式定义同一物理时刻的文件坐标。Δt 是太极零时刻对应的 LISA 秒数。轨道使用各自文件时刻，质心相位使用公共时刻。只有用户明确填写偏移并确认质心时标、坐标轴与通道约定兼容，才可对本地文件做联合分析。有效片段无交集时停止。改变文件或偏移需重新确认。

The offset specifies the LISA seconds corresponding to Taiji time zero. Evaluate orbits in native file seconds and barycentric phase in common seconds. Relative epochs are never inferred from row indices. The common time plot starts at the earlier selected start. Independent mode instead plots elapsed time from each selected start. No leap-second conversion, drift fit, frame rotation or phase-sign calibration is attempted. Misalignment can mimic a source mismatch. The worker requires some valid overlap for a joint test. Outside the overlap it includes available complete blocks under the same signal hypothesis.

Allow independent uniform cadences of 1–50 s that divide eight days and the requested starting offset. The browser checks selected timestamps against the native grid to $10^{-6}$ of a sample. Irregular grids, missing coverage, unsupported TDI products or invalid ephemerides stop analysis. A nonfinite channel sample vetoes its entire eight-day block. Each mission needs at least two valid blocks. No phase reset or interpolation bridges gaps.

## 信号模型与观测压缩 · Signal and compression

设 $T=8$ 天，$t_m$ 为片段首末样本的中点，$u_j$ 为相对于该中点的时间。对 Michelson 时序先计算 $A=(Z-X)/\sqrt2$、$E=(X-2Y+Z)/\sqrt6$，对每个通道仅保留中心频率 $f_c$ 处的一个复数。

$$
 w_j=\cos^2(\pi u_j/T),\qquad
 d=\frac{2}{N\sigma}\sum_j w_j y_j\exp(-2\pi i f_c u_j),\qquad
 \sigma^2=\frac{3S_y(f_c)}{8T}.
$$

This is a targeted narrow-band compression. The variance per real component assumes locally stationary, flat, one-sided noise around the carrier. Use the [nominal equal-arm reference](NOISE.md) appropriate to each TDI generation. The optional [one-year confusion spectrum](https://arxiv.org/abs/1803.01944) is a LISA shape scenario for both detectors with a sky-averaged transfer. It is neither a fitted covariance nor a measured noise floor. The likelihood treats A and E, disjoint segments and both instruments as independent. Correlated foregrounds, nonstationary noise and narrow neighboring lines can invalidate its significance.

每个模板保留全部延迟光路和轨道调制。[有限臂长响应](https://arxiv.org/abs/gr-qc/0209011)和[时变频率延迟](https://arxiv.org/abs/2103.06976)沿用站内模型。黄经、黄纬、倾角和偏振角保持固定。取 $R_+,R_\times$ 为在偏振角旋转后的复响应，振幅单位为 $10^{-22}$。

$$
 R(t,f)=\frac{1+\cos^2\iota}{2}R_+(t,f)-i\cos\iota\,R_\times(t,f).
$$

For a common amplitude with phase origin at LISA zero, the template is

$$
 h(f)=\frac{10^{-22}}{T\sigma}\exp(2\pi i f t_m^{\rm common})
 \int_{-T/2}^{T/2}w(u)R(t_m+u,f)\exp[2\pi i(f-f_c)u]\,du.
$$

The carrier phase is continuous across all blocks. The implementation integrates the slowly varying response with 12 Gauss–Legendre nodes and interpolates the envelope quadratically in frequency from the prior endpoints and center. This approximation neglects the remote negative-frequency image and approximates the smooth sampled sum by an integral. It assumes negligible intrinsic frequency drift over the selected span. An accelerating binary or chirp needs a different phase model.

## 联合似然 · Likelihood

给定频率，未知复振幅 $a$ 的实部与虚部服从独立零均值高斯先验，标准差为界面上的 $s$。令 $Q=\sum |h|^2$，$z=\sum h^*d$，按已完成片段和可用仪器求和。相对于同一参考噪声模型，积分掉振幅的对数贝叶斯因子为

$$
 \log B(f)=\frac{|z|^2}{2(Q+s^{-2})}-\log(1+s^2Q).
$$

A uniform discrete prior uses 801 points over $f_c\pm2/T_{\rm span}$ for every cutoff. Average $B(f)$ over the grid and normalize it to obtain the local evidence ratio and posterior. Under a common signal, add the sufficient statistics across detectors **before** marginalizing the single complex amplitude. Independent signals instead have two frequencies and two complex amplitudes. The log factor comparing these hypotheses is $\log B_{\rm joint}-\log B_{\rm LISA}-\log B_{\rm Taiji}$. All factors condition on a chosen band and sky direction. They do not account for the selection of peaks after inspecting the data.

界面显示联合峰值频率处复振幅后验均值 $z/(Q+s^{-2})$ 的模和相位。每个正交分量的条件标准差为 $(Q+s^{-2})^{-1/2}$。该值没有边缘化频率。峰值网格概率超过 25% 或可信区接触网格边缘时显示警告。典型短窗、多峰和强信号可能需要更宽或更密的频率网格。

The synthetic injection has frequency $f_c+0.45/T_{\rm span}$ and phase 0.65 rad. These values serve only to generate the signal and to mark the injection in the plot. The detector-frame phase does not reset at the beginning of a new block. The default 360-day demonstration uses independent seeded Gaussian quadratures. The JSON export reports all cutoff summaries and only the last full probability grid. Grid indices are zero-based.

## 本地复核 · Validation

用本地 Sangria v2 和 TDC II GlobalFit TDIXYZ 各回放 360 天，分别检验并列及同源条件假设。再用 Sangria 和 TDCII1.1 训练文件叠加 96 天同源注入。测试人为指定 $\Delta t=-10967.25$ s，仅用于检查非零历元处理，并非两个任务的真实相对历元。关闭参考前景以便独立复算仪器谱。三浏览器合计 9 次运行，612 个仪器片段、1,224 个 A/E 投影，包含跨浏览器与跨模式重复。

On Chromium, Firefox and WebKit an independent Python check reread the original rows, evaluated the complex Fourier sum directly and recomputed the instrument-only noise scale. It used a finite difference of summed optical path delays, 18 temporal quadrature nodes and a separate complex matched filter. Across these runs the maximum relative error in block power was below $2.5\times10^{-12}$, the absolute log-factor discrepancy below $4.1\times10^{-5}$, and the frequency posterior total variation distance below $1.2\times10^{-7}$. The audit checks agreement with this model. It cannot establish astrophysical recovery, absolute calibration or population coverage.

```sh
node tests/joint39-model.cjs
BROWSER=chromium node tests/joint39.cjs BASE_URL OUTPUT_DIR
BROWSER=chromium node tests/joint39-files.cjs LOCAL_URL OUTPUT_DIR SANGRIA TDIXYZ TRAIN
```

Repeat with `firefox` and `webkit`. The public browser test only exercises generated data. The private-file audit requires a loopback URL, Playwright, NumPy, SciPy, h5py and authorized local copies. It retains numerical summaries only.
