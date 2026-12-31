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

默认假定一个固定偏振椭圆。东向和北向切矢经角度 $\psi$ 旋转后定义偏振基。$\epsilon=0$ 对应线偏振，$\epsilon=\pm1$ 对应两种圆偏振。单一复振幅同时驱动各台站。这里的简化投影用于观察天线方向、极化和到时约束对波形拟合的影响。没有使用完整 CBC 模板、校准误差模型或搜索流水线。

Let $\mathbf n$ point from Earth to the source. In an east–north basis rotated by $\psi$, contract the detector tensor $D=(\mathbf x\otimes\mathbf x-\mathbf y\otimes\mathbf y)/2$ with the plus and cross polarization tensors. The site at $\mathbf r_a$ has delay $\tau_a=(\mathbf r_0-\mathbf r_a)\cdot\mathbf n/c$ with respect to the first site. Positive delays represent later arrival. The positive-frequency convention is $h_\times=i\epsilon h_+$ for a Fourier kernel $e^{-2\pi ift}$.

Whitening precedes the short-time Fourier transform to limit leakage from narrow lines. We undo the previously applied unit-RMS display scaling of each white trace. Use periodic Hann frames with $N=512$ or $256$, separated by 32 samples. For the respective windows, sample the band at 48–328 Hz in steps of 8 Hz or 48–320 Hz in steps of 16 Hz. Approximate the frequency response within each bin by the response at its center. Phase-delay factors omit the finite-window shift of a rapidly varying envelope, especially for short windows and distant baselines. Independent, locally stationary detector noise and a diagonal noise matrix are assumed.

$$
g_a(f)=\frac{F_{a,+}+i\epsilon F_{a,\times}}{\sqrt{S_a(f) f_s /2}}e^{-2\pi if\tau_a},
\qquad
P(f)=\frac{g g^\dagger}{g^\dagger g}.
$$

For each complex whitened tile $z$, form $\hat z=Pz$ and $r=z-\hat z$. Projected power is $\lVert\hat z\rVert^2/\sum w^2$. Input and residual powers use the same normalization and are also divided by the number of sites $D$ or by $D-1$, respectively. Unit power is an idealized white-noise reference. Time–frequency tiles overlap and are correlated. These expressions refer to the default fixed ellipse. The displayed decibel scale is clipped to [−10, 20] dB for visibility. CSV values remain linear. The sky image evaluates mean projected power over 96 longitude bins and 48 equal bins in sine latitude. This coarse conditional scan has no posterior normalization, trials correction or sky uncertainty interpretation. A two-site fit leaves one residual dimension only because polarization is constrained. Either sign of $\epsilon$ can be explored separately.

时频功率以各子空间维数和窗口平方和归一化。残差功率占比采用未除以子空间维数的能量求和。窄带相位近似忽略时间窗内包络的精确平移，尤其需要注意短窗和长基线。天空网格取经度 96 格、纬度正弦 48 格。方向图没有贝叶斯概率解释。双站情形下剩余的一个残差维度依赖固定偏振假设。

## 三站双偏振与零流 / Two polarizations and a null stream

用 [GW170814 双偏振拟合](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2) 观察 H1、L1 和 V1。双偏振拟合允许每个时频单元具有两个独立的复振幅。三站数据中剩下一个与两种响应都正交的复分量，称为零流。选择“残差”后，每条线表示零流投影回该台站的贡献。各站显示的三条线来自同一维零空间。双站通常没有这样的独立维度，因此双站页面仅提供固定偏振椭圆拟合。

Switching fits keeps the trial direction fixed and recomputes the sky map. **Grid peak** moves the trial to the new maximum. Selecting a different window, center or polarization rescans the grid and selects its maximum. The URL retains the event, fit, window in samples, center offset in samples, polarization controls and any off-peak trial coordinates. Only three-site data enable the free tensor fit. In this mode the polarization angle chooses a basis without changing the fitted subspace. Its control and the ellipticity control are disabled.

With noise-weighted real antenna columns $a$ and $b$ for the plus and cross responses, define the unitary delay matrix $U_{jj}=e^{-2\pi i f\tau_j}$. At each positive frequency the detector response matrix, unit null vector and projected data are

$$
A=U[a\ b],\quad q=U\frac{a\times b}{\lVert a\times b\rVert},\quad
\hat z=(I-qq^\dagger)z,\quad r=qq^\dagger z.
$$

This formulation avoids fitting the individual polarization amplitudes through an ill-conditioned inverse. The displayed minimum singular-value ratio is the minimum, over frequency, of $\sigma_2/\sigma_1=\lVert a\times b\rVert/\sigma_1^2$. A small ratio warns of poor sensitivity to the second polarization. A ratio below $10^{-6}$ excludes that direction from the two-polarization fit for numerical safety. This cutoff has no observational significance. The rank-one fit still uses the chosen ellipse.

For rank $k$ and $D$ detectors, the time–frequency powers satisfy $D P_{\rm input}=kP_{\rm coh}+(D-k)P_{\rm residual}$. The map shows $P_{\rm coh}$ per fitted dimension. Comparing raw projected energy across ranks automatically favors the larger subspace. Neither a power increase nor a smaller residual selects a physical model by itself.

