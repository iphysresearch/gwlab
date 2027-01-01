# 跨历元相干推断 / Phase-coherent inference

[运行模拟 / Run](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&years=4&coherent=1#coherent46) · [复振幅与相位 / Complex amplitudes and phase](teuk46.md) · [六链路投影 / Six-link projection](wave44.md) · [轨道参考 / Reference tracks](emri42.md)

## 读图与实验范围 / Reading the experiment

选择同一颗极端质量比旋近双星的不同观测窗口，检查太极、LISA 和天琴的 A/E 通道。青色色带是无噪信号的逐点 90% 后验可信区间。切换含噪数据可查看拟合所用的样本。查看注入后，橙色虚线是真值。切换窗口、参数对或语言会保留同一次联合推断。场景箭头将参考轨道定位到相应历元，场景不会替换成某个后验样本。

Select a window to compare the A/E channels of Taiji, LISA and TianQin for the same extreme mass-ratio inspiral. Teal bands show pointwise 90% credible intervals for the latent signal. Toggle the actual simulated samples or reveal the injected waveform in amber. Changing the window, parameter pair or language retains the joint fit. The scene shortcut sets reference time only.

这是已锁定一个相位解后的**局部模拟实验**。四个窗口使用全部保留的复振幅频线。窗口起点分别为设定年限的 0%、30.4%、65.7% 和 97.2%。每窗采样 48 次，间隔 25 秒，首末采样相距 1,175 秒。共有 1,152 个分数频率观测值。窗间持续累计相位，空档没有观测值。没有搜索整周混叠或独立拟合各段相位。

This **local simulation** conditions on a chosen phase solution. Windows at 0%, 30.4%, 65.7% and 97.2% of the chosen span use all retained complex frequency groups. Each has 48 samples at 25 s cadence, 1,175 s from first to last. The 1,152 fractional-frequency measurements share one phase origin. Phase accumulates across gaps without observations. The fit omits distant cycle aliases.

## 时间与响应 / Clock and response

探测器系质量、质量比和时间缩放定义如下。符号 $r$ 表示相对于参考值的质量比倍数。

The masses are in the detector frame. The ratio $r$ is measured relative to the reference mass ratio.

$$
s=\frac{M}{10^6 M_\odot},\quad
r=\frac{\mu/M}{10^{-5}},\quad
u=t\frac{r}{s},\qquad
\boldsymbol\Psi(t)=\frac{\boldsymbol\Phi_\chi(u)}{r}+(0,0,\phi_0),\quad
\mathbf f(t)=\frac{\mathbf f_\chi(u)}{s}.
$$

在参考演化的 $(p,e,x_I)$ 上插入自旋相关的 Kerr 测地线频率和 Teukolsky 复振幅。自旋扰动改变相位与振幅，轨道通量仍固定。选择观测极角与方位后，谐波相位为 $n\Psi_r+k\Psi_\theta+m\Psi_\phi$，振幅按 $sr/D_L$ 缩放。响应算符使用真实观测时刻 $t$ 下的星座位置。天区固定为黄经 72°、黄纬 −21°，偏振角 30°。图中相位差是相对参考解的 $2\Delta\Psi_\phi$，参考圈数带旋向符号。单条谐波的相位还与其余两个基本相位有关。

Spin-dependent Kerr frequencies and Teukolsky amplitudes follow the reference $(p,e,x_I)$ track. Spin changes phases and amplitudes while the flux evolution remains fixed. At the selected viewing angles, each mode has phase $n\Psi_r+k\Psi_\theta+m\Psi_\phi$ and scales as $sr/D_L$. Detector positions use observing time $t$. The fixed ecliptic longitude, latitude and polarization angle are 72°, −21° and 30°. The phase table reports signed reference cycles and $2\Delta\Psi_\phi$ relative to the nominal orbit. Individual modes can depend on all three phases.

## 局部先验与似然 / Local prior and likelihood

取均匀、独立的五维局部先验。设 $u_*$ 为末窗起点的参考时间，$W=2\pi u_* f_\phi(u_*)$，时间以秒计。表中给出中心与半宽。自旋先验如遇数据表边界，则向内平移。质量、自旋和轨道通量之间的退化可能使结果由先验主导。

Independent uniform coordinates define one local cell. At the final window start $u_*$ on the reference track, write $W=2\pi u_* f_\phi(u_*)$ with time in seconds. A spin cell touching the edge of the table shifts inward. Degeneracies among mass, spin and orbital evolution can make results prior dominated.

|坐标 / Coordinate|中心 / Center|半宽 / Half-width|
|---|---:|---:|
|$\ln M$|$\ln M_0$|$0.115/\lvert W\rvert$|
|$\ln(\mu/M)$|$\ln(10^{-5})$|$0.115/\lvert W-\Phi_\phi(u_*)\rvert$|
|$\phi_0$|0|0.115 rad|
|$1/D_L$|$1/D_0$|$0.3/D_0$|
|$\chi$|$\chi_0+\delta\chi$|$0.065/\max_j\lvert\partial_\chi\Phi_j(u_*)\rvert$|

为比较同一信噪比下的推断能力，假定所有星座都在观测，且 A/E 各采样的噪声独立、零均值、高斯。各星座按中心模板 $h_{i,0}$ 单独设定噪声 $\sigma_i=\sqrt{3}\,\lVert h_{i,0}\rVert/\rho_0$。改变参考距离会同时改变信号幅度与模拟噪声尺度。长期观测页中的实际噪声谱、混淆前景和窗口占空比不用于此对照实验。

For a controlled comparison, all constellations observe continuously within each window. Independent zero-mean Gaussian samples have $\sigma_i=\sqrt{3}\,\lVert h_{i,0}\rVert/\rho_0$ per constellation. Changing the reference distance rescales signal and synthetic noise together. Forecast noise spectra, foregrounds and observing seasons are outside this comparison.

$$
\ln\Lambda=\sum_{i,j}\frac{d_{ij} h_{ij}-h_{ij}^2/2}{\sigma_i^2}.
$$

利用 32,768 个 Halton 点对局部先验积分。五维权重与每点相对纯噪声的对数似然均可导出。可信带由 256 个系统重采样结果逐点统计，全时段保留同一参数元组。有效样本量 $1/\sum w_i^2$ 是权重集中程度的诊断量。少于 128 时页面显示警告。

Quadrature uses 32,768 Halton points. The export includes normalized weights and log likelihood ratios against noise. Each of 256 systematically resampled parameter tuples spans every window and channel for the pointwise bands. Weight concentration $1/\sum w_i^2$ is a diagnostic, with a warning below 128.

## 加速与检验 / Acceleration and checks

注入逐采样重算复振幅、频率、累计相位及六条有向链路。拟合保留各采样的参考相位和参数一阶相位偏导，用八次多项式近似各条频线的复指数。慢变响应在每个窗口的首、中、末三个时刻求值并作二次插值。局部拟合冻结频线的慢变形状对参数的依赖，保留整体振幅缩放。白化后用两遍正交化压缩，丢弃范数低于 $10^{-5}$ 的多项式剩余方向。注入与压缩波形的白化差范数达到 0.01 时，页面拒绝报告后验。

Injection evaluates the complex amplitudes, frequencies, integrated phases and six directed links at every sample. The fit uses first phase derivatives and a degree-eight complex exponential approximation. Three demodulated response evaluations per window interpolate the slowly varying coefficients quadratically. Local shape changes in these coefficients are neglected while the overall amplitude scale is retained. A twice-orthogonalized basis drops whitened coefficient directions below $10^{-5}$. The page withholds the posterior for a whitened waveform discrepancy of 0.01 or above at the injection.

四组检验各有 512 次独立先验注入，参考信噪比 12，使用独立随机数生成器与未压缩的六链路投影。统计的是五维先验坐标中的最高后验密度区域。各行 90% 覆盖率的不确定度采用逐组 95% Wilson 区间。

Each set contains 512 independent prior draws at reference SNR 12. Validation uses a separate random generator and uncompressed directed-link projection. Highest-density regions use the five prior coordinates. The uncertainty on each 90% coverage estimate is a pointwise Wilson 95% interval.

|场景 / Case|50%|90%|Wilson 95%|
|---|---:|---:|---:|
|内侧顺行 / Inner, 4 yr|267|458|86.5–91.8%|
|外侧顺行 / Outer, 4 yr|260|460|86.9–92.2%|
|逆行 / Retrograde, 4 yr|252|458|86.5–91.8%|
|外侧顺行 / Outer, 1 yr, $s=3$, $\theta=78^\circ$, $\varphi=34^\circ$, $\delta\chi=0.015$|246|448|84.4–90.1%|

90% 联合区域总计命中 1,824/2,048，含 4 个低有效样本量案例。外侧四年组的质量与自旋边缘区间分别命中 442/512 和 444/512。注入和恢复共享基础轨道及复振幅表，不能据此确认真实观测中的覆盖率或波形精度。

The joint 90% regions covered 1,824 of 2,048 injections including four low-ESS cases. In the four-year outer case, the central mass and spin marginal intervals covered 442 and 444 of 512 injections. Shared trajectories and amplitudes leave physical waveform errors and real-data coverage untested.

[Hughes et al. · Adiabatic multivoice waveforms](https://arxiv.org/abs/2102.02713) · [Talts et al. · Simulation-based calibration](https://arxiv.org/abs/1804.06788) · [Teukolsky tables, provenance and truncation checks](teuk46.md)
