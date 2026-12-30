# 地面事件对比 / Ground-based event comparison

[实验页 / Open comparison](https://iphysresearch.github.io/gwlab/events/) · [数据来源与校验值 / Data and checksums](catalog.json) · [处理脚本 / Preprocessing](https://github.com/iphysresearch/gwlab/blob/main/tests/events3-build.py)

## 观测与处理

展示五场双黑洞事件的 13 条实测记录。选择两列的波源和台站，拖动曲线或滑块，在相同的目录相对时间对照两次观测。也可选择「同一事件双站」对照左列事件的 Hanford 和 Livingston 记录。

- **时钟**　目录时刻保留 0.1 秒。游标按最接近该时刻的原始采样点每次移动 1/4096 秒。两列实际偏移可能相差不到一个采样间隔，图下和 CSV 各自给出实际偏移。未按峰值平移，也未反相。
- **白化与噪声**　各站使用自己的 32 秒数据，中间 4 秒不参与噪声功率谱估计。白化图按事件外均方根归一化。带通应变保留约 35–350 Hz 的实测幅度和可见的仪器谱线。噪声谱游标可逐频对照 ASD，A / B 按 20 log₁₀(ASDₐ/ASDᵦ) 计。
- **时频图**　仅用白化样本，按每个频率对应的事件外平均功率换算分贝。图中峰值、游标处的局部均方根与目录网络信噪比分别表示不同的量。当前页面不拟合波形、不估计显著性或时差。
- **限制**　公开台站数据可用不代表该站单独检出。此处 32 秒短记录估算的功率谱与 GW150914 深度分析使用的长时间背景不同。目录内的啁啾质量采用源参考系，括号内为 90% 可信区间。

## Records and timing

GWLab processes calibrated interferometer strain from LIGO and Virgo, distributed by [GWOSC](https://gwosc.org/acknowledgement/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Event values and network SNR come from [GWTC-1](https://doi.org/10.7935/82H3-HH23) and its [catalog paper](https://arxiv.org/abs/1811.12907). Mass intervals are 90% source-frame chirp-mass intervals. The event name and catalog version refer to those summary statistics. The strain release is specified independently.

| Event | Data | Stations in this view |
|---|---|---|
| GW150914-v3 | [LOSC_4_V2](https://doi.org/10.7935/K5MW2F23) | H1 L1 |
| GW170104-v2 | [GWOSC_4KHZ_R1](https://gwosc.org/eventapi/html/GWTC-1-confident/GW170104/v2/) | H1 L1 |
| GW170809-v1 | [GWOSC_4KHZ_R1](https://gwosc.org/eventapi/html/GWTC-1-confident/GW170809/v1/) | H1 L1 V1 |
| GW170814-v3 | [GWOSC_4KHZ_R1](https://gwosc.org/eventapi/html/GWTC-1-confident/GW170814/v3/) | H1 L1 V1 |
| GW170818-v1 | [GWOSC_4KHZ_R1](https://gwosc.org/eventapi/html/GWTC-1-confident/GW170818/v1/) | H1 L1 V1 |

Strain files contain 32 seconds at 4096 Hz. All included seconds pass DATA, CBC_CAT1, CBC_CAT2 and NO_CBC_HW_INJ. Some intervals lack the NO_CW_HW_INJ flag. The comparison keeps narrow instrumental lines. Availability of a stream does not imply a detection by that detector.

Each cursor index is relative to the input sample nearest the catalog GPS epoch, rounded in the catalog to 0.1 s. Each trace uses its actual sample times. At a given index the two offsets can differ by a fraction of a sample. The CSV includes the original GPS time and actual offset in ms for both columns. Retain decimal GPS fields as strings for exact sample timestamps. No relative detector delay or sign correction has been applied.

## Reproducing the transforms

1. Estimate the one-sided Welch power spectral density using [0,14) and [18,32) seconds of each file. Average 26 periodograms from 2 s periodic Hann windows with 50% overlap and per-window constant detrending. The ASD is the square root of this spectrum on the native 0.5 Hz grid. The ratio in dB equals 20 log₁₀(ASDₐ/ASDᵦ).
2. Subtract the record mean, apply a Tukey window with α = 1/8, then Fourier transform the complete record. Apply a real nonnegative bandpass with a squared-sine rise at 35–45 Hz, a flat section to 335 Hz, and a squared-cosine fall to zero at 350 Hz. Invert to obtain the band-limited series. For whitening, divide the filtered Fourier coefficients by the square root of the interpolated PSD times 4096/2 before inversion. Linearly interpolate the PSD. Normalize by the resulting RMS on [2,13) and [19,30) seconds. Local RMS uses 205 samples centred on the cursor.
3. Preserve 5121 samples per stream at 7 significant digits. Bandpass values in the data files are in units of 10⁻²¹. The CSV exports dimensionless strain. The time-domain vertical limits are shared between columns.
4. The browser computes the complex DFT of a 256-sample periodic Hann window on the whitened data with an 8-sample hop, zero-padded to 512 points. Display 40–344 Hz every 8 Hz. Zero padding interpolates frequency bins. Reference power at each bin is the arithmetic mean of the corresponding squared magnitudes in the RMS reference intervals with a 128-sample hop. Color is 10 log₁₀ of the power ratio, visually limited to [−8, +16] dB.

The estimator is meant for comparing measured streams. Short noise estimates can fluctuate substantially. STFT tiles and local RMS do not measure detection significance. For a longer background estimate see the [GW150914 paired analysis](https://iphysresearch.github.io/gwlab/workspace.html#gw150914).

## Offline rebuild

See the input URLs in [catalog.json](catalog.json). Save the public catalog as GWTC-1-confident.json and the four 2017 event JSON records as GWTC-1-confident_GW170104_v2.json and analogous names in the same directory as the 2017 HDF5 files. Keep the original HDF5 filenames. The generator does not access the network. The initial build used Python 3.13.5, NumPy 2.3.2, SciPy 1.16.3 and h5py 3.14.0.

```sh
python3 tests/events3-build.py /path/to/gwtc1 /path/to/losc /tmp/gwlab-events --verify static/events
node tests/events3-model.cjs
```

## 多站时差实验 / Detector-lag experiment

[打开 GW170814 三站记录 / Open the GW170814 triplet](https://iphysresearch.github.io/gwlab/events/?view=timing&event=GW170814) · [事件外参考分布 / Off-source controls](timing-background.json) · [预处理代码 / Preprocessing](https://github.com/iphysresearch/gwlab/blob/main/tests/events32-build.py)

### 原始时间轴与相关扫描

GW150914、GW170104 各有两站记录。GW170809、GW170814、GW170818 各有三站记录。上图所有曲线沿用前述 4096 Hz、35–350 Hz 白化序列和噪声均方根尺度。共同横轴是各采样点相对目录 GPS 的时刻，波形 CSV 包含未试移、未反相的白化值。目录时间只保留 0.1 秒，零点与并合时刻可能不同。选择台站对 A/B 后，试移预览在横轴时刻 t 显示第二站 B(t+τ)，反相仅改变预览符号。

- 使用距目录时刻最近的采样点 k₀ 为中心，选 410、820、1228 点，实际时长为 100.098、200.195、299.805 ms。A 站取左闭右开区间 [k₀−N/2, k₀+N/2)，B 站整体偏移 j 个整数采样点。每个 j 的样本对数相同。两列各减去本窗均值，内积除以双方二范数之积，得到带符号 Pearson 系数 r(j)。
- 以 [LALSuite 7.26 的 LALDetectors.h](https://lscsoft.docs.ligo.org/lalsuite/7.26/lal/_l_a_l_detectors_8h_source.html) 所列台站顶点地心坐标算三维直线距离 d。只搜索 |j| ≤ floor(4096 d/c)，其中 c = 299792458 m/s。H1/L1、H1/V1、L1/V1 分别搜索 ±41、±111、±108 点。τ = j / 4096 秒，正号表示第二站较晚。只高亮最大 |r|，保留原符号。
- 每份 32 秒原始记录从文件起始后 2.25 至 12.75 秒以及 19.25 至 29.75 秒，每隔 0.5 秒提取一个中心点。对这 44 个事件外窗口使用同样的台站对、窗长、搜索范围和白化方法。图中阴影按每个时移的 r 分别计算 2.5% 与 97.5% 分位数。表中 P95 先取每窗最大的 |r| 再求第 95 百分位，分位数用线性插值。重复使用短记录和同一 PSD，不能用它估算误警率、探测显著性或到达时间可信区间。
- 三站闭合差为 τHL + τLV − τHV。若来自同一组三个到达时刻，差应为零。相关峰受天线朝向、偏振、噪声和窗口影响，独立寻峰不保证闭合。闭合也不足以确定天空位置。峰位跨度仅为三个窗长给出的最大与最小峰位之差，并非统计误差条。以 GW170809 的 H1/V1 为例，三个窗口给出 −5.859、−26.123 和 +18.311 ms，直观展示了噪声主导时的不稳定性。

### Interpretation and reproducibility

These are observed GWOSC records. The clock, whitening and RMS units are as specified above. The GPS field in GWTC-1 is rounded to 0.1 s. This zero point need not coincide with merger. Shifting or inverting detector B previews ±B(t+τ) against A(t). The exported time series retain the original whitened detector samples.

The first detector has a fixed window of 410, 820 or 1228 samples centered on the nearest catalog sample. At each integer lag j, the second window starts j samples later and has the same length. Subtract each window mean and compute the normalized inner product. Search only |j| ≤ floor(4096 d/c) using Earth-centered vertex distances from the linked LAL detector header. A positive τ = j / 4096 s corresponds to B arriving later. The highlighted peak maximizes the absolute value of signed Pearson r. The lag CSV flags the selected row with peak_abs_r equal to 1.

Repeat each scan at 44 off-source centers 0.5 s apart in [2.25, 12.75] and [19.25, 29.75] seconds from the start of the same 32 s record. The shaded band uses the 2.5th and 97.5th percentiles of r separately at each lag. P95 is the 95th percentile of the 44 per-window maxima of |r|. Quantiles use linear interpolation. These short controls share a PSD estimate. They do not establish a false-alarm rate, detection significance or timing confidence interval.

Closure is τHL + τLV − τHV. Three consistent arrival times give zero. Peaks picked independently can disagree, and agreement alone cannot localize the source. Lag spread is the range of the three peak positions over window lengths. Noise, polarization and antenna response affect all of these diagnostics. For GW170809 H1/V1 the peak moves from −5.859 to −26.123 to +18.311 ms. This dependence on analysis window illustrates why an isolated correlation peak needs care.

**参考资料 / References**　[GW170814 的三站观测 / Three-detector observation (2017)](https://arxiv.org/abs/1709.09660) · [LVC 噪声分析指南 / A guide to LIGO–Virgo detector noise (2020)](https://arxiv.org/abs/1908.11170) · [GWTC-1 目录 / Catalog](https://doi.org/10.7935/82H3-HH23) · [GWOSC 数据声明 / Data acknowledgement](https://gwosc.org/acknowledgement/)

Use the same inputs as the offline rebuild above. The control generator checks each raw file hash, data quality, injection flags and agreement with the displayed white series. The model test cross-checks browser arithmetic against the offline NumPy estimates.

```sh
python3 tests/events32-build.py /path/to/gwtc1 /path/to/losc /tmp/controls.json --verify static/events/timing-background.json
node tests/events32-model.cjs
node tests/events32.cjs http://127.0.0.1:8981/gwlab/ /tmp/timing-check
```
