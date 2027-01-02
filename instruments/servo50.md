# 四级悬挂、光学读出与差分臂长反馈 / Four-stage suspension and differential arm feedback

[打开实验 / Open experiment](https://iphysresearch.github.io/gwlab/instruments/?lab=cavity#lab50) · [光学响应 / Optical response](./ground49.md) · [40 个事件与原始来源 / Record manifest](../events/gwtc3.json)

## 如何做实验 / Experiment

将单位增益频率设为 50 Hz。在同一条应变上断开和闭合反馈，观察误差信号、控制力以及反馈校正项。改变时延，比较低频抑制和交越附近的增益。图中四条金色竖线表示悬挂纵向固有频率。幅值图在 ±80 dB 截断，绘图范围为 0.1–1000 Hz。点击频率图可同步臂腔频率，滑块取 1–1000 Hz 间的整数。时域波形与台站的功率谱仅限 35–350 Hz。

Set the unity-gain frequency to 50 Hz. Open and close the loop on the same strain record. Change the delay and compare suppression below crossover with peaking near it. Gold lines mark the four longitudinal resonances. The response plot clips at ±80 dB from 0.1 to 1000 Hz. Select a frequency to move the shared arm slider in 1 Hz steps. Replay and measured background use only 35–350 Hz.

## 悬挂 / Mechanical plant

Four equal masses m and equal spring constants k approximate a single longitudinal differential degree of freedom with a fixed top and free bottom. The actuator and readout are collocated on the bottom mass. With the positive-frequency convention exp(+iωt), set

    θⱼ = (2j − 1) π / 9,    j = 1,…,4
    ωⱼ = 2π f₁ sin(θⱼ/2) / sin(π/18)
    k = m [π f₁ / sin(π/18)]²
    A(f) = (4 / 9m) Σⱼ sin²(4θⱼ) / (ωⱼ² − ω² + i ω ωⱼ / Q)

A converts applied force to displacement in m/N. Its static limit is 4/k. Well above the modes A tends to −1/(mω²). Effective modal Q is fixed at 3 to represent a damped example. All stage masses vary together, with stiffness adjusted to retain the chosen first eigenfrequency.

这是固定支点、末端自由的四级等质量等刚度纵向摆链，驱动与读出均在末级。调整每级质量时同步调整等效刚度，保持选定的第一模态频率。模态品质因子取 3，表示受阻尼的示例。A 的静态极限为 4/k，高频极限为自由质量响应。该简化模型忽略角向耦合、支点运动、摆线振动模态和逐级反馈分配。不能用作台站悬挂工程参数。

## 闭环 / Feedback

C is the complex tuned optical response per metre (√W/m) given by the [optical model](./ground49.md), including finite propagation, arm and recycling response. D converts the error field to a commanded force (N/√W). Negative feedback uses

    D(f) = K exp(−i 2π f τ) (1+i f/3) (1+i f/fp) / [(1+i f/500) (1+i f/900)]
    G = A D C,    S = 1/(1+G),    T = G/(1+G),    S + T = 1

All frequency constants are in Hz. The compensator uses the coupled optical half-power frequency fp. If that crossing does not exist, the corresponding zero is omitted. Set K to make the loop magnitude unity at the chosen frequency. Zero disables feedback. At every edit K is retuned to the same target. The phase margin shown is 180° plus the loop phase at that particular crossing represented modulo 360°. This local diagnostic does not establish broadband stability. The compensator is an analytic example, with no digital sampling, nonlinear limits, radiation pressure or complete station calibration.

光学传感 C 把差分位移换算为暗端场，控制器 D 把误差场转换为力。符号约定为负反馈。fp 为耦合腔半功率频率，无交点时省去对应零点。控制器每次自动调节 K 以保持目标交越频率，设为零时开环。显示的相位裕度只对应指定交越点。该解析滤波器没有覆盖数字采样、饱和、辐射压与完整标定链，局部裕度不能保证全部频段稳定。

## 实测应变重放 / Replay

The optical and feedback panels share one verified [GWOSC](https://gwosc.org/) strain record, taper, discrete Fourier transform and off-event PSD. For each complex calibrated input h, define residual strain e, error field y, signed control force u and reconstructed strain:

    e = S h,    y = C L e,    u = −D y
    h_rec = y / (C L) − A u / L = e + T h

Here L is the model arm length. The input is an effective free differential displacement Lh. The correction in the plot is −Au/L. These are simulated control channels. Calibrated public h already contains detector noise. The exercise cannot reconstruct the historical raw error or control records. Replay uses a tapered one-second DFT at 4096 Hz with 316 positive-frequency bins. Plots display the central 375 ms relative to the catalog time. The full one-second band-limited control-force RMS uses the two-sided Parseval sum. Relative closure is the ratio of reconstruction error RMS to input RMS. Computation is a stationary frequency-domain replay. Edge transients and lock acquisition are outside its scope.

光学面板和反馈面板共用同一份带散列校验的台站记录、渐消窗、离散傅里叶变换与事件外功率谱。把已校准应变 h 当成假想自由差分位移 Lh 的输入。模拟误差信号与校正项相加应还原 h。时间轴以目录时刻为零，显示中央 375 ms。控制力 RMS 与相对重建误差取完整一秒带限结果。采用稳态频域重放，未计算锁定过程。公开数据包含原台站噪声，不能从中反演实际控制通道。

## 噪声预算 / Noise propagation

For independent additive shot noise nₛ and force noise nF, use one-sided amplitudes Nₛ in strain/√Hz and NF in N/√Hz. The force stream is injected at the plant even with the controller disabled. Its input-equivalent ASD is Na = |A| NF / L.

    Added input ASD      = √(Nₛ² + Na²)
    Added error ASD      = |S| √(Nₛ² + Na²)
    Equivalent motion ASD = √(|T|² Nₛ² + |S|² Na²)

Shot noise returns as actual motion through −T. The sensed in-loop error includes the original sensing noise, so its shot-noise transfer is S. Reducing the in-loop error alone does not imply improved calibrated sensitivity. Measured background is drawn independently. Added noise spectra are analytical, never injected into the historical record. Exact zeros are absent from the logarithmic plot.

散粒噪声和力噪声相互独立。闭环中，传感噪声经 −T 反馈到镜面运动，误差通道还包含传感器直接引入的同一项噪声。测得的误差减小并不自动意味着应变灵敏度提高。力噪声在开环时仍作为独立外力输入。图中各项按单边振幅谱密度计算，实测背景另列，零值不绘在对数坐标中。分析谱不会写入原测量数据。

## 导出与交叉校验 / Export and checks

CSV 提供目录 GPS、原始记录的来源 SHA-256、仪器设置、316 个频率样本的复应变、反馈补偿、力、误差场、开环增益及附加噪声。傅里叶系数包含秒因子，复数列分别记录实部和虚部。模型用物理坐标下独立四阶刚度矩阵求解交叉检验，另检查单位增益、时延对裕度的影响及校准恒等式。

Each CSV retains the source checksum, GPS, parameters, 316 complex frequency samples and noise terms. Fourier coefficients include the sample period in seconds. The parameter scan compares the modal solution with a direct physical-coordinate dynamic stiffness solve. It also checks unity gain, delay phase, noise transfer and reconstruction.

## 资料 / Sources

- [Aasi et al., Advanced LIGO, §4.4](https://arxiv.org/abs/1411.4547) — suspension stages, 40 kg optics and actuation.
- [Tuyenbayev et al., Improving LIGO calibration accuracy by tracking and compensating for slow temporal variations, §2](https://arxiv.org/abs/1608.05134) — DARM sensing, control, actuation and response.
- [GWOSC public event data](https://gwosc.org/GWTC-3/) · [Data processing](../events/METHODS.md) · [Optical model](./ground49.md)

The equal-stage chain, compensator poles and zeros, delay range and illustrative force-noise levels are GWLab model choices.
