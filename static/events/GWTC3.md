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

## O3 实测 / O3 strain

共 14 个 O3 事件，覆盖 6 个 O3a 和 8 个 O3b 事件，含 20 条台站时序。具有应变记录的事件按可用文件、去毛刺和质量条件选取，不能作为无偏样本使用。每个台站的下载地址和输入摘要收录于[事件索引](gwtc3.json)。

The 20 series cover 14 events. Seven series come from GWOSC and 13 from the LIGO glitch subtraction releases. The selection is illustrative and biased by data availability and cleaning.

### GWOSC HDF5

[GW200311_115853](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200311_115853/v1/) 展示 H1、L1 和 V1。[GW200129_065458](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200129_065458/v1/) 展示 H1 与 V1。[GW200112_155838](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200112_155838/v1/) 展示 L1 和 V1。取 4,096 Hz、32 秒的 GWOSC 应变文件，要求每一秒均有 DATA、CBC_CAT1、CBC_CAT2 和 NO_CBC_HW_INJ 标志。GW200129 的 L1 文件未通过整段质量检查，在波形视图中排除。[数据质量讨论](https://arxiv.org/abs/2206.11932)。所选公开后验沿用原分析的台站及降噪处理，不能由本页截取的应变复算。

These three O3b examples use public HDF5 files. We require every second of the full 32 s to pass all four flags above, including the off-event intervals used for whitening. The L1 record for GW200129 fails CBC_CAT2. This conservative display cut does not modify the set of instruments used by the original PE analysis. [GWOSC data release](https://gwosc.org/GWTC-3/).

### 经去毛刺的实测应变 / BayesWave-cleaned measurements

另 11 个事件采用 [O3a](https://zenodo.org/records/6477076) 及 [O3b](https://zenodo.org/records/5546680) 的公开 GWF 产品。只使用报告中列出且帧内包含目录时刻的 LIGO 台站。用校准原始通道减去毛刺模型，逐样本核对后才使用末尾为 T1700406_v4 的去毛刺实测通道。此类归档未附 GWOSC 质量位，页面单独标注。避免仅凭同帧时间匹配，把 GW190413_134308 误作去毛刺说明中的 GW190413_052954。GW200129 保留 GWOSC 质量筛选版本，未替换 L1。

Each public LIGO frame is checked against the size and MD5 in the corresponding Zenodo archive under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only named events with a matching frame epoch and a BayesWave channel are included. The data are **calibrated detector strain after glitch subtraction**. We verify all 557,056 samples per site against the calibrated channel minus the glitch model over a 34 s interval beginning at floor(GPS) − 17 s. The release has no GWOSC quality bit fields. We verify the epoch, sample rate, finite samples and the subtraction identity. We retain central 32 s starting at floor(GPS) − 16 s after compensated polyphase filtering with a Kaiser window (β = 8.6), decimating 16,384 Hz to 4,096 Hz. A station may be missing because the release contains only cleaned detectors.

### 时频处理 / Conditioning

处理同[双列对比](METHODS.md)，35–350 Hz 带通，事件外 Welch PSD 白化，显示相对于 0.1 秒精度的目录 GPS 的 −300 至 +150 ms。游标取最近采样，零点按最近原始样本绘图。时间标签保留与目录 GPS 的实际偏差。STFT 窗长 62.5 ms，频率间隔 8 Hz，像素间隔不等于独立频率分辨率。

The [comparison pipeline](METHODS.md) supplies a zero-phase 35–350 Hz bandpass, an off-event Welch PSD and the whitened STFT. Sample times use the original integer HDF5 epoch and an integer sample number. Catalog GPS has only 0.1 s precision. A displayed offset from zero cannot establish a propagation delay. STFT power in dB is normalized to the off-event mean at each frequency. A 256-sample Hann window at 4,096 Hz is zero-padded to 512 samples.

## 复算 / Rebuild

原件均为公开数据，页面只含派生直方图及截取的信号。GWLab 根据 [GWOSC](https://gwosc.org/)、LIGO Scientific Collaboration、Virgo Collaboration 和 KAGRA Collaboration 的公开数据整理，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[输入表](gwtc3.json) 保存用于定位原件的链接、文件名与哈希。每次选取事件才加载相应的派生记录。无需通过浏览器上传或在线请求原始 HDF5。

Download each catalog URL from the input table into RAW as GWTC-1-confident.json, GWTC-2.1-confident.json and GWTC-3-confident.json. Save https://zenodo.org/api/records/6513631 and https://zenodo.org/api/records/5546663 as 6513631.json and 5546663.json in RAW. Place each listed PE file in PE21 or PE3 according to its release. For the three GWOSC time-series events save the event JSON under its versioned key plus .json in RAW. Download all eight listed GWOSC 4 kHz HDF5 files there with their original filenames. For the 13 LIGO frame files, save the Zenodo API records 6477076 and 5546680 as ID.json in RAW, or the record pages as ID.html. Place the listed GWF files under FRAMES21 and FRAMES3 respectively. The frame reader requires the LALSuite Python bindings. The public GWOSC index can change. Check source digests before comparing output. The original PE products stay outside the published site.

```sh
python3 tests/gwtc33-build.py RAW PE21 PE3 OUTPUT --strain GW200311_115853 GW200129_065458 GW200112_155838
python3 tests/gwtc34-build.py RAW FRAMES21 FRAMES3 OUTPUT
node tests/populations34-model.cjs
node tests/gwtc33-model.cjs
BROWSER=chromium node tests/gwtc33.cjs http://127.0.0.1:8000/
BROWSER=firefox node tests/gwtc33.cjs http://127.0.0.1:8000/
```
