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

v4.7 基准另取 1,024 组独立三站合成高斯噪声，每组设一个测试窗与 28 个背景窗。在频谱上注入随机相位、以 169 Hz 为中心、标准差 37 Hz、峰值 2.75 的高斯包络信号。将其按随机网格响应投影，或把同样的功率集中在第一站。纯噪声、相干注入、单站注入分别有 31、995、236 例高于全部背景窗。纯噪声的命中率为 3.03%，Wilson 95% 区间为 2.14% 至 4.26%，含离散期望值 $1/29$。单站注入在无噪声时交叉项为零，叠加噪声后仍可偶然对齐。请检查台站波形及残差。

The separate v4.7 baseline used 1,024 independent sets of Gaussian three-site noise with one test window and 28 controls each. Synthetic frequency-domain bursts had random phases and a Gaussian envelope with centre 169 Hz, standard deviation 37 Hz and peak 2.75. A random cell response and a one-site injection shared the same spectral power. Noise alone, matched bursts and one-site bursts beat all controls in 31, 995 and 236 cases. The noise rate was 3.03%, with a 95% Wilson interval of 2.14–4.26%, including the discrete expectation $1/29$. The isolated one-site cross term vanished without noise. A glitch can still align with noise at another site. Always examine the station traces and residuals.

## v4.8　单站干扰与相干排名 / Single-site bursts and coherence ranks

