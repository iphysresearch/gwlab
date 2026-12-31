# 多台站相干重建 / Coherent network reconstruction

[打开 GW170814 / Start with GW170814](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814) · [到时对比 / Delay comparison](stations40.md) · [应变与数据来源 / Public strain](GWTC3.md)

## 读图 / Reading the display

选择 GW170814，保留默认 125 ms 汉宁窗和圆偏振。单击地固系方向图可同时改变投影时延、天线响应、重建波形和残差。试着选取偏离亮区的方向，再点击“网格峰值”。用时频面板的“相干”和“残差”对照同一单元。波形与时频图共享时间游标，点击或按方向键可读数。Home 返回相干峰，方向图的 Home 返回网格峰值。

Start with GW170814 and select a direction outside the bright region. Compare the input, projection and residual in the same time–frequency tile. Inspect the shifted peaks in the detector traces, which retain their native sample times. The sky cross marks the trial direction. Select **Grid peak** to recover the maximum. Changing the window, analysis center or polarization repeats the scan. Arrow keys inspect the charts. Home restores the peak.

默认试探的平均相干功率为 2.816，每个残差维度的平均功率为 0.912。较早 250 ms 窗口中，同一投影下的每维残差功率约为 0.805。二者比值约 1.13。早期窗可能含有信号或干扰，且搜索方向会主动减小事件窗的残差。比值不能用作显著性、模型检验的 p 值或引力理论的判据。

The default trial gives mean projected power 2.816, mean residual power per remaining dimension 0.912 and earlier residual power 0.805, a ratio of about 1.13. These are dimensionless diagnostics. Optimizing the direction favors lower residuals. The earlier interval can contain an inspiral or glitches. A small residual cannot establish a detection or validate general relativity.

## 数据与时钟 / Records and time