在默认的 GW170814 方向切换为双偏振，零流功率为 0.757。点击新网格峰值后为 0.730，此时每个拟合维度的平均相干功率为 1.955。方向选择在同一段数据上进行，会主动降低残差。仪器噪声、校准误差、波形包络在有限时间窗内的平移和方向误差都可能影响零流。这里的比较不能单独检验广义相对论。

## 分频残差 / Residuals across bands

上方“残差检验”保留原有的两个 250 ms 时段。下方改用三个等长的 125 ms 时段，保持试探方向、响应、拟合维数、噪声谱与窗函数不变。选择左列任一频段，可以在时频图和波形图上定位中心段内残差最大的单元。

| 时段 / Interval | 帧中心范围 / Frame centers |
|---|---|
| 早期 / Early | $[-625,-500)$ ms |
| 中心 / Center | $[t_c-62.5,t_c+62.5)$ ms |
| 晚期 / Late | $[312.5,437.5)$ ms |

Here $t_c$ is the selected center offset. Offsets use the nearest sample to the catalog epoch. The UI and CSV include its rounding correction. Each interval contains 16 frame centers. Hann support extends by half a window, and the three intervals have disjoint sample support throughout the allowed range of $t_c$. Whitening can introduce correlations across intervals. Within each interval the overlapping frames are strongly correlated.

For the full band and the three disjoint sets $[48,96)$, $[96,192)$ and $[192,328]$ Hz, the table shows the mean residual power per residual dimension and the ratio $2P_{\rm center}/(P_{\rm early}+P_{\rm late})$. Band labels use the actual first and last bin centers. Bars share one scale within the table. The two controls may contain signal, glitches or filter artifacts. Their spread illustrates sensitivity to control choice. It cannot supply a calibrated confidence interval or false-alarm probability. Selecting the largest cell further biases the apparent excess.

以双偏振网格峰值的 GW170814 为例，选择 125 ms 汉宁窗。全频段中心与两侧均值之比约 0.79，48–88 Hz 为 1.40，96–184 Hz 为 0.59，192–328 Hz 为 0.83。短时段、分频方式和试探方向都会改变这些数值。

## 导出和核验 / Export and checks

还原波形时以共轭对称补足负频率，对带内分量作逆傅里叶变换，再次乘窗并重叠相加，按各采样点覆盖的窗函数平方和归一化。合成使用额外边缘帧，时频统计量仅包含事件窗中的 32 帧。波形 CSV 保留原始 GPS 字符串、试探参数、台站响应和白化单位的输入、投影及残差。时频 CSV 采用线性功率。

Waveforms use overlap-add synthesis with a second Hann window and pointwise squared-window normalization, including padding frames. The plotted input is the corresponding band-limited reconstruction. Time-domain RMS and mean tile power need not coincide. Trace exports preserve 1024 timestamps, geometry and waveform values in whitened units. The tile export has 1152 rows for the 125 ms window and 576 for 62.5 ms.

The two-polarization trace and tile exports append a fit_rank column equal to 2 and leave epsilon blank. The fixed-ellipse files retain the original columns. Bands CSV records both geometry and power for the four rows, including the central residual peak, segment bounds and the minimum singular-value ratio when available.

使用 NumPy 和 LALSuite 台站张量独立计算，双偏振模式通过奇异值分解取得零空间。固定椭圆偏振 75 组与双偏振 27 组共 102 组设置，每组扫描 4,608 个方向，全部峰值网格一致。另向时频单元注入两种独立复振幅，正确方向的双偏振残差能量占比低于 $10^{-24}$，故意偏离方向后约为 21%。此项代数测试没有模拟从时域到时频域的泄漏。

Independent NumPy transforms with LALSuite tensors reproduce the peak sky cell in all 75 fixed-ellipse trials and 27 two-polarization trials. An independent singular value decomposition checks the noise-weighted tensor projection. Maximum absolute discrepancies are below $4.4\times10^{-8}$ for aggregate powers, $3.5\times10^{-8}$ for the checked waveform samples and $6.3\times10^{-7}$ for band diagnostics including peaks. These tests start with conditioned data. They cannot certify calibration, noise stationarity or statistical coverage.

### 参考 / References

- [Wen & Schutz, Coherent Network Detection of Gravitational Waves](https://arxiv.org/abs/gr-qc/0508042) · Three-site tensor null streams.
- [Wen, Data Analysis of Gravitational Waves Using A Network of Detectors](https://arxiv.org/abs/gr-qc/0702096) · Singular-value diagnostics.
- [Klimenko et al., Coherent method for detection of gravitational wave bursts](https://arxiv.org/abs/0802.3232) · Network methods. The browser exercise does not run coherent WaveBurst.
- [Abbott et al., A guide to LIGO–Virgo detector noise and extraction of transient gravitational-wave signals](https://arxiv.org/abs/1908.11170) · Whitening and interpretation.
- [GW170814 three-detector observation](https://arxiv.org/abs/1709.09660) · Published event analysis and comparison point.
