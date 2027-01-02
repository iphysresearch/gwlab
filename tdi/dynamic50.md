# GWLab v5.0 · 轨道驱动 TDI / Orbit-driven TDI

[六路光链与预算 / Six links and noise budget](./instrument.html?mode50=orbit#chain49) · [光学接收 / Optical readout](../instruments/optical49.md) · [六轴控制 / Six-axis control](../instruments/dfacs50.md)

## 重现实验 / Reproduce the experiment

开启「轨道驱动 · 全链路」。保持同一种子、光学参数和控制参数，比较运动臂、静态不等臂和理想等臂。选择任一方向并拖动时间轴。上方数值是光程、拍频和接收机的瞬时值，下方预算是整段相位的均方根。仪器台的固定距离由星历光程取代。轨道几何与噪声生成模式可以独立切换。页面上方的单噪声预设会退出仪器联动，便于和基线比较。

Select **Orbit-driven chain**. Hold the seed, optics and control settings fixed. Compare moving, frozen unequal and equal arms. Scrub a directed link to inspect instantaneous path length, heterodyne beat and receiver noise. The budget uses the full record. Ephemeris paths override the workbench distance. The single-noise presets at the top reset the instrument coupling for baseline tests.

## 光行时和读出 / Light time and measurements

六个端口用接收端优先的编号。12 表示 2 → 1，反向通道是 21。三颗星各有两台激光器，每个端口均生成星间、参考、检验质量三路相位。轨道取自 [Triangle Simulator 星历 / orbital data](https://github.com/TriangleDataCenter/Triangle-Simulator/tree/e6c7d0d6caa29232139d8b8a6947c211f6a676d7)。轨道时刻以星历起点为零。记录为 2048 点，间隔 2 s，首个样本位于选定日的第 512 s。4096 s 是傅里叶周期，最后一个样本相对首样本为 4094 s。

Port numbers put the receiver first. Port 12 receives light from spacecraft 2 at spacecraft 1. The reverse is 21. Two lasers per spacecraft supply six inter-spacecraft, six reference and six test-mass readouts. Times refer to the Triangle ephemeris origin. The first of 2048 samples is 512 s into the selected day. The cadence is 2 s, so the Fourier period is 4096 s and the final sample is at +4094 s.

```
c τᵢⱼ(t) = |rᵢ(t) − rⱼ(t − τᵢⱼ(t))|
Dᵢⱼ a(t) = a(t − τᵢⱼ(t))
f_het,ij = νⱼᵢ − νᵢⱼ − νⱼᵢ [τᵢⱼ(t + 1 s) − τᵢⱼ(t − 1 s)] / (2 s)
```

用位置样条逐段回溯每一个接收时刻，再组合两条二代 Michelson 路径 ABBA − BAAB。名义光频为 c / 1064 nm，另加各端口的 MHz 级频偏。时钟相位项为 −2π f_het q。传播真值与合成延迟分离，测距偏差仅施加于合成光路和时钟反演。激光相位近相消时，用三角恒等式求差，锁相从激光器的极小时差用局部导数。边带反演以记录中点延迟构造预条件矩阵，再按时变延迟迭代三次。未使用注入时钟代替估计。

The position splines give retarded times for each leg of the second-generation Michelson pair ABBA − BAAB. The optical frequencies include MHz offsets from c / 1064 nm. The clock phase error is −2π f_het q. Ranging bias affects the synthetic delays and clock inversion only. Near cancellation, laser phase differences use an analytic identity or a local derivative for locked followers. Sideband recovery uses midpoint delays as a preconditioner for three iterations with time-dependent delays. It has no access to the injected clock series.

测量约定与算法来源 / Measurement and algorithm references · [Nam et al., Eqs. 8–12](https://arxiv.org/abs/2211.02539) · [Tinto et al., second-generation TDI](https://arxiv.org/abs/2212.05967) · [Hartwig & Bayle, clock noise](https://arxiv.org/abs/2005.02430) · [Hartwig et al., A/E/T](https://arxiv.org/abs/2303.15929)

## 随光程变化的噪声 / Path-dependent noise

接收光功率随光程的平方反比变化。有效接收功率、本振功率和干涉对比度分别乘以 MOSA 的接收效率、本振通过率和场重叠。散粒噪声位移谱正比于 √[(Pᵣ + Pₗ)/(PᵣPₗ)]，电子学项正比于 1/√(PᵣPₗ)。固定光斑形状下，差分波前传感的角度噪声方差对光程平方为仿射函数。以 1、2 Gm 两次四象限积分定标，逐时刻取两臂独立测角误差的半差，再叠加独立的角度读出底噪。姿态与平移保留共同推力扰动的复相位。平移从夹角平分线投影，两个端口的偏航光程耦合符号相反。控制项包含指令时延、零阶保持和推进器带宽。转动和平移取小信号频响，未注入推进器饱和脉冲。非正相位裕度时不能将结果解读为平稳噪声预算。

Receive power scales as inverse path length squared. MOSA clipping and overlap modify received power, local oscillator power and interference contrast separately. Shot and electronics displacement ASDs scale as √[(Pᵣ + Pₗ)/(PᵣPₗ)] and 1/√(PᵣPₗ) respectively. For fixed beam shapes the DWS angle variance is affine in squared distance. Two quadrant integrations at 1 and 2 Gm calibrate this law. Independent angular errors from the two links enter yaw as a half-difference plus a separate readout floor. Translation and yaw retain common thrust phases. Translation projects from the arm bisector. Opposing signs apply to yaw-to-length coupling. The small-signal model includes command delay, zero-order hold and thruster bandwidth. Saturating pulses belong to the separate six-axis transient experiment. A nonpositive phase margin precludes a stationary noise interpretation.

随机过程覆盖 1 到 97 的正频率格点，约 0.244–23.682 mHz。仪器噪声项的正交高斯系数标准差为单边 ASD × √Δf。按 RMS 设定的噪声滑块则将该次实现归一化到给定带内 RMS。激光频率噪声积分为相位。2 Hz 网格合成，非整数时刻取 12 点重心插值。光学增益随光程缓变。控制模型在频域计算，再按瞬时 DWS 噪声调整测角响应，忽略增益变化与控制滤波器的高阶非对易项。

The random processes span bins 1–97, about 0.244–23.682 mHz. Instrument noise quadratures have standard deviation ASD × √Δf for one-sided ASDs. RMS controls normalize each finite realization to its requested in-band RMS. Laser frequency noise integrates to phase. Synthesis uses a 2 Hz grid and 12-point barycentric interpolation. Slowly varying DWS gain is applied after control filtering, neglecting higher-order noncommutation.

## 导出与边界 / Exports and scope

- CSV 的 386 列包括 180 列逐项噪声相位及 30 列逐链路轨道与接收量。angle 是该接收星的合成偏航测角 ASD。JSON 保存设定、时序量范围、相位裕度、星历摘要及 18 组输出预算。records 仅为中点参考值。
- Each CSV has 386 columns including 180 component phase series and 30 link diagnostics. The angle field is the receiving spacecraft’s combined DWS yaw ASD. JSON includes settings, ranges, margins, ephemeris digest and 18 stage/channel budgets. Records are midpoint references only.
- 总噪声先按相位相加再求均方根，保留有限样本相关项。地面实测与飞行器硬件标定都不参与本实验。未模拟光纤非互易、星载抗混叠链、相对论时标转换、失锁及完整六轴结构模态。
- Noise adds coherently before RMS evaluation. The finite-record covariance remains in the budget. This simulation uses synthetic instrument inputs. It omits backlink nonreciprocity, onboard anti-aliasing, relativistic clock transformations, loss of lock and full structural dynamics.

模型边界与扩展阅读 / Further reading · [LISA instrument simulation](https://arxiv.org/abs/2212.05351) · [Wanner et al., tilt-to-length coupling](https://arxiv.org/abs/2403.06526) · [Laser-noise filtering](https://arxiv.org/abs/2306.11774)
