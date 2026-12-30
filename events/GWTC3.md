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

## O3b 实测 / O3b strain

[GW200311_115853](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200311_115853/v1/) 展示 H1、L1 和 V1。[GW200129_065458](https://gwosc.org/eventapi/html/GWTC-3-confident/GW200129_065458/v1/) 展示 H1 与 V1。取 4,096 Hz、32 秒的 GWOSC 应变文件，要求每一秒均有 DATA、CBC_CAT1、CBC_CAT2 和 NO_CBC_HW_INJ 标志。GW200129 的 L1 文件未通过整段质量检查，在波形视图中排除。[数据质量讨论](https://arxiv.org/abs/2206.11932)。所选公开后验沿用原分析的台站及降噪处理，不能由本页截取的应变复算。

The two O3b examples use public HDF5 files. We require every second of the full 32 s to pass all four flags above, including the off-event intervals used for whitening. The L1 record for GW200129 fails CBC_CAT2. This conservative display cut does not modify the set of instruments used by the original PE analysis. [GWOSC data release](https://gwosc.org/GWTC-3/).

处理同[双列对比](METHODS.md)，35–350 Hz 带通，事件外 Welch PSD 白化，显示相对于 0.1 秒精度的目录 GPS 的 −300 至 +150 ms。游标取最近采样，零点按最近原始样本绘图。时间标签保留与目录 GPS 的实际偏差。STFT 窗长 62.5 ms，频率间隔 8 Hz，像素间隔不等于独立频率分辨率。

The [comparison pipeline](METHODS.md) supplies a zero-phase 35–350 Hz bandpass, an off-event Welch PSD and the whitened STFT. Sample times use the original integer HDF5 epoch and an integer sample number. Catalog GPS has only 0.1 s precision. A displayed offset from zero cannot establish a propagation delay. STFT power in dB is normalized to the off-event mean at each frequency. A 256-sample Hann window at 4,096 Hz is zero-padded to 512 samples.

## 复算 / Rebuild

原件均为公开数据，页面只含派生直方图及截取的信号。GWLab 根据 [GWOSC](https://gwosc.org/)、LIGO Scientific Collaboration、Virgo Collaboration 和 KAGRA Collaboration 的公开数据整理，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[输入表](gwtc3.json) 保存用于定位原件的链接、文件名与哈希。每次选取事件才加载相应的派生记录。无需通过浏览器上传或在线请求原始 HDF5。

Download each catalog URL from the input table into RAW as GWTC-1-confident.json, GWTC-2.1-confident.json and GWTC-3-confident.json. Save https://zenodo.org/api/records/6513631 and https://zenodo.org/api/records/5546663 as 6513631.json and 5546663.json in RAW. Place each listed PE file in PE21 or PE3 according to its release. For the two time-series events save the event JSON under its versioned key plus .json in RAW. Download the six listed GWOSC 4 kHz HDF5 files there with their original filenames. The public GWOSC index can change. Check source digests before comparing output. The original PE products stay outside the published site.

```sh
python3 tests/gwtc33-build.py RAW PE21 PE3 OUTPUT --strain GW200311_115853 GW200129_065458
node tests/gwtc33-model.cjs
BROWSER=chromium node tests/gwtc33.cjs http://127.0.0.1:8000/
BROWSER=firefox node tests/gwtc33.cjs http://127.0.0.1:8000/
```
