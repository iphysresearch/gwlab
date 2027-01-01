# 网络相干显著性 / Network coherence ranks

[比较三个实测事件 / Compare three events](https://iphysresearch.github.io/gwlab/events/compare47.html) · [台站投影与噪声谱 / Network projection and whitening](coherent41.md) · [GWTC 数据来源 / Data provenance](GWTC3.md)

在 GW150914 与 GW170814 的例子中，相干分数相差近一倍，为什么排名相同？留出背景只有 28 个窗，两例都超过了所有背景窗。切换至 GW170809，再分别查看前后半段，就能看到局部噪声对排名的影响。各因子的求解范围和适用条件见下文。

GW150914 scores nearly twice as high as GW170814. Why do they have the same local rank? Both exceed all 28 controls. Select GW170809 and compare the earlier and later controls to see how local noise affects a rank.

## 数据与窗口 / Data and windows

这项探索性比较使用 [GWOSC](https://gwosc.org/) 的 25 个实测事件，共 59 路台站记录。每张事件卡和导出表都链接到相应目录。应变来源、BayesWave 去毛刺产品的情况及原始文件校验值见 [GWTC-3 索引](https://iphysresearch.github.io/gwlab/events/gwtc3.json)。记录选取和白化沿用 [相干重建](coherent41.md)。每个事件使用台站共同时间轴，以 4,096 Hz 采样。从目录时刻所在的网格取 250 ms 的同步窗，乘周期 Hann 窗后做傅里叶变换，除以窗函数的二范数。从 48 至 320 Hz 每隔 4 Hz 取一个频点，共 69 个。对照窗在各站也同步，中心距事件超过两秒，彼此间隔至少 0.5 秒。

The 25 events supply 59 detector records. The [GWTC index](https://iphysresearch.github.io/gwlab/events/gwtc3.json) lists strain sources, including the BayesWave products where applicable, and input checksums. The trigger and control times use the common detector clock. Each 250 ms interval has 1,024 samples at 4,096 Hz. We apply a periodic Hann window and divide the Fourier coefficients by its Euclidean norm. We retain 69 bins from 48 to 320 Hz in steps of 4 Hz. Synchronous control centres lie more than two seconds from the trigger and at least half a second apart.

默认的留出方案（split）用两个 4 秒时段估计功率谱，另取 28 个对照窗。复用方案（shared）沿用记录的公共估计，其中包含 44 个对照窗。训练区间与窗中心逐事件列在[背景记录](https://iphysresearch.github.io/gwlab/events/background44.json)。前后半段按时间顺序对半划分，部分记录中的背景窗都位于事件同一侧。白化滤波跨越窗口，即便在留出方案下，相邻窗也未必独立。

The default split PSD uses two four-second intervals and 28 separate controls. The shared PSD includes the 44 controls in its estimation intervals. See the [window record](https://iphysresearch.github.io/gwlab/events/background44.json) for train intervals and sample indices. Earlier and later refer to the two chronological halves. All controls can lie on one side of the event. Whitening can correlate nearby windows even with disjoint PSD training.

## 分数 / Score

对于地固单位方向 $n$，探测器位置 $r_d$ 和两种手性 $s=\pm 1$，以第一站为时延参考，定义白化响应向量。$S_d$ 表示台站的单边噪声功率谱密度，$z_{df}$ 表示白化后的复频谱。天线响应以当地天球东、北正交基计算，使用 [LALSuite 台站几何](https://lscsoft.docs.ligo.org/lalsuite/lal/group___l_a_l_detectors__h.html)。

For an Earth-fixed unit direction $n$, site position $r_d$ and handedness $s=\pm1$, whiten the circular response using the single-sided detector PSD $S_d$. The east and north basis uses [LALSuite detector geometry](https://lscsoft.docs.ligo.org/lalsuite/lal/group___l_a_l_detectors__h.html). The Fourier coefficients $z_{df}$ are already whitened.

$$
\tau_d = n\cdot(r_0-r_d)/c,\qquad
u_{df} = (F_{+,d}+i s F_{\times,d}) e^{-2\pi i f\tau_d} / \sqrt{S_d(f)},\qquad
a_f = u_f / \lVert u_f\rVert_2 .
$$

$$
X(f;n,s)=|a_f^\dagger z_f|^2-\sum_d |a_{df}|^2|z_{df}|^2,
\qquad
T=\max_{n,s}\frac{1}{69}\sum_f X(f;n,s).
$$

从网络投影功率减去对角项，仅保留站间交叉项。每个窗独立扫描 4,608 个等面积网格中心和两种手性。方向和手性在频率间共用，频谱图展示使总分达到最大值的同一组参数。频率贡献可正可负。台站时延只在频域校相，不能完全消除有限窗内波形平移的影响。该分数用于比较本实验的同步背景，不能替代模板信噪比、零流分析或正式搜索统计量。网格最优方向也不能解释为可信天区。

Subtracting the diagonal term retains interference between sites. Each window independently searches 4,608 equal-area cell centres times two handednesses. The maximizing parameters are common to all frequencies. The graph shows signed contributions for this one maximum. Per-bin phase shifts leave finite-window mismatch. The score is specific to this experiment. It is neither a matched-filter SNR nor a calibrated search-pipeline statistic. The winning cell is not a sky credible region.

CSV 的零起始网格索引为 $96i+j$，其中 $\sin b=1-2(i+1/2)/48$，$\lambda=2\pi(j+1/2)/96-\pi$。imaginary_sign 是上式的 $s$。时间偏移以目录网格窗为零点。中心采样索引以 32 秒片段起点为零点。projected 和 diagonal 是事件窗各频点投影功率和对角项的平均值。

In the CSV, cell $96i+j$ has $\sin b=1-2(i+1/2)/48$ and $\lambda=2\pi(j+1/2)/96-\pi$. The imaginary_sign field is $s$. Time offsets use the sampled trigger as zero. The centre sample is zero-based from the start of the 32 s record. The projected and diagonal columns give trigger averages over frequency.

## 有限背景 / Finite background

若纯噪声下事件窗与 $N$ 个同步背景窗可交换，令 $k$ 为达到或超过事件分数的背景窗数。局部右尾秩与对当前设置下全部 25 个事件的 Bonferroni 校正分别为

Under exchangeability of the trigger with the $N$ controls under noise, let $k$ count controls tying or exceeding the event score. The right-tail rank and the Bonferroni adjustment across all 25 events for the chosen setting are

$$
p_{\rm local}=\frac{k+1}{N+1},\qquad p_{25}=\min(1,25 p_{\rm local}).
$$

所有背景窗均搜索天空和手性，因此排名已经计入这一步扫描。校正未覆盖数据驱动的谱估计方法选择、分段选择、目录筛选或时间搜索。只有 7 或 11 秒的同步背景，无法推算目录误警率，也无法验证发现显著性。样本取自已入选的目录，噪声漂移、短记录和信号残留都会影响可交换性。

Scanning every control automatically includes the sky and handedness trials. The adjustment excludes data-dependent PSD or epoch choices, timing searches and catalogue selection. Only 7 or 11 seconds of synchronous controls are available. The exercise cannot infer a catalogue false-alarm rate or validate a detection claim. These events were selected in advance by catalogue searches. Noise drift, short records and residual signals may also invalidate exchangeability.

## 核验 / Checks

| 实测事件 / Event | 留出分数 / Split score | 超阈 / At or above | 局部秩 / Local rank | 校正 / Adjusted |
|---|---:|---:|---:|---:|
| GW150914 | 4.5294 | 0/28 | 1/29 | 25/29 |
| GW170814 | 2.3158 | 0/28 | 1/29 | 25/29 |
| GW170809 | 0.5422 | 3/28 | 4/29 | 1 |

重读原始输入并按相同白化流程处理，另用直接傅里叶求和、独立的探测器张量收缩以及投影功率减对角项的形式复算。两套谱估计合计 1,850 个窗口，所有最优网格和手性一致，峰值分数最大差小于 $5.1\times10^{-10}$。这项核验检查算术及数据传递，不能证明模型正确。

After rereading the pinned measurements with the same whitening procedure, an independent projection check used direct Fourier sums, separate detector tensor contractions and the difference of powers. Across 1,850 windows and 17,049,600 direction–hand combinations, all winning cells and hands agreed. The largest peak difference was below $5.1\times10^{-10}$. This checks arithmetic and data transfer, not physical model validity.

另取 1,024 组独立三站合成高斯噪声，每组设一个测试窗与 28 个背景窗。在频谱上注入随机相位、以 169 Hz 为中心、标准差 37 Hz、峰值 2.75 的高斯包络信号。将其按随机网格响应投影，或把同样的功率集中在第一站。纯噪声、相干注入、单站注入分别有 31、995、236 例高于全部背景窗。纯噪声的命中率为 3.03%，Wilson 95% 区间为 2.14% 至 4.26%，含离散期望值 $1/29$。单站注入在无噪声时交叉项为零，叠加噪声后仍可偶然对齐。请检查台站波形及残差。

A separate stress test used 1,024 independent sets of Gaussian three-site noise with one test window and 28 controls each. Synthetic frequency-domain bursts had random phases and a Gaussian envelope with centre 169 Hz, standard deviation 37 Hz and peak 2.75. A random cell response and a one-site injection shared the same spectral power. Noise alone, matched bursts and one-site bursts beat all controls in 31, 995 and 236 cases. The noise rate was 3.03%, with a 95% Wilson interval of 2.14–4.26%, including the discrete expectation $1/29$. The isolated one-site cross term vanished without noise. A glitch can still align with noise at another site. Always examine the station traces and residuals.

## 参考 / References

- [GWOSC data acknowledgement](https://gwosc.org/acknowledgement/) · LIGO, Virgo and KAGRA collaborations.
- [Chatterji et al. · Coherent network analysis technique](https://arxiv.org/abs/gr-qc/0605002) · Diagonal and cross terms.
- [Abbott et al. · Detector noise and extraction of transient signals](https://arxiv.org/abs/1908.11170) · Whitening and noise diagnostics.
- [Phipson & Smyth · Permutation p-values should never be zero](https://doi.org/10.2202/1544-6115.1585) · Finite rank counts.