[打开配对校准实验 / Open the paired checks](https://iphysresearch.github.io/gwlab/events/compare47.html#calibrate48) · [校准数据 / Calibration record](https://iphysresearch.github.io/gwlab/events/compare48.json)

选中 C 槽的 GW170809。按上文交叉项的分数，它在事件与 28 个留出背景窗里排第 4。将各窗分数除以各自全网的白化功率后，它排第 14。尝试把背景改成前半段或后半段，检查这个变化是否稳定。原始应变图、频率贡献图和窗口 CSV 继续显示原始分数。

Select GW170809 in slot C. Its cross score ranks fourth among the trigger and 28 held-out controls. Dividing each score by its own network power moves the event to 14th place. Select earlier or later controls to check sensitivity to the local background. The original frequency plot and window CSV retain the raw score.

### 两种统计量 / Two statistics

令 $C$ 为上文按方向和偏振手性最大化后的原分数，$F=69$ 是频点数。每个窗使用同一时频范围，定义

Let $C$ be the raw cross score maximized over sky and handedness and $F=69$ the number of frequency bins. For each individual window we compute

$$
P_d=\frac{1}{F}\sum_f |z_{df}|^2,\qquad
P=\sum_d P_d,\qquad R=\frac{C}{P}.
$$

归一化的分母与搜索方向无关。孤立干扰增强时，某站的自身功率按振幅平方增长，与其他站噪声的交叉乘积只按振幅一次增长。这个比值可降低单站污染对排名的影响，也会削弱依赖绝对功率的信号。该诊断量由 GWLab 定义，没有采用目录检索的似然比或事件筛选阈值。

The denominator is independent of sky direction. Increasing the amplitude of an isolated single-site disturbance increases its auto power quadratically, while the cross term with noise at a second detector scales linearly. Dividing by total network power can suppress that disturbance and can also discard information about a strong signal. This diagnostic is specific to GWLab. Catalogue search likelihoods and thresholds differ.

$C$ 和 $R$ 分别用同步对照窗计算上述有限秩。两种统计量的 25 事件校正各自假定预先选好了统计量、噪声谱和背景时段。看完结果再择优会引入额外检验。在纯噪声下，只有在事件窗和同步对照可交换时，相应局部秩才有尾概率的解释。每次删去一个连续的 7 窗或 11 窗块后重算局部秩，展示最小和最大值。这个范围反映分段敏感性，不能作为置信区间。

We rank $C$ and $R$ separately against the synchronous controls. Each 25-event adjustment assumes one preselected score, PSD and epoch. Choosing whichever result looks best incurs further trials. The local rank has a tail-probability interpretation only under exchangeability in noise. Removing each consecutive block of 7 or 11 controls in turn yields a range of ranks. This measures sensitivity to the chosen segment and provides no confidence interval.

### 错时重配 / Off-source remixing

将时间排序的 $N=28$ 或 44 个对照分成两个长度为 $m=N/2$ 的半段。只在各自半段内，把第 $j$ 站取样索引设为 $(i+js)\bmod m$，$j$ 从 0 开始。依次使用 $s=1,\ldots,m-1$，若三站则排除 $s=m/2$，从而保证任意两站的原始窗中心至少相隔 0.5 秒。保留各站原有的噪声谱，重新搜索全部 9,216 个方向与偏振组合。显示达到或超过事件分数的组合数与总组合数。

Split the $N=28$ or 44 chronological controls into two halves of length $m=N/2$. Within each half, site $j$ uses index $(i+js)\bmod m$, with $j$ starting at zero. Vary $s$ from 1 to $m-1$, skipping $m/2$ for three sites so every pair of centres is separated by at least 0.5 s. Retain each site's PSD and repeat the full 9,216-template sky and handedness search. We display exceedance counts including ties, together with the total number of remixes.

这种有限窗重配用于检查偶合背景，未作长时程连续时移。不同重配复用了同一份数据，[Was 等](https://arxiv.org/abs/0906.2120) 讨论了时间平移背景估计的相关性和精度上限。这里的重配不增加独立观测时长，零超阈也不能用于断言误警概率为零。

These are short-window remixes, with no continuous long-baseline time slide. Reuse of the same data limits background precision as discussed by [Was et al.](https://arxiv.org/abs/0906.2120). The extra combinations do not increase independent observing time, and zero exceedances cannot establish a zero false-alarm probability.

### 同噪声配对注入 / Paired injections in the same noise

对每个背景窗，在已白化与加窗的傅里叶系数上做两次注入。第一种按随机均匀网格点和手性对应的响应向量投影，另一种把相同功率全部放在随机选定的一站。在同一窗内，两者共享频谱包络和随机相位。令 $D$ 为台站数，$b$ 枚举当前噪声谱方案下所有同步背景窗。以频率单位 Hz 计，注入前的复包络为

For each background window, inject either a circular response at a uniformly drawn sky cell and handedness, or an equal-power disturbance at a uniformly drawn single site. The pair shares the same spectral envelope, random phases and noise realization. We inject directly into the windowed, whitened Fourier coefficients. With frequencies in Hz, $D$ detectors and $b$ ranging over all synchronous controls for the selected PSD, the complex envelope is

$$
h_f=2.75\sqrt{\frac{\operatorname{median}_b P_b}{D}}
     \exp\left[-\frac{(f-169)^2}{2\times37^2}\right]e^{i\phi_f},
\qquad \phi_f\sim \mathcal{U}(0,2\pi).
$$

原始事件窗从未进入注入集。注入窗只能与其余 $N-1$ 个背景窗比较，切换半段时仅比较该半段内其他窗，注入强度保持不变。门槛为前 $k$ 名，达到或超过注入分数的原始对照少于 $k$ 个时计为通过。不同注入重复使用噪声。以下合计是描述性计数，不能当作独立试验估计置信区间，也不能代表物理波源的探测效率。

The real trigger is excluded. Compare the injected interval against the other $N-1$ controls. Selecting one half restricts ranking to that half without changing the injection strength. A top-$k$ pass requires fewer than $k$ other controls to equal or exceed the injected score. Reuse of noise makes these descriptive counts dependent. They provide neither independent confidence bounds nor an astrophysical selection function.

| 背景 / Controls | 注入 / Injection | 前一名，原分数 / Top 1 raw | 前一名，归一后 / Top 1 normalized |
|---|---|---:|---:|
| 留出 / Held out | 相干 / Coherent | 638 / 700 | 504 / 700 |
| 留出 / Held out | 单站 / One site | 173 / 700 | 1 / 700 |
| 复用 / Shared | 相干 / Coherent | 1,006 / 1,100 | 723 / 1,100 |
| 复用 / Shared | 单站 / One site | 241 / 1,100 | 0 / 1,100 |

### 独立高斯对照 / Independent Gaussian controls

每种参考几何分别生成 1,024 组独立标准高斯噪声，每组 1 个测试窗和 28 个对照窗，均使用相同的 Hann 加窗、频率网格与全天区扫描。上式根号因子固定为 1。两站的几何取 H1–L1，三站取 H1–L1–V1，各站假定相同平坦噪声谱。只根据台站数量切换参考模拟。双站事件若包含 V1，参考几何也保持 H1–L1。单站注入在站间随机分配。先前 v4.7 的合成对照固定注入到第一站，与这里分开统计。

For each reference geometry, 1,024 independent unit Gaussian draws each contain a test interval and 28 controls, all with the same Hann window, frequency grid and sky scan. The square-root factor above is set to one. Equal flat PSDs are used for H1–L1 and H1–L1–V1. The reference depends only on detector count, so H1–V1 or L1–V1 events also display the H1–L1 reference. Each one-site injection selects a random detector. The v4.7 first-detector-only experiment used a separate sample.

| 台站 / Network | 纯噪声 / Noise | 相干 / Coherent | 单站 / One site |
|---|---:|---:|---:|
| H1–L1 | 34 → 37 | 1,013 → 869 | 259 → 0 |
| H1–L1–V1 | 31 → 31 | 1,003 → 803 | 239 → 1 |

箭头从原分数指向归一分数，每项分母为 1,024。纯噪声的前一名通过概率理论值为 $1/29$。图中短线为单个通过比例的边际 [95% Wilson 区间](https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2119.pdf#page=15)。两种统计量使用配对数据，这些区间不适用于两种通过率之差。

Arrows run from raw to normalized top-1 counts out of 1,024 draws. Under pure continuous noise the nominal top-1 probability is $1/29$. Whiskers show marginal [95% Wilson score intervals](https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2119.pdf#page=15). The two statistics are paired, so these bounds do not describe the difference of rates.

### 复算与导出 / Recalculation and CSV

另一路计算直接求傅里叶和，用独立构造的探测器张量响应和非对角互谱矩阵的迹复核了 1,850 个同步窗、31,552 个重配窗、3,600 个实测噪声上的注入窗，以及两种参考几何的完整高斯排名表。分数和功率均按 $10^{-9}$ 精度存储，实测记录复算最大绝对差小于 $5.1\times10^{-10}$。两条路径共用输入的噪声谱估计和白化步骤。

An independent direct Fourier sum, detector tensor response and off-diagonal spectral matrix trace reproduced 1,850 synchronized windows, 31,552 remixes, 3,600 injected windows on measured noise and both complete Gaussian rank tables. Scores and powers are rounded to $10^{-9}$, with measured-data discrepancies below $5.1\times10^{-10}$. The two calculations share the conditioning and PSD estimation steps.

校准 CSV 每行对应一个事件。rank 列为带分母的局部秩概率，remix 列为重配超阈计数。gained 和 lost 分别为同一组注入从未通过变成通过、从通过变成未通过的次数。flat 列给出独立高斯参考，同几何的参考结果在多个事件行重复显示，不可累加。

The calibration CSV has one row per event. Rank fields are local rank probabilities. Remix fields are counts, and gained/lost count paired changes in pass status. The flat fields repeat a common simulation for each geometry. Do not pool duplicate reference results across events.


## 参考 / References

- [GWOSC data acknowledgement](https://gwosc.org/acknowledgement/) · LIGO, Virgo and KAGRA collaborations.
- [Chatterji et al. · Coherent network analysis technique](https://arxiv.org/abs/gr-qc/0605002) · Diagonal and cross terms.
- [Abbott et al. · Detector noise and extraction of transient signals](https://arxiv.org/abs/1908.11170) · Whitening and noise diagnostics.
- [Phipson & Smyth · Permutation p-values should never be zero](https://doi.org/10.2202/1544-6115.1585) · Finite rank counts.
