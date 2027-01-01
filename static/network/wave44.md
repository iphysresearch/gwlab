# 瞬时 A/E 的谐波截断 / Harmonic truncation in instantaneous A/E

> v4.5 默认采用[自适应长期预测](mission45.md)。本文的固定 15 条包络预测保留为对照。
> [Adaptive forecasts](mission45.md) are the default in v4.5. The fixed 15-mode forecast remains available as a control.

[在逆行轨道试验 / Try a retrograde orbit](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=retro&day=775.25&compare=1&cut=0.003#spectrum44) · [Teukolsky 振幅与校验 / Amplitudes and validation](teuk44.md) · [星座响应 / Detector response](FORECAST.md) · [轨道推断 / Orbit inference](intrinsic44.md)

暂停并选择 3% 预览，观察漏掉哪些谐波。切到完整候选库，图中残差应归零。这个零只说明浏览器用了全部已存模式。换回精细档，比较三座星座，同一组谐波在各自的臂长和方向上会产生不同的残差。天琴停测时保留空白。

Pause, select the 3% preview and inspect the omitted harmonics. With the entire bank selected, the plotted residual vanishes by construction. Switch to Fine and compare the three constellations. Different orientations and arm lengths change the residuals for a common source. Gaps in TianQin observations are left blank.

## 从振幅到响应 / From amplitudes to detector channels

对三条参考轨道，用自旋轴极角 57° 的复振幅。对自定义初值，用 50 个候选谐波的近似包络。两套模型的初相和模式集合不同，逐点作差无法隔离截断效应。对每个模式，正频率的极化应变写成

The three reference inspirals use complex strains at a fixed polar angle of 57°. Custom initial conditions use 50 approximate envelope candidates. Initial phases and mode sets differ between models. Compare masks within one model to isolate truncation. Each positive-frequency polarization contributes

$$h_P(t)=\mathrm{Re}\left[H_P(t)\exp\{i(m\Phi_\phi+k\Phi_\theta+n\Phi_r)\}\right].$$

四年轨道上等间隔取 17 个时刻。在每个时刻分别用两种权重从小到大筛选，取保留集合的并集，播放时不切换模式。第二种权重反映等臂低频分数频率 TDI 响应的频率依赖。实际投影保留有限臂长的相位与传递函数。

At each of 17 equally spaced epochs over four years, order the modes by each of two weights and discard the weakest first. Keep the union of retained indices for the whole trajectory to prevent switching artifacts. The second weight accounts for low-frequency scaling of equal-arm fractional-frequency TDI. The actual projection uses finite-arm transfer functions and phases.

$$w_j= f_j^s\sqrt{|H_{+,j}|^2+|H_{\times,j}|^2},\qquad s\in\{0,3\}.$$

被略去的权重二范数至多为总二范数的所选比例，近似包络分支用更保守的略去权重之和。暂停后，浏览器在以游标为中心的两个载波周期内，用 97 个采样点中处于观测期的点复算。相消、响应零点和较短窗口均可使局部误差超过所选阈值。

The omitted weight norm must stay below the selected fraction of the total Euclidean norm. For approximate envelopes we bound the sum of omitted magnitudes instead. When paused, recompute both masks on the live samples in a 97-point window spanning two carrier periods. Cancellation, antenna nulls and short windows can produce local errors above the selection target.

$$\epsilon=\sqrt{\frac{\sum_t[(A_S-A_F)^2+(E_S-E_F)^2]}{\sum_t[A_F^2+E_F^2]}}.$$

## 四年抽样 / Four-year checks

每条轨道分层抽取 8,192 个时刻，沿用 v4.3 种子 9074335。下表为三座星座中最大的相对误差。前两列以 50 模近似库为基准，最后一列以相应的有限 Teukolsky 表为基准。

Each track uses the same 8,192 stratified epochs as v4.3, seed 9074335. Entries give the largest paired relative error among the three detectors. The first two columns compare with 50 approximate lines. The last column compares with the stored perturbative bank for that track.

|轨道 / Track|15 固定 / Fixed|0.3% 近似 / Envelope|0.3% 微扰 / Teukolsky|
|---|---:|---:|---:|
|内侧顺行 / Inner|25.552%|48 / 50 · 0.055%|800 / 800 · 0%|
|外侧顺行 / Outer|9.529%|38 / 50 · 0.066%|439 / 480 · 0.235%|
|逆行 / Retrograde|22.071%|46 / 50 · 0.062%|700 / 720 · 0.167%|

长期 SNR 与天区预测保留 15 线近似功率模型，单独导出为 `forecast44`。逐时波形和选择记录见 `instantaneous`、`source.modes` 与 `constellations`。角度与载波相位约定见[轨道模型](emri42.md)。离线建表误差、绝热近似与相位演化误差另计。

The long-term SNR and sky forecast retain the 15-line resolved-power approximation in `forecast44`. Use `instantaneous`, `source.modes` and `constellations` for the displayed signal. See the [orbit model](emri42.md) for conventions. Offline truncation, adiabatic modeling and phase evolution introduce separate errors.

参考文献 / References · [Hughes et al., adiabatic waveforms](https://arxiv.org/abs/2102.02713) · [Chua et al., harmonic selection](https://arxiv.org/abs/2008.06071) · [pybhpt Teukolsky solver](https://pybhpt.readthedocs.io/en/latest/pybhpt.teuk.html)