- 25 个事件、59 条公开台站记录，其中 9 个三站、16 个双站。沿用 [GWOSC](https://gwosc.org/acknowledgement/) 的预处理数据、[各事件链接和校验值](gwtc3.json) 及 [早期事件的处理方法](METHODS.md)。记录经滤波、白化及截取，保留各站原始采样时刻。部分记录来自 GWpy 或 BayesWave，页面标注未保留数据质量标志的情况。
- The input consists of 59 processed public records from 25 events with at least two stations. The catalog lists each original source. GWOSC strain credit to LIGO, Virgo and KAGRA under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data availability does not imply an independent detection. The browser checks the recorded SHA-256 on secure origins.
- Each series uses a 4096 Hz sample clock. The reference is the nearest sample to the published GPS epoch. The catalog epoch can be rounded. The analysis spans 1024 samples from −125 ms to just before +125 ms around the selected center. The fixed earlier interval uses sample indices $[-2560,-1536)$ relative to the reference, or approximately [−625, −375) ms. Quoted intervals refer to frame centers, with half-window support on either side.
- The triaxial coordinates are Earth-fixed at the observation. East longitude and geocentric latitude do not give right ascension and declination. Positions and arm vectors follow [LALSuite 7.26.4](https://pypi.org/project/lalsuite/7.26.4/).

## 几何与投影 / Response and projection

假定一个固定偏振椭圆。东向和北向切矢经角度 $\psi$ 旋转后定义偏振基。$\epsilon=0$ 对应线偏振，$\epsilon=\pm1$ 对应两种圆偏振。单一复振幅同时驱动各台站。这里的简化投影用于观察天线方向、极化和到时约束对波形拟合的影响。没有使用完整 CBC 模板、校准误差模型或搜索流水线。

Let $\mathbf n$ point from Earth to the source. In an east–north basis rotated by $\psi$, contract the detector tensor $D=(\mathbf x\otimes\mathbf x-\mathbf y\otimes\mathbf y)/2$ with the plus and cross polarization tensors. The site at $\mathbf r_a$ has delay $\tau_a=(\mathbf r_0-\mathbf r_a)\cdot\mathbf n/c$ with respect to the first site. Positive delays represent later arrival. The positive-frequency convention is $h_\times=i\epsilon h_+$ for a Fourier kernel $e^{-2\pi ift}$.

Whitening precedes the short-time Fourier transform to limit leakage from narrow lines. We undo the previously applied unit-RMS display scaling of each white trace. Use periodic Hann frames with $N=512$ or $256$, separated by 32 samples. For the respective windows, sample the band at 48–328 Hz in steps of 8 Hz or 48–320 Hz in steps of 16 Hz. Approximate the frequency response within each bin by the response at its center. Phase-delay factors omit the finite-window shift of a rapidly varying envelope, especially for short windows and distant baselines. Independent, locally stationary detector noise and a diagonal noise matrix are assumed.

$$
g_a(f)=\frac{F_{a,+}+i\epsilon F_{a,\times}}{\sqrt{S_a(f) f_s /2}}e^{-2\pi if\tau_a},
\qquad
P(f)=\frac{g g^\dagger}{g^\dagger g}.
$$

For each complex whitened tile $z$, form $\hat z=Pz$ and $r=z-\hat z$. Projected power is $\lVert\hat z\rVert^2/\sum w^2$. Input and residual powers use the same normalization and are also divided by the number of sites $D$ or by $D-1$, respectively. Unit power is an idealized white-noise reference. Time–frequency tiles overlap and are correlated. The displayed decibel scale is clipped to [−10, 20] dB for visibility. CSV values remain linear. The sky image evaluates mean projected power over 96 longitude bins and 48 equal bins in sine latitude. This coarse conditional scan has no posterior normalization, trials correction or sky uncertainty interpretation. A two-site fit leaves one residual dimension only because polarization is constrained. Either sign of $\epsilon$ can be explored separately.

时频功率以各子空间维数和窗口平方和归一化。残差功率占比采用未除以子空间维数的能量求和。窄带相位近似忽略时间窗内包络的精确平移，尤其需要注意短窗和长基线。天空网格取经度 96 格、纬度正弦 48 格。方向图没有贝叶斯概率解释。双站情形下剩余的一个残差维度依赖固定偏振假设。

## 导出和核验 / Export and checks

还原波形时以共轭对称补足负频率，对带内分量作逆傅里叶变换，再次乘窗并重叠相加，按各采样点覆盖的窗函数平方和归一化。合成使用额外边缘帧，时频统计量仅包含事件窗中的 32 帧。波形 CSV 保留原始 GPS 字符串、试探参数、台站响应和白化单位的输入、投影及残差。时频 CSV 采用线性功率。

Waveforms use overlap-add synthesis with a second Hann window and pointwise squared-window normalization, including padding frames. The plotted input is the corresponding band-limited reconstruction. Time-domain RMS and mean tile power need not coincide. Trace exports preserve 1024 timestamps, geometry and waveform values in whitened units. The tile export has 1152 rows for the 125 ms window and 576 for 62.5 ms.

Independent NumPy transforms with LALSuite detector tensors reproduce the maximum-power sky cell in all 75 configurations (25 events × 3 settings). Maximum absolute discrepancies are below $2.6\times10^{-8}$ for aggregate powers and $3.3\times10^{-8}$ for the checked waveform samples. These checks test implementation consistency starting from conditioned data, not calibration or statistical coverage.

### 参考 / References

- [Klimenko et al., Coherent method for detection of gravitational wave bursts](https://arxiv.org/abs/0802.3232) · Network methods. This simplified rank-one exercise does not run coherent WaveBurst.
- [Abbott et al., A guide to LIGO–Virgo detector noise and extraction of transient gravitational-wave signals](https://arxiv.org/abs/1908.11170) · Whitening and interpretation.
- [GW170814 three-detector observation](https://arxiv.org/abs/1709.09660) · Published event analysis and comparison point.
