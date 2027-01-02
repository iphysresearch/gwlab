# 回收光腔与公开应变 / Optical recycling and calibrated strain

[打开实验 / Open experiment](https://iphysresearch.github.io/gwlab/instruments/?lab=cavity#detail49) · [数据索引 / Manifest](../events/gwtc3.json) · [带通和谱估计 / Conditioning](../events/METHODS.md)

## 怎样比较 / What to compare

1. 选 GW150914 的 H1，保持输入激光 40 W、臂长 3994.5 m、精细度 450、PRM 透过率 3% 和 SRM 透过率 35%。切到光学增益，比较低频和高频。旁路 SRM，耦合腔的极点从约 389 Hz 回到单臂的 41.7 Hz。图中上方单臂实验的纵轴是归一化场响应，下方增益包含功率与双臂差分响应。
2. 降低输入功率，比较同一条 H1 记录及两个探针 SNR。功率减到四分之一，模拟场的幅度减半，附加散粒噪声折算到输入端的振幅谱密度加倍。
3. 换到 GW170814 的 V1，再换到 GW190814 的 L1。比较事件外噪声谱。各站记录均按同一套假想光路重放。图中光路参数不代表任一台站当时的实际配置。

Choose H1 for GW150914. Set input power to 40 W, arm length to 3994.5 m, finesse to 450 and power transmissions to 3% (PRM) and 35% (SRM). Bypassing the SRM moves the short-cavity pole from about 389 Hz to 41.7 Hz. Quartering the input power halves the simulated field and doubles the strain-equivalent shot-noise amplitude. Compare the noise spectrum with V1 for GW170814 or L1 for GW190814. The same hypothetical optics are applied to every stream. They do not describe the historical settings of these detectors.

## 光学模型 / Field model

采用等长、共振、无损、端镜全反射的法布里–珀罗双臂，迈克耳孙工作于暗端。PRM 和 SRM 的滑块给出功率透过率，计算时除以 100。PRM 表示功率回收镜，SRM 表示信号回收镜，AS 表示暗端。功率回收只影响载波。等效载波路径每圈的功率损耗固定为 2.5%，是实验设定。图中线宽仅用于提示强度变化，两臂旁的 kW 标记为单臂循环功率。

Equal resonant arms have a perfectly reflecting end mirror and a lossless input mirror. The Michelson operates on a dark fringe. The power recycling mirror (PRM) controls the carrier. The signal recycling mirror (SRM) controls extraction of the differential sidebands at the antisymmetric port (AS). Sliders give power transmissions in percent. The effective carrier return loses an assumed 2.5% of its power. The kW reading is the circulating power in **one** arm and the line thickness is illustrative.

$$
G_{\rm PR}=\frac{T_p}{(1-\sqrt{(1-T_p)(1-0.025)})^2},\qquad
P_{\rm BS}=P_{\rm in}G_{\rm PR},\qquad
P_{\rm arm}=\frac{P_{\rm BS}}{2}\frac{1+r}{1-r}.
$$

在正入射、加偏振与臂轴对齐的约定下，低频时差分臂长为 $Lh$。激光波长为 1064 nm。两束光在分束器处各引入 $1/\sqrt{2}$ 的分光系数。加上往返的两倍位移相位，得到下式。采用短信号回收腔极限，忽略该腔自身在音频边带上的传播时间，使用对载波反谐振的信号提取符号。单臂反射场为 $R=(r-z)/(1-rz)$，反馈因子为 $\sqrt{T_s}/(1-aR)$。对应表达式也可用下式中的 $q$ 合并。

For normal incidence and an aligned plus polarization the long-wavelength differential arm displacement is $Lh$. Use a 1064 nm carrier and the short signal-extraction cavity limit. With the chosen signs the tuned extraction sideband sees arm reflection $R=(r-z)/(1-rz)$ and feedback $\sqrt{T_s}/(1-aR)$. The two factors of $1/\sqrt{2}$ from splitting and recombining the beams cancel the factor of two from the round-trip phase. The equivalent transfer is

$$
T=2L/c,\quad r=\exp[-2\operatorname{asinh}(\sin(\pi/(2\mathcal{F})))],\quad
a=\sqrt{1-T_s},\quad q=\frac{r-a}{1-ar},\quad z=e^{-2\pi i fT},
$$

$$
G(f)=\sqrt{P_{\rm BS}}\frac{2\pi L}{\lambda}\frac{1+r}{1-r}
\frac{\sqrt{T_s}}{1+a}\frac{1-q}{1-qz}\,
e^{-i\pi fT}\frac{\sin(\pi fT)}{\pi fT}.
$$

耦合极点读数只针对有效腔因子，不包含最后的引力波有限传播项。若 $q\le 0$ 或反正弦自变量大于 1，首个自由光谱范围内没有半功率交点。场单位是 $\sqrt{\rm W}$。这里不涉及光电流和数字控制信号。

The half-power frequency refers to the effective cavity alone, before the final finite light-travel factor. There is no crossing if $q\le0$ or the inverse sine argument exceeds unity. The field uses $\sqrt{\rm W}$. Photocurrent, detuning, feedback, radiation pressure, squeezed light and optical loss in the signal path are omitted.

$$f_{1/2}=\frac{1}{\pi T}\arcsin\frac{1-q}{2\sqrt q}.$$

## 实测输入与独立探针 / Measured input and independent test signal

使用 [GWOSC](https://gwosc.org/acknowledgement/) 发布的 LIGO 和 Virgo 校准应变记录，40 个事件共 74 路。每次选定事件后校验数据标识和采样长度。支持 Web Crypto 的浏览器另校验本站数据包摘要。CSV 保存的是原始 GWOSC 应变文件的 SHA-256。保持原站时间和符号，不做峰值平移。公开记录中本已包含仪器读出噪声。将其送入另一套光路，不能还原当时探测器的暗端输出。

The [GWOSC](https://gwosc.org/acknowledgement/) records are calibrated LIGO and Virgo strain from 40 events and 74 available streams. A stream may be available even when the individual instrument did not claim a detection. Record ID and sample dimensions are checked, with SHA-256 verification of each GWLab packet when Web Crypto is available. The CSV instead identifies the original strain file by its SHA-256. No event peak is shifted and no detector sign flipped. Applying a hypothetical readout to already calibrated data cannot recover the original dark-port field.

从已带通的应变中截取相对最近采样点 $[-2048,2047]$ 的样本。记录长 1 s，采样率为 4096 Hz，两端各 512 个点使用正弦平方渐消。傅里叶相位以截取窗口起点为零。取 35 至 350 Hz 各整数频率的正、负频率共轭对，分别合成图中的输入与输出。图只显示中央 375 ms，RMS 覆盖加窗后完整一秒。边界按周期延拓，长衰减腔在窗口边缘可能受影响。频域导出仅保留正频率。

Take samples $[-2048,2047]$ relative to the sample nearest the catalog time from the bandpassed strain. Use a one-second record at 4096 Hz with 512-sample sine-squared tapers on both edges. Fourier phases refer to the start of that record. Synthesize both traces from conjugate pairs at integer frequencies from 35 to 350 Hz. Only the central 375 ms are shown. RMS spans the full tapered second. Periodic continuation can affect the window edges for long storage times. The CSV contains positive frequencies only.

$$
\tilde E(f_k)=G(f_k)\,\tilde h(f_k),\qquad
\tilde h(f_k)=\Delta t\sum_{j=0}^{4095}w_j h_j e^{-2\pi i k j/4096}.
$$

探针为 $\sigma=8$ ms、峰值 $4\times10^{-22}$、中心频率 150 Hz 的高斯余弦。对其解析傅里叶变换使用单边 PSD、1 Hz 的频率步长和 35–350 Hz 频带。$S_h$ 采用事件外的 Welch 功率谱作为固定输入背景。仅施加线性滤波时信号与噪声的增益在 SNR 中相消。额外叠加理想相位正交分量真空噪声时，单位探测效率下取单边功率谱 $S_E=h_{\rm P}c/(2\lambda)$，$h_{\rm P}$ 为普朗克常数。这里测量的是附加读出代价。实测背景已经包含原有仪器噪声，不能用这种叠加方式预测更换光腔后的真实台站灵敏度。

The independent probe is a Gaussian cosine at 150 Hz with envelope width $\sigma=8$ ms and peak strain $4\times10^{-22}$. Its analytic spectrum is integrated on a 1 Hz grid over 35–350 Hz. $S_h$ is the one-sided off-event Welch PSD. Filtering alone preserves SNR because signal and background share the same transfer. The hypothetical additional floor is a single phase-quadrature vacuum field with unit detection efficiency and one-sided PSD $S_E=h_{\rm P}c/(2\lambda)$, where $h_{\rm P}$ is Planck's constant. The measured background already includes the original readout noise. This differential experiment cannot predict a retuned detector's absolute sensitivity or a measured event SNR.

$$
\rho_{\mathrm{filter}}^2=4\sum_k
\frac{|G_k\tilde h_{\mathrm{probe},k}|^2}{|G_k|^2 S_{h,k}}\Delta f,\quad
\rho_{\mathrm{extra}}^2=4\sum_k
\frac{|\tilde h_{\mathrm{probe},k}|^2}{S_{h,k}+S_E/|G_k|^2}\Delta f.
$$

## 参考 / References

- [Aasi et al., Advanced LIGO](https://arxiv.org/abs/1411.4547) and [Abbott et al., GW150914 and the Advanced LIGO detectors](https://doi.org/10.1103/PhysRevLett.116.131103) · optical layout and design context.
- [Bond et al., Interferometer Techniques for Gravitational-Wave Detection](https://dcc.ligo.org/public/0122/P1500233/001/Interferometer_Techniques.pdf) · field sums, coupled cavities and quadrature conventions.
- [LIGO/Virgo data analysis guide](https://arxiv.org/abs/1908.11170) · calibrated strain, noise PSD and SNR.
- [GWOSC data acknowledgments](https://gwosc.org/acknowledgement/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [catalog, versions and original source links](../events/gwtc3.json).
