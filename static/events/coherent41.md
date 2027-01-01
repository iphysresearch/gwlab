# 多台站相干重建 / Coherent network reconstruction

[打开 GW170814 / Start with GW170814](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814) · [噪声背景 / Noise controls](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1#background44) · [台站漂移 / Station drift](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1#noise45) · [局部误警率 / Local FAR](#far46) · [到时对比 / Delay comparison](stations40.md) · [应变与数据来源 / Public strain](GWTC3.md)

## 读图 / Reading the display

选择 GW170814，保留默认 125 ms 汉宁窗和圆偏振。单击地固系方向图可同时改变投影时延、天线响应、重建波形和残差。试着选取偏离亮区的方向，再点击“网格峰值”。用时频面板的“相干”和“残差”对照同一单元。波形与时频图共享时间游标，点击或按方向键可读数。Home 返回相干峰，方向图的 Home 返回网格峰值。

Start with GW170814 and select a direction outside the bright region. Compare the input, projection and residual in the same time–frequency tile. Inspect the shifted peaks in the detector traces, which retain their native sample times in the default mode. The sky cross marks the trial direction. Select **Grid peak** to recover the maximum. Changing the window, analysis center or polarization repeats the scan. Arrow keys inspect the charts. Home restores the peak.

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

## 加窗前校时 / Time shift before windowing

打开 [GW170814 加窗前校时](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1)，在“时延”中切换两种处理方法。保持方向和中心时刻不变，观察粉色零流 N 和第三站的包络。缩短汉宁窗后方向图会重新搜索，比较时请重新确认方向。

The default scan applies the geometric phase at each bin center. For a short, evolving burst the detector envelopes can fall in different portions of the window. **Shift before window** evaluates each whitened series at the reference time plus its geometric delay before forming Hann frames. The trial then omits the complex delay factors to avoid double counting. The map still ranks directions by the original phase method. Its peak need not maximize the time-shifted reconstruction. The selected location is retained when switching the delay method.

For $f_s\tau_a=m_a+\mu_a$ with $m_a$ the nearest integer, the interpolated record is

$$
y_a[j]=\frac{\sum_{k=-16}^{16} b_k\,\operatorname{sinc}(k-\mu_a)\,x_a[j+m_a+k]}
{\sum_{k=-16}^{16} b_k\,\operatorname{sinc}(k-\mu_a)},\qquad
b_k=0.42+0.5\cos(\pi k/16)+0.08\cos(2\pi k/16).
$$

We use $\operatorname{sinc}(x)=\sin(\pi x)/(\pi x)$ with the continuous value at zero. This 33-tap Blackman-windowed interpolator only uses samples inside the finite record. There is no circular shift or extrapolation. The correction addresses time delays. Spectral whitening, variation of the noise spectrum within each bin and calibration remain separate approximations.

方向图总是按分频校相方式计算。切换到加窗前校时后，三个台站共用第一站的时间坐标，投影向量不再重复乘以时延相位。每个台站的插值核包含 33 个采样点，只读取有效的观测样本。此处的校时指几何时延补偿，没有拟合仪器时钟误差。台站表中的几何时延保留原值。

## 零流与跨站相消 / Scalar null stream and cancellation

在三站双偏振模式，粉色曲线 N 来自 $N=q^\dagger z$ 的带限重构。每个频点按 H1、L1、V1 顺序取 $a\times b$ 的方向。更换叉乘顺序会改变曲线符号，功率不变。N 是以 H1 为参考的白化组合。三条台站残差由同一零流投影得到，不能再当作三份独立证据。

To distinguish destructive interference from weak input, compare the residual projector $Q=I-P$ with its diagonal part, following [Chatterji et al.](https://arxiv.org/abs/gr-qc/0605002). In the three-site tensor fit $Q=qq^\dagger$. We also show the corresponding diagnostic under the fixed-ellipse assumption. Then the result depends on that assumed polarization. The two-site case has no polarization-independent null stream when its tensor response has rank two.

$$
E=\sum_{t,f} z^\dagger Q z,\qquad
I_\mathrm{inc}=\sum_{t,f}\sum_a Q_{aa} |z_a|^2,\qquad
R=E/I_\mathrm{inc}.
$$

Each sum uses 32 event frames and the same frequency bins. Power readouts divide by the tile count, the residual dimension and the sum of squared Hann weights. The ratio uses the two sums directly. The white tick marks unity on a linear scale from zero to the number of sites. Select **Incoherent** in the time–frequency view to see the diagonal term at each tile. The tile ratio can differ from the aggregate. A zero denominator gives no ratio.

非相干功率仅保留单站项。比值低于 1 表示跨站交叉项让总残差减小，超过 1 表示增大。GW170814 的双偏振网格峰值处，125 ms 汉宁窗下，加窗前校时将平均零流功率从 0.730 改为 0.723。非相干功率约 0.968，二者之比约 0.747。方向搜索、噪声涨落与偏振假设都会影响比值。这里没有构建误警分布、检出阈值或事件显著性。

## 分频残差 / Residuals across bands

上方“残差检验”保留原有的两个 250 ms 时段。下方改用三个等长的 125 ms 时段，保持试探方向、响应、拟合维数、噪声谱与窗函数不变。选择左列任一频段，可以在时频图和波形图上定位中心段内残差最大的单元。

| 时段 / Interval | 帧中心范围 / Frame centers |
|---|---|
| 早期 / Early | $[-625,-500)$ ms |
| 中心 / Center | $[t_c-62.5,t_c+62.5)$ ms |
| 晚期，分频校相 / Late, per-bin phase | $[312.5,437.5)$ ms |
| 晚期，加窗前校时 / Late, pre-aligned | $[289.0625,414.0625)$ ms |

校时模式将晚期窗提前 96 个采样点，给传播时延和插值核预留完整数据。切换时延模型时，事件窗与早期窗的时段保持不变。分频对照使用的晚期数据随之改变。

In aligned mode the late control starts 96 samples earlier to keep the largest possible shift and the entire interpolation kernel within the stored record. Across modes the late-control samples differ. The event and early intervals retain their nominal times.

Here $t_c$ is the selected center offset. Offsets use the nearest sample to the catalog epoch. The UI and CSV include its rounding correction. Each interval contains 16 frame centers. Hann support extends by half a window, and the three intervals have disjoint sample support throughout the allowed range of $t_c$. Whitening can introduce correlations across intervals. Within each interval the overlapping frames are strongly correlated.

For the full band and the three disjoint sets $[48,96)$, $[96,192)$ and $[192,328]$ Hz, the table shows the mean residual power per residual dimension and the ratio $2P_{\rm center}/(P_{\rm early}+P_{\rm late})$. Band labels use the actual first and last bin centers. Bars share one scale within the table. The two controls may contain signal, glitches or filter artifacts. Their spread illustrates sensitivity to control choice. It cannot supply a calibrated confidence interval or false-alarm probability. Selecting the largest cell further biases the apparent excess.

以双偏振网格峰值的 GW170814 为例，选择 125 ms 汉宁窗。全频段中心与两侧均值之比约 0.79，48–88 Hz 为 1.40，96–184 Hz 为 0.59，192–328 Hz 为 0.83。短时段、分频方式和试探方向都会改变这些数值。

## 事件外噪声与残差秩 / Off-source noise and residual ranks

[直接比较 GW170814 / Inspect GW170814](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1#background44) · [分段估计 PSD / Hold out the PSD training data](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1&noise=split#background44)

**先看零流功率在同一段观测中的位置。** 金色横线是事件中心 125 ms 的均值，竖虚线是事件时刻。每个点表示一次完整的事件外拟合。金色点达到或超过事件值。阴影是这些背景值的第 5 至 95 百分位，表示背景的离散程度。按左右方向键查看各窗，或导出 CSV。切换噪声估计方式时，事件和对照一起重新白化和拟合，图上方的主分析仍沿用原始设置。

For GW170814, keep a 512-sample window, two polarizations, grid peak and pre-window alignment. The full-band statistic averages 16 central frame centers. The earlier 0.723 value uses all 32 frames. Both use the same selected direction in the shared-PSD case. The shaded interval uses empirical control quantiles with linear interpolation. It describes variation among controls and gives no confidence interval on event parameters.

| 噪声估计 / PSD | 事件 / Event | 对照中位数 / Median | 达到或超过 / At least as large | 右尾秩 / Upper rank | 四频段校正 / Adjusted | 本组可达下限 / Attainable minimum |
|---|---:|---:|---:|---:|---:|---:|
| 沿用上图 / Shared | 0.56474 | 0.64465 | 29/44 | 30/45 | 100% | 6.67% |
| 分段估计 / Held out | 0.68407 | 0.87076 | 24/28 | 25/29 | 100% | 10.34% |

两种设定下，这次事件的中心零流功率都没有落入背景高端。100% 是将本次全频段右尾秩做四频段校正后的数值，不能理解为“100% 来自噪声”。这两组背景的校正结果均无法区分 5% 以下的尾部。切换到其他事件、频段或窗长时应重新看最低可达值。

### 样本与重拟合 / Sampling and refits

- 从 25 个事件共 59 条台站记录各取 32 秒。沿用 [GWOSC 应变](https://gwosc.org/acknowledgement/)、[GWpy 开放数据归档](https://gwpy.readthedocs.io/en/stable/timeseries/remote-access/) 和 [O3b BayesWave 去毛刺应变](https://zenodo.org/records/5546680)。GW191109_010717 和 GW191219_163120 用最后一种。原件链接和 SHA-256 见[目录](gwtc3.json)，质量标志缺失、通道选择与重采样见[数据说明](GWTC3.md)。仅发布各窗统计量。未用模拟信号填补观测。
- All times below are seconds relative to the start of each extracted record. GWpy checksums cover the 32 s of little-endian float64 samples. Other file checksums cover the original container. The reference sample within the extraction is the catalog field **zero** minus **phase**, taking an absent phase as zero. Frame files use one extra second on each side for polyphase resampling from 16384 to 4096 Hz.
- For standard records, estimate a one-sided Welch PSD on $[0,14)$ and $[18,32)$, then average the two. Controls use $[2,13)$ and $[19,30)$. For the GWpy extracts use the same 22 s for both, $[9,31)$ for GW151226 and $[5,27)$ for GW151012, GW170608, GW170729 and GW170823. Each Welch segment uses a 2 s periodic Hann window with a 1 s hop. Shared estimation allows the controls to influence their own whitening, which can bias the ranking.
- 分段估计只取上述 22 秒对照的最前和最后各 4 秒估计 PSD，共六个重叠谱段。剩余 14 秒分成 28 个 0.5 秒的背景块。这样隔离了估计时段和检验时段，但减少了谱平均次数，仍有整段滤波产生的相关性。两种设置对照数和取样位置也不同。
- In the held-out setting only the outer 4 s at either end of the control pool enter the PSD. The shorter estimate can be noisy. Both settings use a Tukey taper of 2 s per edge, or 1 s for GWpy, whitening with interpolated PSDs and a 35–350 Hz band with squared-sine edges at 35–45 and 335–350 Hz. Shared whitening and spectra are checked against the original event products.
- 各台站同步取窗，不做站间时间滑移。每个 0.5 秒背景块只给一个样本。事件及每个对照都以 32 帧全频功率重新搜索 4,608 个方向，取网格峰值，按所选时延方法计算中心 16 帧的分频功率。可用正圆偏振或三站双偏振，窗长 256 或 512 点。手选方向、移动中心时刻或选其他椭圆率时，页面会停用不匹配的背景。
- Each half-second block supplies one time-coincident network fit. Sample supports of the STFT and delay interpolation lie inside the block. With the nominal center, the scan uses at most sample offsets $[-896,863]$. Whitening can couple distinct blocks. Repeating the full sky search for every control includes direction selection in the reference procedure. Each selected sky cell in the CSV is a zero-based row-major index on the 96 × 48 grid, from north to south and west to east. Power columns are rounded to nine significant figures before ranking.

### 有限样本与多重比较 / Finite samples and multiplicity

令事件为第 0 行，其余 $B$ 行为同步对照，$n=B+1$。第 $i$ 行第 $j$ 个频段的每维残差功率为 $T_{ij}$。全频段与三个子频段始终成组保留，以保留频段间的相关性。右尾计数包括自身和并列值。对照没有超过事件时，单频段最小步长仍为 $1/n$。

$$
R_{ij}=\sum_{k=0}^{B}\mathbf 1\{T_{kj}\ge T_{ij}\},\quad
m_i=\min_j R_{ij},\quad
p_j=R_{0j}/n,\quad
p_{j,\mathrm{adj}}=n^{-1}\sum_{i=0}^{B}\mathbf 1\{m_i\le R_{0j}\}.
$$

This single-step minP adjustment uses all possible assignments of the event label among the observed rows. Inclusive ties are conservative. The attainable minimum is the fraction of rows tied for the smallest $m_i$. The adjusted value for a selected band can exceed the global test of the most extreme band. The correction only covers four bands for one fixed event, PSD, window and fit. Its family-wise interpretation requires exchangeable rows under the complete noise null. See [Phipson & Smyth on finite permutation counts](https://doi.org/10.2202/1544-6115.1585) and [Ge, Dudoit & Speed on multiple testing](https://genomics.princeton.edu/storeylab/papers/Ge_etal_Test_2003.pdf).

**解释边界**　带信号的事件窗和纯噪声窗口在拟合后未必可交换。漂移、毛刺、长旋近信号、白化、校准误差与搜索方向都可能影响结果。没有校正跨事件、窗长、噪声估计方式、偏振和时延方法的多次尝试。这里衡量局部残差相对于实测背景有多大，无法据此给出事件发现显著性、误警率或对广义相对论的检验。

The residual of a fitted signal may behave differently from a noise-only fit. Drift, glitches, an extended inspiral, spectral leakage and calibration error can also break exchangeability. Treat the ranks as local residual diagnostics. The exposure is insufficient for detection-level tails or a false-alarm rate. The controls cannot certify a waveform model.

### 独立复算与模拟注入 / Cross-check and synthetic stress test

Python 用 NumPy、SciPy 及 LALSuite 台站张量生成统计表。将全部白化时序逐窗交给原浏览器投影程序，复算 272 个事件拟合和 9,792 个背景拟合。方向网格均一致。40,256 个分频功率的最大绝对差低于 $1.49\times10^{-6}$。对同一张统计表用 SciPy 独立重排，右尾秩和四频段校正计数均一致。不同设置复用记录，这些数字不能作为独立样本数。

For reproduction in the development checkout run **python3 tests/background44-build.py controls.json RAW1 RAW2 --fixtures FIXTURES** with the actual input directories. Check the output against the pinned table. Run **python3 tests/background44-audit.py FIXTURES --full** to exercise the original JavaScript projection on every whitened trial and **node tests/background44-model.cjs** to compare the shared setting against all browser event products. These checks share conditioning for the split PSD. Agreement of the two projections does not validate stationarity.

另以固定种子 440094 生成 1,800 个三站独立高斯白噪声窗口，已知平坦谱，双偏振、加窗前校时、512 点窗。每 45 行一组，轮换指定事件行。在任一频段达到 5% 门槛的比例由未校正的 14.67% 变为校正后的 0.11%。同组重复使用对照，不能视为 1,800 次独立检验。离散秩在小样本下可能十分保守。

For an intentionally strong stress test add distinct Gaussian-envelope chirps at the three sites to each designated row, keeping all controls free of injections. The center frequencies are 80, 160 and 256 Hz, with a common slope of 700 Hz/s and an envelope width of 18 ms. At amplitudes of 4 and 8 times the white-noise standard deviation, the adjusted 5% criterion on any band flags 95.61% and 98.55% of the 29-row rotations respectively. These are simulated incoherent disturbances. A single-site burst can be absorbed by the free sky fit. These checks do not estimate sensitivity to astrophysical signals.

## 台站噪声变化与残差排名 / Noise drift and rank sensitivity

[比较 GW170814 的对照时段 / Inspect control windows for GW170814](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1#noise45)

先看各站功率，再切换右侧的时间范围。阴影标出参与该行排名的对照窗。上下两幅图共用游标，按左右方向键检查同一时段。黄圈标记的点仍参与计算。用“诊断 CSV”查看台站功率、稳健斜率、四组排名和逐块删去的结果。

The shaded windows enter the selected rank comparison. Arrow keys move a shared cursor between station powers and network residuals. Changing the PSD plan or band updates both charts. The CSV lists station measurements, drift estimates, four time selections and each omitted pair.

### 功率和漂移 / Power and drift

每个台站保留自己的采样时钟。选取对照窗内 16 个中心帧，帧中心相对窗中心从 −256 到 +224 采样点，步长 32。计算白化序列在各频点的汉宁窗功率，按所选频带和 16 帧取均值。为保证频谱标度一致，沿用上方的窗能量归一化与正频率约定。图中纵轴为相对该站全部对照窗中位数的分贝值。网络残差另行使用选定的时延与偏振拟合。

For the whitened stream $x$ on the native station clock, periodic Hann weights $w_j$, window length $N$ and frequency bins $K$, each control at sample $c$ contributes

$$
P_c=\frac{1}{16|K|\sum_j w_j^2}\sum_{r=-8}^{7}\sum_{k\in K}\left|\sum_{j=0}^{N-1} w_j x_{c+32r+j-N/2} e^{-2\pi i k j/N}\right|^2.
$$

Plot $d_c=10\log_{10}P_c$ after subtracting the station median $m$ in dB. The drift readout subtracts the early-half median from the late-half median. The [Theil–Sen slope](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html) in the CSV is the median of every pairwise slope in dB/s. Flag $|0.67448975(d_c-m)/\mathrm{MAD}|>3.5$ using the median absolute deviation about $m$. Suppress this score when MAD is at most $10^{-10}$ dB. This [NIST screening convention](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm) highlights unusual windows without assigning a probability to a glitch. All windows are retained. [Mozzon et al.](https://arxiv.org/abs/2002.09407) discuss changes in detector noise and their effects on searches. This exercise uses short local comparisons and does not apply their search reweighting.

### 时间分组 / Time selections

按时间先后分成两半，另按距事件的绝对时间差选最近的一半，边界并列全保留。早晚指对照窗的时间顺序，有些记录全部在事件同一侧。每组均把事件加入该组，再对所有窗重算四个频段的右尾秩及上文的最小秩校正。最后从全部对照按顺序每两个相邻窗配对，逐次删去一对，再重复四频段校正。删块范围只显示对局部数据的敏感性。四行共用数据，不能事后挑选最小排名声明发现。

For GW170814 with the shared PSD, 512 samples, two polarizations and pre-window alignment, the full-band late-minus-early shifts are +0.13, +0.36 and +0.13 dB at H1, L1 and V1. The upper ranks are 30/45 overall, 16/23 nearby, 13/23 early and 18/23 late. Dropping each successive nonoverlapping pair in turn gives four-band adjusted ranks from 97.67% to 100%. This range measures sensitivity to those 22 omissions. It supplies neither confidence limits nor a false-alarm rate. The four-band adjustment does not cover choices of time group, PSD, event, window length or projection.

### 验证与限制 / Validation and limits

单独的纯噪声模拟每组 8,192 次。三个独立子带功率服从 $\chi^2_8/8$，全频段取三者平均。只在模拟中把事件与就近一半的功率同时乘 1.4。使用全部 44 个对照时，单看全频段右尾秩不超过 10% 的比例由 8.50% 升至 15.58%。只用就近一半时，由于模拟中这一组同倍缩放，比例均为 8.06%。该示例说明非平稳性会影响排名。真实事件附近既可能有噪声漂移也可能有延伸信号，不能假定就近选窗能消除偏差。

The synthetic null above uses an imposed 40% power change at the event and its 22 nearest controls. The nearby subset is exchangeable by construction in that example. The reduction in sample size also coarsens the attainable ranks. Real data need separate checks for glitches, drift and signal leakage. No drift correction is assumed.

The private build uses **python3 tests/noise45-build.py FIXTURES static/events/noise45.json**, with the same off-source fixtures as the previous section. **node tests/noise45-model.cjs static** and **python3 tests/noise45-audit.py FIXTURES --site static** check the 25 events. A direct complex DFT on the same whitened inputs agrees on 33,984 station powers within $5\times10^{-9}$ relative error after rounding. Independent slope and rank checks cover 944 station profiles and 23,936 rank comparisons. The checks share input preprocessing.

## far46

### 双站时移背景与局部误警率 / Time slides and local false-alarm rate

[GW170814 事件峰值 / Event peak](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1#far46) · [把阈值降到 0.26 / Try a 0.26 threshold](https://iphysresearch.github.io/gwlab/events/coherent41.html?event=GW170814&rank=2&align=1&cut=0.26#far46) · [公开配对表 / Slide table](https://iphysresearch.github.io/gwlab/events/far46.json)

**这个搜索回答什么问题？** 对指定站对，取 250 ms 的两段白化应变，允许信号按光速在两站之间传播。在没有同时到达的信号时，互相关峰多常达到指定阈值？图表估计的是此项搜索按有效分析窗时长计算的局部误警率。它与上方残差排名使用不同的统计量，不能据此换算目录检出显著性。

**What is tested?** How often does a pair of whitened strain segments reach a given correlation by accident, allowing for light travel between the sites? The statistic is a prespecified pairwise correlation search. It is independent of the sky projection settings above. The time-slide rate describes chance triggers per second of analyzed gates. It cannot assign a detection significance to a catalog event.

#### 窗口与时延 / Gates and lag search

取上文同一批 [GWOSC、GWpy 与 BayesWave 公开记录](GWTC3.md)，共 25 个事件、59 路应变、43 个事件站对。每路为 32 秒、4096 Hz。应用 35–350 Hz 平滑带通和上文两套白化谱估计。事件窗固定在目录时刻附近的参考样点，不跟随手工移动的时频窗、偏振、天区和秩。只联动事件与 PSD 方案。目录时间的舍入、数据缺口、去毛刺处理和各站的数据质量限制仍然适用。

Use the 32 s strain records and the same two PSD plans as the earlier sections. Both use the tapered 35–350 Hz band at $f_s=4096$ Hz. The reference sample follows the catalog anchor even if a user changes the sky, polarization, analysis band, rank or cursor above. Let $A_i$ be the 1024 samples with offsets $[-512,512)$ at the first station. At the second station take a full 1024 samples around $j+\ell$ for every integer trial delay. Each lag uses its own sample mean and norm. With the [LAL detector vertices](https://pypi.org/project/lalsuite/7.26.4/) and $c=299792458$ m/s, define

$$
R=\left\lceil f_s \|\mathbf x_A-\mathbf x_B\|/c\right\rceil,\qquad
s_{ij}=\max_{|\ell|\le R}
\left|\frac{(A_i-\bar A_i)\cdot(B_{j+\ell}-\bar B_{j+\ell})}
{\|A_i-\bar A_i\|\ \|B_{j+\ell}-\bar B_{j+\ell}\|}\right|.
$$

H1–L1、H1–V1 和 L1–V1 对应的时延上限分别为 42、112 和 109 个采样点。向上取整最多放宽一个采样间隔。正时延表示第二站较晚。事件窗和每次背景配对都在相同的时延集合上取绝对值最大点，每窗至多计一次，不把各个时延当成独立试验。强噪声、弱信号或极化投影不同都可能改变峰的位置。这里测得的时差只描述互相关峰。

Rounding up adds less than one sample. Positive lag means the second station is later. We keep the signed event correlation at the absolute maximum and its lag, choosing the first lag in a tie. All controls repeat the same lag scan. This accounts for the lag trials in this trigger. Noise and response differences can shift the peak, which is not a fitted source direction.

#### 分段和非平稳性 / Stratification and changing noise

控制窗心距离事件大于 2 秒，彼此至少相隔 0.5 秒。共用 PSD 时有 44 窗参与比较，部分噪声数据也参与 PSD 训练。分段估计用互不重叠的 PSD 训练段和 28 个对照窗，整段傅里叶白化依然可能引入相关性。早晚两半按窗心排序，部分记录的对照窗可能全在事件同一侧。默认分别在两半内部配对，保留早晚噪声状态差异。切换到不分段配对时，加入跨段配对，观察混用不同时段的影响。分段只能减少一部分混用，段内仍可能存在非平稳性。图中同时标出前后两半的计数。

All control centers lie more than 2 s from the event and at least 0.5 s apart. The shared plan includes controls in PSD estimation. The split plan excludes those gates from PSD training, but the full-record whitening filter can still couple samples. Sort the $n$ control times, split them into two equal halves, and form all ordered pairs of distinct indices within each half. This yields $M=2(n/2)(n/2-1)$ slides. The pooled comparison forms all $n(n-1)$ slides. Early and late refer to time order. Both halves can lie on one side of the catalog epoch. Each off-diagonal pairing moves one detector clock by far more than the propagation delay. No event window participates. No window is removed based on its score.

$$
K(u)=\sum_{(i,j)\in S}\mathbf{1}[s_{ij}\ge u],\quad
T_{\rm slides}=M\,\Delta,\quad
\widehat R_{\rm gate}(u)=K(u)/T_{\rm slides},\qquad \Delta=0.25\ \mathrm{s}.
$$

这里的分母是重复配对后的有效分析窗时长，空隙、扫描时延的边缘样点都不计入。每个有序配对只算一次。原始有效时长为所用的不同窗数乘以 0.25 秒。重复使用同一批数据不增加独立观测时长，不能套用独立泊松计数误差。若 $K=0$，图中显示“未分辨”，CSV 中误警率留空。单计数刻度 $1/T_{\rm slides}$ 不是置信上限。

The denominator excludes gaps and the padding needed for lag trials. Reused exposure is distinct from the unique gated time. The step curves end at their last positive counts. The browser leaves a zero-count rate unresolved and reports the one-count scale separately. [Was et al.](https://arxiv.org/abs/0906.2120) discuss why the uncertainty from repeated time slides saturates. [Dynamic normalization in nonstationary noise](https://arxiv.org/abs/2002.09407) motivates checking the detector state. This exercise uses local Pearson normalization and time stratification only. It does not reproduce the PyCBC ranking statistic.

#### 同步窗的条件上限 / Conditional bound from simultaneous gates

只对未移位的同步对照窗 $i=j$ 计算上限。同一批数据的同步窗与时移估计有关联，不能合并增加样本量。对预先给定的站对、阈值和 PSD 方案，假定各半段内不同窗的越阈指示量独立同分布。允许早晚两段概率不同。取一段时用单侧 95% 精确二项上限。取两段时分别用单侧 97.5% 上限，再等权平均。由并集界，平均同步窗越阈概率的条件覆盖率至少为 95%。这个上限针对同步窗的背景，不是时移曲线的误差条。

For a fixed pair, threshold and PSD plan, suppose the unshifted indicators are independent and identically distributed **within** each selected half. A half with $k$ hits in $m$ gates has one-sided [Clopper–Pearson](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/binom.test.html) upper probability $U=1$ for $k=m$. Otherwise solve

$$
\sum_{j=0}^{k}{m\choose j} U^j (1-U)^{m-j}=\frac{0.05}{B},
\qquad R_{95}=\frac{\sum_{b=1}^{B} U_b}{B\Delta}.
$$

Here $B$ is one or two halves. The union bound controls the joint error even across the two halves. Their probabilities may differ. The synchronized control rate is a separate diagnostic. Time slides destroy a shared disturbance between observatories. Simultaneous gates retain it. Do not interpret this upper bound as uncertainty on the slide curve. No claim of independent gates is made for actual strain. Spectral leakage, remaining signal power, transients or changing PSD can invalidate the model. There is no trials correction for post-hoc choices across events, detector pairs, PSD plans or thresholds, and no extrapolation to a full observing run.

#### 复算 / Reproduction

以 GW170814 的 H1–L1 为例，共用 PSD 时，事件窗绝对峰值为 0.41011517。前后段内共 924 对，等效 231 秒，只有 11 秒不重复的分析窗。没有一对达到事件峰值，单计数刻度约为每秒 0.00433 次。同步窗也没有越阈，条件上限约为每秒 0.617 次。把阈值降到 0.26，前段有 7 对、后段有 21 对达到阈值，合计约每秒 0.121 次。直接混合各段约为每秒 0.148 次。两种估计共用数据，差异不能直接当作非平稳性的显著性。

The public table stores signed event peaks and absolute off-source scores as integers in units of $10^{-8}$. The control matrix is row-major, A first and B second, with times from [the control table](https://iphysresearch.github.io/gwlab/events/background44.json). The CSV gives those center offsets relative to the reference sample, membership flags for selected slides and simultaneous gates, the inclusive threshold test, and aggregate counts and exposures. The $n^2$ rows include excluded pairs for inspection. Count only flagged rows.

The private checkout uses **python3 tests/far46-build.py FIXTURES** after the control build above. **python3 tests/far46-audit.py RAW1 RAW2** reopens the pinned raw files with the same conditioning and replaces the FFT search with direct time-domain correlations. It checks 113,864 off-diagonal pairs, 3,096 diagonal pairs and 86 signed event peaks across both PSD plans. The maximum absolute error is below $5\times10^{-9}$ after rounding. **node tests/far46-model.cjs static** repeats the count checks and numerical inversion. The two implementations enumerate independent binomial counts at all 5,202 combinations of two sample sizes and two probabilities on a 51-point grid. The minimum coverage there is 97.56%. This checks the conditional calculation on that grid, not the independence or stationarity of measured detector noise.

## 导出和核验 / Export and checks

还原波形时以共轭对称补足负频率，对带内分量作逆傅里叶变换，再次乘窗并重叠相加，按各采样点覆盖的窗函数平方和归一化。合成使用额外边缘帧，时频统计量仅包含事件窗中的 32 帧。波形 CSV 保留原始 GPS 字符串、试探参数、台站响应和白化单位的输入、投影及残差。时频 CSV 采用线性功率。

Waveforms use overlap-add synthesis with a second Hann window and pointwise squared-window normalization, including padding frames. The plotted input is the corresponding band-limited reconstruction. Time-domain RMS and mean tile power need not coincide. Trace exports preserve 1024 timestamps, geometry and waveform values in whitened units. The tile export has 1152 rows for the 125 ms window and 576 for 62.5 ms.

In the default timing mode, the two-polarization trace and tile exports append a fit_rank column equal to 2 and leave epsilon blank. The fixed-ellipse files retain the original columns. Bands CSV records both geometry and power for the four rows, including the central residual peak, segment bounds and the minimum singular-value ratio when available.

使用 NumPy 和 LALSuite 台站张量独立计算，双偏振模式通过奇异值分解取得零空间。固定椭圆偏振 75 组与双偏振 27 组共 102 组设置，每组扫描 4,608 个方向，全部峰值网格一致。另向时频单元注入两种独立复振幅，正确方向的双偏振残差能量占比低于 $10^{-24}$，故意偏离方向后约为 21%。此项代数测试没有模拟从时域到时频域的泄漏。

Independent NumPy transforms with LALSuite tensors reproduce the peak sky cell in all 75 fixed-ellipse trials and 27 two-polarization trials. An independent singular value decomposition checks the noise-weighted tensor projection. Maximum absolute discrepancies are below $4.4\times10^{-8}$ for aggregate powers, $3.5\times10^{-8}$ for the checked waveform samples and $6.3\times10^{-7}$ for band diagnostics including peaks. These tests start with conditioned data. They cannot certify calibration, noise stationarity or statistical coverage.

### 校时与零流复算 / Delay and null-stream checks

在加窗前校时模式，波形和分频 CSV 增加 `time_reference` 列，时频 CSV 另含 `incoherent_power`。双偏振模式另可下载零流 CSV，含 1024 个样本、参考站、几何参数和时延处理方法。每条输出保留与目录时刻的偏移和 GPS 时间字符串。

With full sample checks enabled, NumPy finite-record correlation, independent LAL tensors and an oriented singular-value decomposition reproduce all 102 fixed-direction time-shifted trials. The maximum absolute error across 264,192 projected samples is below $1.46\times10^{-7}$. For both delay methods together the maximum over 55,296 scalar null samples is below $1.70\times10^{-7}$ in whitened units. The largest discrepancy in the aggregate aligned power and ratio checks is below $3.1\times10^{-8}$. LAL detector tensors use single precision. Run the private numerical checks with `GWLAB_VALIDATE_WAVES=1 node tests/coherent41-model.cjs > model.json` followed by `python3 tests/coherent41-audit.py model.json`. Without the environment variable, the test retains six representative sample indices per configuration.

另用**合成时域注入**检验窗内平移效应。两个独立的高斯包络线性啁啾以解析时延投到三站，功率谱取平坦常量，不加噪声。注入地固经度 28°，纬度 −22°，偏振角 15°。在 125 ms 窗中，正确方向分频校相的零流能量占比为 0.00829，加窗前校时后约为 $1.97\times10^{-12}$。把试探经度改为 70° 时，校时后的占比约为 0.286。单独在 V1 注入脉冲时，交叉项消失，残差与非相干功率之比为 1。该试验只隔离已知延迟造成的窗内失配，不能用其残差量级预测真实仪器表现。

For the same noiseless synthetic chirps, the 62.5 ms window gives an energy fraction of 0.0302 with phase-only delays and approximately $1.97\times10^{-12}$ after alignment. These fractions refer to residual energy divided by total input energy. They are distinct from the interference ratio. The injection has a flat noise spectrum by construction and does not test calibration, source modeling or realistic noise.

### 参考 / References

- [Chatterji et al., Coherent network analysis technique for discriminating gravitational-wave bursts from instrumental noise](https://arxiv.org/abs/gr-qc/0605002) · Null energy and its diagonal terms.
- [Fractional-delay FIR design](https://www.mathworks.com/help/dsp/ref/designfracdelayfir.html) · Windowed sinc interpolation background. Here we implement a normalized Blackman kernel directly.

- [Wen & Schutz, Coherent Network Detection of Gravitational Waves](https://arxiv.org/abs/gr-qc/0508042) · Three-site tensor null streams.
- [Wen, Data Analysis of Gravitational Waves Using A Network of Detectors](https://arxiv.org/abs/gr-qc/0702096) · Singular-value diagnostics.
- [Klimenko et al., Coherent method for detection of gravitational wave bursts](https://arxiv.org/abs/0802.3232) · Network methods. The browser exercise does not run coherent WaveBurst.
- [Abbott et al., A guide to LIGO–Virgo detector noise and extraction of transient gravitational-wave signals](https://arxiv.org/abs/1908.11170) · Whitening and interpretation.
- [GW170814 three-detector observation](https://arxiv.org/abs/1709.09660) · Published event analysis and comparison point.
