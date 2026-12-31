# 多站联合观测 / Detector network

[打开 GW170814 / Open GW170814](https://iphysresearch.github.io/gwlab/events/stations40.html?event=GW170814) · [同一事件的时延与背景 / Pairwise background](https://iphysresearch.github.io/gwlab/events/?view=timing&event=GW170814) · [目录与记录来源 / Catalog and record provenance](https://github.com/iphysresearch/gwlab/blob/v4.0/static/events/GWTC3.md)

## 怎样比较三站？ / Comparing three stations

先看各台站在各自原始采样时刻的白化波形。选择「全部归零」作为对照，再选择「最优试探」和「时移」。点选地图、互相关曲线或台站对，观察各站间时差如何联动。「残差」展示各站移除同一种拟合形状后留下的部分。更改时间窗和窗口中心会重新搜索所有可行时延。

Start with the whitened streams at their original sample times. Compare **All zero** against **Best trial**, then switch to **Aligned**. Click the map, the correlation plot or a detector pair to test another set of delays. **Residual** shows what remains after subtracting a shared fitted shape. Changing the analysis window or its center runs a new search.

以 GW170814 的 820 点默认窗口为例，独立取每对台站的绝对相关峰，与一组满足平面波到时几何的共同试探，通常会得到不同的结果。

| 第二站减第一站 / Second minus first | 独立峰值 / Independent peak | 网络最优试探 / Best network trial |
| --- | ---: | ---: |
| H1 → L1 | −8.057 ms | −8.057 ms |
| H1 → V1 | +6.348 ms | +6.104 ms |
| L1 → V1 | +13.672 ms | +14.160 ms |

独立峰值的闭合差为 −3 个采样点，即 −0.732 ms。共同试探搜索了 13,869 组可行整数时延，得分 0.334，拟合后残差功率占输入的 44.4%。这些数值依赖窗口、白化与拟合方法。它们不能替代[原始三站观测论文](https://arxiv.org/abs/1709.09660)的到时和天区分析。

For the default 820-sample GW170814 window, independently selected peaks have a closure error of −3 samples, or −0.732 ms. Searching 13,869 physically attainable integer delay pairs gives a shape score of 0.334 and a residual power fraction of 44.4%. These are window-dependent waveform diagnostics. The [three-detector observation paper](https://arxiv.org/abs/1709.09660) gives the physical event analysis.

## 实测数据与时间轴 / Measured data and clocks

- 从 [GWLab 目录](https://iphysresearch.github.io/gwlab/events/gwtc3.json) 中已有的 40 个实测事件中选取全部有两站及以上可用记录的事件。共 25 个事件、59 条记录，其中 9 个三站、16 个双站。双站组合包含 H1/L1 十个、H1/V1 四个、L1/V1 两个。只有单站记录的 15 个事件可在[事件图谱](https://iphysresearch.github.io/gwlab/events/gwtc3.html)查看。未用模拟数据填补缺失台站。
- The analysis includes every local event with two or more measured streams. Nine triples and sixteen pairs supply 59 records across 25 events. The GWOSC products and catalog selection are documented in [GWTC3.md](https://github.com/iphysresearch/gwlab/blob/v4.0/static/events/GWTC3.md). A station having public data does not imply an independent detection.
- 五个 GWpy 公开摘录事件缺少原始数据质量与硬件注入标志。GW191109_010717 和 GW191219_163120 采用 [O3b 的 BayesWave 去毛刺产品](https://doi.org/10.5281/zenodo.5546680)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 归属原作者，去毛刺归档未附 GWOSC 质量位。GW200129_065458 的 L1 未通过质量筛选，保留 H1 与 V1。
- Five GWpy event extracts lack archived quality and injection flags. The two named O3b events use the linked glitch-subtraction release without GWOSC flags. GW200129_065458 omits L1 after quality checks. The per-station links identify the relevant products. See [GWOSC data acknowledgments](https://gwosc.org/acknowledgement/).
- 实测应变已经过 35–350 Hz 零相位带通。白化采用事件外 Welch 功率谱，再按事件外均方根归一。页面沿用原归档中的 GPS 秒与整数采样号，采样率为 4,096 Hz。目录时刻仅保留到 0.1 s。中心滑块的数值相对最邻近采样点，波形横轴和 CSV 保留真实采样时刻相对目录时刻的偏移。
- The packaged strain is zero-phase bandpassed at 35–350 Hz. Whitened data use an off-event Welch PSD and off-event RMS normalization. See [conditioning details](https://github.com/iphysresearch/gwlab/blob/v4.0/static/events/METHODS.md) and the [detector noise guide](https://arxiv.org/abs/1908.11170). The center control moves by whole samples around the nearest catalog sample. Axes and CSV timestamps retain its fractional offset. Nominal windows of 100, 200 and 300 ms use 410, 820 and 1,228 samples. Positive delay means the second station receives the wave later.

## 到达几何 / Arrival geometry

以 [LALSuite 7.26 台站顶点坐标](https://lscsoft.docs.ligo.org/lalsuite/7.26/lal/_l_a_l_detectors_8h_source.html) 为准。$\hat n$ 是地心指向波源的单位矢量，传播方向为 $-\hat n$。$A$ 为第一个可用参考站，$c=299\,792\,458$ m/s。用采样点表示相对到时，

$$
j_i = F_s(t_i-t_A) = \frac{F_s}{c}(\mathbf r_A-\mathbf r_i)\cdot\hat n,
\qquad j_A=0.
$$

The rows of $B$ are $F_s(\mathbf r_A-\mathbf r_i)/c$ for non-reference sites. We enumerate integer vectors $j$ for which the minimum-norm solution satisfies $\|B^+j\|\le1$. Two sites constrain a ring. For three noncollinear sites, the two unit vectors found by adding a component normal to the baseline plane reflect into each other. On its boundary they coincide. Timing is discretized in steps of 0.24414 ms. There is no sub-sample interpolation.

以非参考站的基线向量组成矩阵 $B$。只有最小范数解满足 $\|B^+j\|\le1$ 的整数时延才可由某个平面波来向产生。双站给出方向环，三站通常给出互为镜像的两个解。白色标记给出与所选整数时延严格相符的解。拖动站对时延时，在保持该差值的条件下，选取最靠近当前网络时延的可行解。若距离相同，优先较高得分。

The map is an equirectangular projection of Earth-fixed source directions. Longitude increases eastward. Detector markers show their geocentric directions at the origin of the same frame. Each of 256 × 128 display cells uses the nearest feasible delay vector in reference-delay coordinates. The color scale spans zero to the best score for this event and window. Area and color carry no posterior probability. No right ascension conversion, antenna pattern or cosmological model enters the display.

地图展示地固系波源来向，横轴东经为正。彩色圆点是台站顶点的地心方向。每个像素采用最接近预测时延的几何可行格点。色阶上限是当前事件、当前窗口的最优得分，不能用亮度作跨事件比较。图中既未应用天线方向图，也没有计算天区概率或赤经。

## 互相关和共同残差 / Correlations and shared residuals

对单对扫描，固定第一站窗口，逐点移动第二站窗口。每个时延重新去均值并计算 Pearson $r$，在两站直线光行时间范围内选取最大 $|r|$ 并保留符号。闭合差取独立峰值 $\tau_{HL}+\tau_{LV}-\tau_{HV}$。共同试探的任意两站均使用 $j_b-j_a$，闭合差依定义为零。非参考站之间的相关系数使用两个都已移动的窗口，可能与单对扫描的同一时延读数不同。

Each separate pair scan fixes its first window and shifts its second by integer samples within the light-travel bound. The signed Pearson coefficient is recomputed at every lag. Independent absolute peaks need not satisfy closure. A shared network trial uses shifted windows for both non-reference sites. Its third correlation can therefore differ from the independently scanned value at the same lag.

设网络有 $D$ 站、窗口内 $N$ 点。各站白化序列按试探时延移动后，减去窗内均值并除以该窗口的均方根，作为矩阵 $Z$ 的行。令 $v$ 为最大特征值对应的单位特征向量，

$$
C=ZZ^\mathsf T/N,\qquad
S=\frac{\lambda_{\max}(C)-1}{D-1},\qquad
E=Z-v(v^\mathsf T Z),
$$

$$
\frac{\|E\|_F^2}{\|Z\|_F^2}=1-\frac{\lambda_{\max}(C)}{D}.
$$

The network maximizes $S$ over all admissible delays. The fitted waveform is the first principal component with signed station gains. With two sites $S=|r|$. The power fraction uses centered, unit-RMS whitened traces in the fitting window. It is a different normalization from the unshifted plot. Even unrelated noise has a leading component, and searching many delays increases the maximum. Polarization, detector response and noise spectra can change the shape at each station. This rank-one approximation provides no calibrated coherent statistic, significance estimate or null stream.

共同拟合允许各站的增益为正或负。双站时 $S=|r|$。残差功率按窗内标准化后的输入计算。无关噪声也有第一主成分，扫描时延还会抬高最大得分。偏振、响应和噪声谱的差异都会影响形状。残差中仍可保留真实引力波信号。

## 导出与复核 / Export and checks

波形 CSV 含各站未时移的无量纲应变、白化值、试探时延、移动后的 GPS、标准化波形、拟合与残差。时延 CSV 逐一列出每个站对的扫描值、独立峰和网络试探。未时移应变图上的单位是 $10^{-21}$，CSV 已恢复无量纲应变。请以十进制字符串读取 GPS 时间，避免大数舍入。

The trace CSV includes original band-limited strain, whitened data, shifted GPS times, standardized samples, fitted component and residual per site. The lag CSV records each scan and flags its independent peak and network trial. Keep GPS fields as decimal strings. An independent NumPy implementation used a pseudoinverse, symmetric eigensolver and singular-value decomposition on the same packaged samples. The best integer delays agree in all 75 event/window combinations. Maximum absolute discrepancies are below $1.2\times10^{-15}$ for the score and $6.4\times10^{-16}$ for the residual fraction. This cross-check covers browser calculations after conditioning.

独立 NumPy 复算采用伪逆、对称特征值求解和奇异值分解，覆盖 25 个事件的 3 种窗口。全部 75 组最优整数时延一致。该复核从已归档的预处理波形开始，不检验上游标定与噪声模型。
