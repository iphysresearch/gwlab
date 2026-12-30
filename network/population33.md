# 银河系双白矮星源族 / Galactic double white dwarfs

[实验 / Experiment](https://iphysresearch.github.io/gwlab/network/galaxy.html) · [数据 / Data](population33.mjs) · [协方差 / Covariance](COVARIANCE33.md) · [噪声 / Noise](NOISE.md)

1,718 个可选波源包括 13 个有电磁观测约束的双白矮星和 1,705 个来自类银河系模拟的候选源。另从 793,798 个较弱的模拟源求出前景的角功率模板。图中可选的源没有参与这个前景求和。

The catalog contains 13 electromagnetically constrained binaries and 1,705 candidates in a simulated Milky Way analogue. Another 793,798 simulated binaries supply the angular power template. Selecting a catalog object does not add it to the unresolved sum. Neither sample is a complete Galactic census.

## 电磁观测约束 / Electromagnetic constraints

- [Kupfer et al. 2024, ApJ 963, 100](https://doi.org/10.3847/1538-4357/ad2068), [表 1](https://arxiv.org/pdf/2302.12719v3#page=5) 与 [表 2](https://arxiv.org/pdf/2302.12719v3#page=8)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)（[许可记录 / license record](https://wrap.warwick.ac.uk/id/eprint/183799/)）。保留具有质量、轨道倾角与距离点估计的部分分离双白矮星，排除表中仅有倾角假设或质量下限的条目。筛选和转换后的数据随署名再发布。
- We selected detached double white dwarf candidates with central estimates for both component masses, orbital inclination and distance. The source paper combines electromagnetic constraints and Gaia DR3 distance inference. The six “verification” and seven “detectable” labels refer to that study’s 3- and 48-month LISA forecasts. These are predictions. The classifier is independent of the instrument settings used for the current simulation.
- 距离及原文所列误差以 kpc 记录。振幅按表列质量和距离中心值推算。此处忽略参数不确定度、质量与倾角相关性、倾角镜像以及随时间的轨道衰减。偏振角和初相位在记录中为 `null`，作为模拟输入时设为 0°。不应据此预测特定日期的绝对相位。
- Distances and the reported distance errors are in kpc. The amplitude uses central values. The experiment ignores uncertainties, mass–inclination correlations, the inclination mirror ambiguity and secular orbital decay. The EM rows retain missing polarization and initial phase as `null`. The simulation substitutes 0° for each, so an absolute phase at a specified epoch cannot be inferred.
- 坐标修正 / Coordinate correction — 表 1 的 SDSS J0106 银道坐标 (191.9169°, 31.9952°) 反算指向约 08h22m、+30°49′，与编号不符。仅该对象的位置按 [Kilic et al. 2011](https://arxiv.org/abs/1103.2354) 的 SDSS J010657.39−100003.3 重新计算，银道坐标约为 (135.72425°, −72.48612°)。其余参数沿用 Kupfer 等人的表。The published Galactic position for SDSS J0106 maps to an unrelated right ascension. Its position alone is recomputed from the discovery designation, giving ecliptic longitude 11.458° and latitude −15.793°.

## 合成星系与选择效应 / Synthetic galaxy and selection effects

[Delfavero, Breivik, Thiele, O’Shaughnessy & Baker, Galactic Populations of LISA DWD Binaries, v1.0](https://doi.org/10.5281/zenodo.13872540) · [论文 / Paper](https://doi.org/10.3847/1538-4357/ada9e2) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

使用 COSMIC 模型 CEb60、星系 m12i 的一次实现。取 [HDF5](https://zenodo.org/records/13872540/files/CEb60_m12i-000_LISA.hdf5) 的 `CEb60-m12i/lisa_band` 组，保留太阳距离在 30 kpc 内的系统。以全天、取向平均的单频近似进行一次**固定的参考筛选**。参考条件为 LISA 连续工作四年、设计噪声及四年残余前景。

This is one CEb60 realization of the m12i galaxy. The 30 kpc heliocentric cut suppresses distant companions and halo material, also excluding any genuine distant members. We use a fixed sky- and orientation-averaged monochromatic proxy with four years of continuous LISA operation, design noise and the four-year [Robson et al. residual fit](https://doi.org/10.1088/1361-6382/ab1101).

$$
\mathcal M=(m_1m_2)^{3/5}(m_1+m_2)^{-1/5},\quad f=2/P,\quad
h_0=\frac{4(G\mathcal M)^{5/3}(\pi f)^{2/3}}{c^4 D},\quad
\bar\rho^2=\frac{(4/5) h_0^2 T}{S_{\mathrm{inst,LISA}}(f)+S_{\mathrm{conf},4\,\mathrm{yr}}(f)}.
$$

这里的 $h_0$ 是圆双星沿轨道角动量方向的应变振幅。两个偏振功率求和并对均匀的 $\cos\iota$ 取平均，得到 $4/5$。原始 HDF5 的 `h0` 等于此处振幅的 $\sqrt{4/5}$ 倍，已逐行核对。使用 A、E 通道合并的[等效应变谱](NOISE.md)，不再乘额外的通道数。改变前景、观测计划或星座组合只改变当前预测，目录本身固定。

Here $h_0$ denotes face-on strain. Averaging the sum of both polarization powers over uniform $\cos\iota$ gives $4/5$. The original HDF5 field `h0` equals $\sqrt{4/5}$ times our amplitude, verified for all rows. The A/E strain noise already combines two channels. The selection omits direction, inclination, time gates, parameter fitting, chirps, source crowding and iterative subtraction. The proxy threshold is a catalog convention. Changing observatories, dates or the foreground fit alters the current forecast without reselecting the catalog.

| 阶段 / Stage | 条数 / Count |
|---|---:|
| CEb60 input | 1,030,152 |
| $D\le 30$ kpc | 795,503 |
| $\bar\rho\ge 7$ selectable candidates | 1,705 |
| $\bar\rho<7$ foreground template | 793,798 |

`CEb60 · N` 的 N 是文件中的零起始行号。HeHe、COHe、COCO、ONeX 由两颗星的 COSMIC 类型 10、11、12 分类，ONeX 表示至少一颗氧氖白矮星。数据经过筛选、角度和振幅转换、舍入与排序，沿用 CC BY 4.0。

The suffix N in `CEb60 · N` is the zero-based HDF5 row index. The four composition labels group the two COSMIC types 10 (He), 11 (CO) and 12 (ONe). ONeX indicates at least one ONe white dwarf. We convert `longitude` and `colatitude` from radians to ecliptic longitude and latitude, and use `inc`, `pol` and `ref` as the simulation inclination, polarization and reference phase in degrees after conversion. The simulated orbital period is recovered from `f_gw`. The filtered, reoriented, rounded and sorted numeric data retain the CC BY 4.0 license.

## 角功率模板 / Angular power template

沿用[公共黄道坐标](globe32.mjs)。电磁样本以 [Gaia 坐标旋转](https://gea.esac.esa.int/archive/documentation/GEDR3/Data_processing/chap_cu3ast/sec_cu3ast_intro/ssec_cu3ast_intro_tansforms.html)由银道系转到 ICRS，再按 J2000 平黄赤交角 84381.448″ 转至黄道系。合成星系直接采用文件的模拟观测者方向，其星系中心为 (266.836°, −5.536°)，距观测者约 8.122 kpc。恒星间距尺度下忽略日心与太阳系质心位置差。

For the EM sample we rotate Galactic unit vectors to ICRS, then to the mean J2000 ecliptic. The simulated galaxy preserves its own observer directions, with the center at (266.836°, −5.536°), 8.122 kpc from the observer. Heliocentric and barycentric directions are treated as coincident at stellar distances.

$$
w_j=h_{0,j}^2 \big/ \sum_{k\in\mathrm{weak}}h_{0,k}^2,\qquad
\sum_{p=1}^{225} W_p Y_{\ell m}(\hat s_p)\simeq
\sum_{j\in\mathrm{weak}}w_j Y_{\ell m}(\hat s_j),\qquad 0\le\ell\le14.
$$

仅从 793,798 个参考弱源计算角分布。每个源按应变平方赋权，距离衰减已包含在 $h_0$ 中。用固定种子加权抽取 8,000 个候选方向，通过非负最小二乘匹配至 14 阶的全部实球谐矩，得到 225 个正权求积节点。它们是积分点，不表示最亮的 225 颗星。前景各向异性来自固定方向模板与运动星座的响应卷积。总频谱另用 LISA 拟合，近似忽略角分布随频率和去源深度的变化。

The strain-squared weighting already includes inverse-square distance. From 8,000 directions sampled without replacement with seed 3301539, nonnegative least squares yields 225 positive quadrature weights matching all real spherical harmonic moments through degree 14. The nodes are integration points. Structure on smaller angular scales can be lost. Orbital motion modulates the response to this fixed prior. The total spectrum is imposed separately, so the template does not evolve with frequency or subtraction depth. See [channel covariance and angular tests](COVARIANCE33.md).

## 复算 / Reproduction

[离线核验 / Offline tests](https://github.com/iphysresearch/gwlab/blob/v3.3/tests/population33-model.cjs) · [HDF5 提取 / Extraction](https://github.com/iphysresearch/gwlab/blob/v3.3/tests/population33-build.py)

```sh
node tests/population33-model.cjs
python3 tests/population33-build.py CEb60_m12i-000_LISA.hdf5
```

第二步可选，使用 Python 3、NumPy、SciPy、h5py 与 Node。默认核对抽取数据和压缩后球谐矩。只在重新生成表时传入 `--write`。不同线性代数库可能给出等效的不同节点。The optional extraction verifies the published rows and moments. Only use `--write` to regenerate them. Different linear algebra libraries can yield equivalent quadrature rules.

HDF5 SHA-256 `20fbd16742cca34b1b5cffd403e10a5f7ba2621b4ad35c3629e496becf9f8a62`
