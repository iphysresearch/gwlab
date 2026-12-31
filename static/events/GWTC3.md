# GWTC-3 事件图谱 / Event explorer

[交互页面 / Explore](https://iphysresearch.github.io/gwlab/events/gwtc3.html) · [版本与来源 / Pinned inputs](gwtc3.json) · [波形处理 / Signal conditioning](METHODS.md)

## 两个口径 / Two scopes

[GWTC-3](https://arxiv.org/abs/2111.03606) 累计样本有 90 个事件。GWOSC 中 [GWTC-3-confident](https://gwosc.org/eventapi/html/GWTC-3-confident/) 单独列出 O3b 的 35 个事件。页面以事件而非发布次数计数。合并 [GWTC-2.1](https://gwosc.org/GWTC-2.1/) 的 54 项（早期 10 项加 O3a 的 44 项）、[GWTC-1](https://gwosc.org/GWTC-1/) 的 GW170817 和 [GWTC-3](https://doi.org/10.7935/b024-1886) 的 35 项，避免早期事件重复。GW200105_162426 出现在参数估计发布中，未列入这份可信事件表。旧双列比较和多站时差页保留当时的 GWTC-1 版本，个别中心值可能与新目录不同。

The cumulative sample has 90 distinct events. The GWOSC GWTC-3-confident release alone covers 35 O3b events. We combine them with 54 GWTC-2.1 entries and GW170817 from GWTC-1. We exclude marginal and subthreshold candidates. The original comparison and time-lag pages retain their GWTC-1 catalog values. The explorer preserves the supplied common name, versioned event key, GPS, source-frame masses, effective spin, luminosity distance, network matched-filter SNR, redshift and available astrophysical probabilities. The catalog CSV stores central values and signed lower/upper offsets. Blanks denote missing values.

目录参数来自 GWOSC 各事件默认搜索和参数估计摘要，直接沿用原值及精度。详见 [Event Portal](https://gwosc.org/eventapi/)。左图对选中事件标出目录区间，误差线仅表示分别报告的上下界，超出绘图范围时截断。目录中有些概率或区间缺失。图中的选择效应尚未校正，不能据此推断内禀合并率。

Points and individual error bars show supplied estimates and bounds, clipped to the displayed axis ranges. They do not encode covariance. Selection effects limit population interpretation. No source rate is inferred.

## 真实后验 / Public posteriors

- [GWTC-2.1 PE v2](https://doi.org/10.5281/zenodo.6513631) 的 54 份和 [GWTC-3 PE v1](https://doi.org/10.5281/zenodo.5546663) 的 35 份公开 HDF5 文件均按 Zenodo 归档大小与校验和验证。表中另存原件 SHA-256。均使用宇宙学重加权版本 `*_mixed_cosmo.h5`，读取 `C01:Mixed/posterior_samples`。GW190425 没有此组，明确选用 `C01:IMRPhenomPv2_NRTidal:HighSpin`。GW170817 的 GWTC-1 质量样本采用探测器系，当前只列目录摘要，不插补后验。后续修订版与所选公开版本可能存在差异，尤其应检查去毛刺与参数估计设置。
- All 89 public files are pinned by version and checked against [Zenodo 6513631](https://zenodo.org/records/6513631) or [Zenodo 5546663](https://zenodo.org/records/5546663). Use each cosmologically reweighted sample table as released. The GW190425 high-spin group is explicit because no Mixed group is supplied. GW170817 is catalog-only. Pinned PE samples and the GWOSC default catalog summary can differ by prior, waveform and analysis version. The archives have subsequent revisions.
- 从全部 1,932,995 条样本分别计算三个线性二维直方图。每个事件取主星与次星源系质量、源系啁啾质量与有效自旋、光度距离与源系啁啾质量。边界覆盖样本全范围，每边分箱数取 `floor(sqrt(N/12))` 并限制在 6 至 38 之间。颜色按计数的 `log(1+n)` 映射。按计数降序累计至目标 50% 或 90%，边界上的等计数格全部计入，因此圈内比例可高于目标。小样本尤其敏感，GW200322_091133 仅 69 条。表格的 5%、50%、95% 分位数直接在一维样本上用线性插值计算。请勿将二维分箱边界解读为精确的连续等密度曲线。
- Each of 267 grids covers the full coordinate ranges. Cells have equal area on the plotted linear axes. Color encodes log count. The step plots sum the joint counts along the opposite axis. White outlines select cells in decreasing count order until the requested mass is reached, keeping all ties. Grid CSV includes cell edges, count, sample fraction and inclusion indicator. The reported enclosed mass is discrete and may overshoot. Binning and small sample sizes can substantially alter the outline. The 5th, 50th and 95th percentiles use unbinned samples with linear interpolation.

## 群体浏览 / Catalog populations

[双星群体](https://iphysresearch.github.io/gwlab/events/populations.html)对 90 个事件的目录中心值逐个等权计数。质量均为源系质量，有效自旋为沿轨道角动量方向的质量加权自旋投影，红移受假定的宇宙学模型影响。十字线表示各坐标轴的一维 90% 区间。横轴可选主星、次星或啁啾质量。纵轴在有效自旋与红移间切换，颜色表示另一个参数。

Each event contributes once. The selected mass is logarithmic, the effective spin and redshift are linear. The three histograms use 16 bins each, left inclusive and right exclusive except at the axis maximum. Clicking a bar selects its interval. A drag on the scatter plot updates both displayed ranges. Changing the mass variable clears the previous mass cut. Medians and quartiles use linear interpolation at rank (N − 1)p. No population-level likelihood, selection correction or propagation of individual uncertainties is applied. See [LVK, Population of merging compact binaries](https://arxiv.org/abs/2111.03634) for astrophysical population inference.

### 累积分布与应变筛选 / Cumulative distributions and strain filters

[交互对照](https://iphysresearch.github.io/gwlab/events/populations.html?split=loud&metric=z#comparison)先应用筛选，再按 O3a 与 O3b、O1/O2 与 O3、是否收录应变，或目录网络 SNR 是否达到 12 分组。12 是展示用切分点，不代表目录发现阈值。选择台站时，事件必须含有该台站的本地记录，允许同时含其他台站。H1、L1、V1 分别覆盖 27、31、16 个事件，其中 9 个事件同时有三站记录。数据可用不等于单站检出。

Use event-wise catalog point estimates. The O3a/O3b split excludes the 11 earlier events. The two other time or amplitude cuts compare O1/O2 to O3, or network SNR below 12 to at least 12. The latter is a demonstration cut. The archive split compares events without and with locally available strain. A site filter requires all listed streams and permits additional sites. An archived stream does not establish an independent detection at a given site.

在两组所有不重复阈值上分别计算右连续经验累积分布 `F(x) = n(X ≤ x) / N`，并列值同时计入。D 为两条曲线纵向间距的最大绝对值。若有一组为空，缺失的比例与 D 留空。导出的 CSV 标明 A、B 两组的总数、累计计数、比例和逐点间距。图中 A 对应选项左侧，B 对应右侧。

The CSV includes both denominators and cumulative counts at each distinct pooled threshold. A is the first group in the menu and B is the second. Our distance is the supremum of the absolute ECDF difference, with ties included simultaneously. An empty group has no ECDF and the distance is undefined. For example, the redshift split by SNR yields D = 0.435 across 90 events. This is descriptive. The [independent audit](../../tests/gwtc35-audit.py) compares 20 distances against the two-sided statistic from [SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ks_2samp.html). The application does not report a p-value or infer an intrinsic distribution.

[选择效应实验](https://iphysresearch.github.io/gwlab/events/selection.html)另用 LVK 注入记录进行带探测效率的前向预测。假设与复现方法见[说明](selection.md)。The separate [selection experiment](selection.md) uses LVK injections to predict detected mass counts. The catalog browser above keeps the original empirical distributions.

## 实测应变 / Detector strain

本页累计提供 40 个事件的 74 条台站时序，按 O1、O2、O3a、O3b 分别为 3、7、16、14 个事件。O3 的 30 个事件共 50 条时序。早期 5 个事件直接复用[双列对比](METHODS.md)原有的 13 条实测数据，避免重复打包。台站覆盖受数据可用性、去毛刺与质量筛选影响，不能作为无偏样本。每个台站的数据来源和输入摘要收录于[事件索引](gwtc3.json)。

The explorer links 40 events and 74 detector records. GWOSC accounts for 61 streams in 29 events, including 13 shared GWTC-1 streams and 11 GWpy extracts without quality metadata. The other 13 streams come from the LIGO glitch subtraction releases. The GWTC-1 source keys and GPS times are kept alongside the current catalog keys. Only the selected event loads its strain. The peak button jumps to the first sample maximizing absolute whitened strain in the displayed window. Its value is in off-event RMS units and does not measure detection significance.

### v3.6 新增实测数据 / Additional public strain

- [GW190421_213856](https://gwosc.org/eventapi/html/GWTC-2/GW190421_213856/v1/) 采用 GWTC-2 v1 的 32 秒 H1 原件和 GWTC-2.1 的目录值。L1 的部分秒未通过 CBC_CAT2，整段排除。The H1 file passed the complete 32 s check. The excluded L1 file and its quality masks are pinned in [the input manifest](../../tests/gwtc36-inputs.json). This conservative exclusion is about the entire analysis segment, not a claim of a glitch at merger.
- [O1](https://gwosc.org/archive/O1/) 的 GW151012、GW151226 与 [O2](https://gwosc.org/archive/O2/) 的 GW170608、GW170729、GW170823 采用 GWpy 取回的公开应变长片段，各有 H1 和 L1，GW170729 另有 V1。存档不含原始质量与硬件注入标志，页面逐条标注。没有用模拟应变补齐缺口。
- These 11 GWpy [open-data extracts](https://gwpy.readthedocs.io/en/stable/timeseries/remote-access/) have 1,032 s at 4,096 Hz. Their source archives did not retain quality or hardware-injection flags in the local extracts. They cannot pass the independent four-flag review applied to original detector HDF5 containers. No data quality claim is made for them.
- 对 GW151226 截取前 32 秒，取第 9 至 31 秒为噪声参考。其余四例截取最后 32 秒，取第 5 至 27 秒为参考。Welch 采用 2 秒 Hann 窗和 1 秒步长，参考段同时用于白化归一化和时频背景。32 秒数据两端各用 1 秒渐消。原始采样时钟保留，无人为移相。
- Select the first 32 seconds for GW151226, the last 32 for the other four. The 22 s off-event region is [9,31) seconds for GW151226 and [5,27) for the others, relative to the extracted window. Use a periodic 2 s Hann Welch estimate, a 1 s hop and the same reference region for RMS normalization and mean STFT power. A 1 s taper at each end leaves the displayed samples outside both tapers. The integer GPS origin and fractional start sample are stored as `start` and `phase`, with `zero` relative to the integer origin. No relative time or phase adjustment is applied.
- To reproduce, place the two GW190421 HDF5 files and the 11 GWpy files named in [the manifest](../../tests/gwtc36-inputs.json) in RAW36. For the latter use [TimeSeries.fetch_open_data](https://gwpy.readthedocs.io/en/stable/api/gwpy.timeseries.TimeSeries/) with the indicated detector, sample rate, exact sample origin `x0` and duration. If fetching whole seconds first, slice on the exact sample grid. Write HDF5 dataset `Strain` with attributes `x0` and `dx=1/4096`. Their SHA-256 covers the selected unconditioned 32 s as contiguous little-endian float64, independent of the container. For the two GW190421 files it covers the original HDF5 bytes. A changed data release must fail verification. The separate LVK BBH input in RAW36 is listed in [selection.md](selection.md).

### GWOSC HDF5

v3.5 新增 15 个 O3 事件、29 条通过全段质量检查的 GWOSC 时序。[GW190521](https://gwosc.org/eventapi/html/O3_Discovery_Papers/GW190521/v2/) 采用发现论文公开的 R2 应变，目录参数沿用 GWTC-2.1，请与同一天的另一个事件 [GW190521_074359](https://gwosc.org/eventapi/html/GWTC-2.1-confident/GW190521_074359/v2/) 区分。GW190413_052954 与 GW190413_134308 均采用各自发布的 GWOSC 应变。可通过[原件列表](../../tests/gwtc35-inputs.json)逐项核对链接与 SHA-256。

The 15 v3.5 O3 events contribute 29 GWOSC HDF5 streams. GW190521 uses the discovery release R2 for strain with GWTC-2.1 summary parameters. It is distinct from GW190521_074359. In the index, `files` lists validated streams. An entry in `unavailable` is a known release link absent from this archive, with no quality determination. An entry in `omitted` documents a failed quality check. These categories are separate.

[GW200311_115853](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200311_115853/v1/) 展示 H1、L1 和 V1。[GW200129_065458](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200129_065458/v1/) 展示 H1 与 V1。[GW200112_155838](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200112_155838/v1/) 展示 L1 和 V1。取 4,096 Hz、32 秒的 GWOSC 应变文件，要求每一秒均有 DATA、CBC_CAT1、CBC_CAT2 和 NO_CBC_HW_INJ 标志。GW200129 的 L1 文件未通过整段质量检查，在波形视图中排除。[数据质量讨论](https://arxiv.org/abs/2206.11932)。所选公开后验沿用原分析的台站及降噪处理，不能由本页截取的应变复算。

The original three O3b examples use public HDF5 files. We require every second of the full 32 s to pass all four flags above, including the off-event intervals used for whitening. The L1 record for GW200129 fails CBC_CAT2. This conservative display cut does not modify the set of instruments used by the original PE analysis. [GWOSC data release](https://gwosc.org/GWTC-3/).

### 经去毛刺的实测应变 / BayesWave-cleaned measurements

另 11 个事件采用 [O3a](https://zenodo.org/records/6477076) 及 [O3b](https://zenodo.org/records/5546680) 的公开 GWF 产品。只使用报告中列出且帧内包含目录时刻的 LIGO 台站。用校准原始通道减去毛刺模型，逐样本核对后才使用末尾为 T1700406_v4 的去毛刺实测通道。此类归档未附 GWOSC 质量位，页面单独标注。避免仅凭同帧时间匹配，把 GW190413_134308 误作去毛刺说明中的 GW190413_052954。GW200129 保留 GWOSC 质量筛选版本，未替换 L1。

Each public LIGO frame is checked against the size and MD5 in the corresponding Zenodo archive under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only named events with a matching frame epoch and a BayesWave channel are included. The data are **calibrated detector strain after glitch subtraction**. We verify all 557,056 samples per site against the calibrated channel minus the glitch model over a 34 s interval beginning at floor(GPS) − 17 s. The release has no GWOSC quality bit fields. We verify the epoch, sample rate, finite samples and the subtraction identity. We retain central 32 s starting at floor(GPS) − 16 s after compensated polyphase filtering with a Kaiser window (β = 8.6), decimating 16,384 Hz to 4,096 Hz. A station may be missing because the release contains only cleaned detectors.

### 时频处理 / Conditioning

处理同[双列对比](METHODS.md)，35–350 Hz 带通，事件外 Welch PSD 白化，显示相对于 0.1 秒精度的目录 GPS 的 −300 至 +150 ms。游标取最近采样，零点按最近原始样本绘图。时间标签保留与目录 GPS 的实际偏差。STFT 窗长 62.5 ms，频率间隔 8 Hz，像素间隔不等于独立频率分辨率。

The [comparison pipeline](METHODS.md) supplies a zero-phase 35–350 Hz bandpass, an off-event Welch PSD and the whitened STFT. Sample times use the original integer HDF5 epoch and an integer sample number. Catalog GPS has only 0.1 s precision. A displayed offset from zero cannot establish a propagation delay. STFT power in dB is normalized to the off-event mean at each frequency. A 256-sample Hann window at 4,096 Hz is zero-padded to 512 samples.

## 复算 / Rebuild

原件均为公开数据，页面只含派生直方图及截取的信号。GWLab 根据 [GWOSC](https://gwosc.org/)、LIGO Scientific Collaboration、Virgo Collaboration 和 KAGRA Collaboration 的公开数据整理，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[输入表](gwtc3.json) 保存用于定位原件的链接、文件名与哈希。每次选取事件才加载相应的派生记录。无需通过浏览器上传或在线请求原始 HDF5。

Download each catalog URL from the input table into RAW as GWTC-1-confident.json, GWTC-2.1-confident.json and GWTC-3-confident.json. Save https://zenodo.org/api/records/6513631 and https://zenodo.org/api/records/5546663 as 6513631.json and 5546663.json in RAW. Place each listed PE file in PE21 or PE3 according to its release. For the original three O3b GWOSC time-series events save the event JSON under its versioned key plus .json in RAW. Download all eight listed GWOSC 4 kHz HDF5 files there with their original filenames. For the 13 LIGO frame files, save the Zenodo API records 6477076 and 5546680 as ID.json in RAW, or the record pages as ID.html. Place the listed GWF files under FRAMES21 and FRAMES3 respectively. The frame reader requires the LALSuite Python bindings. The public GWOSC index can change. Check source digests before comparing output. The original PE products stay outside the published site.

Build the original GWTC-1 data as in [METHODS.md](METHODS.md), with its own catalog and the LOSC V2 files. For v3.5 save each file listed under `files` in [the manifest](../../tests/gwtc35-inputs.json) to RAW with its original name. The builder checks input SHA-256 and metadata before conditioning. To reproduce the published bytes the original catalog, PE and BayesWave builders used NumPy 2.3.2 and SciPy 1.16.3. The v3.5 additions used NumPy 1.26.4, SciPy 1.13.1 and h5py 3.14.0. Other numerical libraries can produce small rounding differences. Run the audit on the published static files beside these scripts.

```sh
python3 tests/events3-build.py GWTC1 LOSC OUTPUT --verify static/events
python3 tests/gwtc33-build.py RAW PE21 PE3 OUTPUT --strain GW200311_115853 GW200129_065458 GW200112_155838
python3 tests/gwtc34-build.py RAW FRAMES21 FRAMES3 OUTPUT
python3 tests/gwtc35-build.py RAW OUTPUT
python3 tests/gwtc36-build.py RAW36 OUTPUT
python3 tests/selection36-build.py RAW36 RAW OUTPUT
python3 tests/gwtc35-audit.py RAW
python3 tests/gwtc36-audit.py RAW36
node tests/selection36-model.cjs
BROWSER=chromium node tests/selection36.cjs http://127.0.0.1:8000/
node tests/populations34-model.cjs
node tests/gwtc33-model.cjs
BROWSER=chromium node tests/populations34.cjs http://127.0.0.1:8000/
BROWSER=firefox node tests/populations34.cjs http://127.0.0.1:8000/
BROWSER=webkit node tests/populations34.cjs http://127.0.0.1:8000/
GWLAB_ALL_STRAINS=1 BROWSER=chromium node tests/gwtc33.cjs http://127.0.0.1:8000/
GWLAB_ALL_STRAINS=1 BROWSER=firefox node tests/gwtc33.cjs http://127.0.0.1:8000/
GWLAB_ALL_STRAINS=1 BROWSER=webkit node tests/gwtc33.cjs http://127.0.0.1:8000/
```
