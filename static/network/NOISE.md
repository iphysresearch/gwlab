# 空间联合观测的仪器噪声与灵敏度 / Instrument noise and sensitivity

[工作区 / Workspace](https://iphysresearch.github.io/gwlab/network/) · [计算 / Implementation](noise.mjs) · [响应与时间约定 / Response conventions](METHODS.md) · [独立核验 / Independent tests](../../tests/noise31-model.cjs)

## 曲线的含义 / Reading the curves

曲线表示仪器在观测期间的等效应变幅度谱密度（ASD）。假设三个星座各自等臂，每座的 A 和 E 具有相同的噪声功率且无互相关，不同星座的仪器噪声独立。数值越低，给定窄频带内的等效应变噪声越小。特定波源的信噪比还取决于方向、偏振、频率和实际观测时段。计算其信噪比时应以各通道的分数频率噪声功率谱密度（PSD）加权对应的定向 TDI 信号，避免重复计入天空平均响应。

The sensitivity curves give strain amplitude spectral density (ASD) during live time. Each equal-arm constellation has two equal-noise, uncorrelated channels A and E. Different instruments have independent noise. A lower value means less equivalent strain noise in a narrow band. A source-specific SNR also depends on sky position, polarization, frequency and observing windows. Weight each directional TDI signal by its own fractional-frequency noise power spectral density (PSD). Applying the sky average again would count the response twice.

这些是所列文献中的设计假设。未加入银河系混淆前景、激光残余、时钟噪声、臂长呼吸、关联噪声或校准误差。分析频段为 0.1–100 mHz。T 通道未计入这组双通道预测，在高频可能损失信息。

These are design assumptions from the cited publications. The model omits Galactic confusion, residual laser and clock noise, arm flexing, correlated noise and calibration errors. It covers 0.1–100 mHz. Omitting T can cost information at high frequencies.

## 单边噪声谱 / One-sided link spectra

| 星座 / Mission | 臂长 $L$ (m) | 光程 $p$ (pm/√Hz) | 加速度 $a$ (fm s⁻²/√Hz) | 设计模型 / Reference |
| --- | ---: | ---: | ---: | --- |
| 太极 / Taiji | $3.0\times 10^9$ | 8 | 3 | [Wang & Ni, Eqs. 13, 15](https://arxiv.org/pdf/2008.05812#page=7) |
| LISA | $2.5\times 10^9$ | 15 | 3 | [Robson, Cornish & Liu, Eqs. 10–11](https://arxiv.org/pdf/1803.01944#page=4) |
| 天琴 / TianQin | $\sqrt{3}\times 10^8$ | 1 | 1 | [Hu et al., Eqs. 14–16](https://arxiv.org/pdf/1803.03368#page=8) |

表中为白噪声幅度系数。换算为 SI 后，太极与 LISA 的单链路光程 PSD 和单检验质量加速度 PSD 采用下式。

The table gives white-noise amplitudes. After conversion to SI, the single-link displacement and single-test-mass acceleration PSDs for Taiji and LISA are

$$
P_x=p^2\left[1+\left(\frac{2\,\mathrm{mHz}}f\right)^4\right],\qquad
P_a=a^2\left[1+\left(\frac{0.4\,\mathrm{mHz}}f\right)^2\right]
\left[1+\left(\frac f{8\,\mathrm{mHz}}\right)^4\right].
$$

天琴采用独立的低频加速度噪声模型。TianQin has a distinct low-frequency acceleration spectrum.

$$
P_x=p^2,\qquad P_a=a^2\left(1+\frac{0.1\,\mathrm{mHz}}f\right).
$$

## 二代 TDI / Second-generation TDI

令 $\omega=2\pi f$、$x=\omega L/c$、$D=e^{-ix}$。单链路光程和检验质量噪声换算到分数频率后，单位均为 Hz⁻¹。

With $\omega=2\pi f$, $x=\omega L/c$ and $D=e^{-ix}$, the fractional-frequency PSDs in Hz⁻¹ are

$$
S_{\rm op}=\frac{\omega^2P_x}{c^2},\qquad
S_{\rm pm}=\frac{P_a}{\omega^2c^2}.
$$

采用正交归一的 $A=(Z_2-X_2)/\sqrt{2}$ 和 $E=(X_2-2Y_2+Z_2)/\sqrt{6}$。二代 Michelson 组合中的公共功率因子为 $G=|(1-D^2)(1-D^4)|^2=16\sin^2 x\sin^2(2x)$。按 [Nam 等的 TDI 噪声传递关系](https://arxiv.org/pdf/2211.02539#page=13)，单个 A 或 E 的分数频率噪声为

For the orthonormal channels above, the equal-arm Michelson power factor is $G=16\sin^2 x\sin^2(2x)$. The single-channel PSD follows the [TDI noise transfers of Nam et al.](https://arxiv.org/pdf/2211.02539#page=13).

$$
S_A=S_E=G\left[2(2+\cos x)S_{\rm op}
+4(3+2\cos x+\cos 2x)S_{\rm pm}\right].
$$

其中两项分别为光程和加速度贡献。每个检验质量在两个方向上重复出现，需先对传递幅度求和再取模平方。The optical and acceleration contributions add in power. A test mass enters both directions of an arm, so its amplitudes combine before squaring.

## 天空平均与联合曲线 / Sky average and combined curve

用[有限臂长平面波响应](https://arxiv.org/abs/gr-qc/0209011)计算两个极化对单位应变的传递函数。对每个天空方向先把两极化等权平均，再将 A、E 两通道的功率相加。由星座对称性，结果等价于只对 A 的两极化功率求和后做全天平均。

Use the [finite-arm plane-wave response](https://arxiv.org/abs/gr-qc/0209011). Average the two tensor polarizations equally at fixed direction and add the A and E powers. By symmetry the result equals the sky integral of the sum of both polarization powers for A alone.

$$
\mathcal R=\frac{1}{4\pi}\int d\Omega\,
\frac{1}{2}\sum_{J=A,E}\sum_{P=+,\times}|F_J^P|^2,\qquad
h_{\rm ASD}=\sqrt{S_A/\mathcal R},\qquad
h_{\rm net}=\left[\sum_i h_{\rm ASD,i}^{-2}\right]^{-1/2}.
$$

最后一个式子适用于所有所选仪器持续在线。低频时 $\mathcal R\to 115.2\,x^6$，等效应变 PSD 近似为 $10(P_x+4P_a/\omega^4)/(3L^2)$。曲线将噪声和响应的公共因子 $G$ 约去，显示理想等臂模型的连续极限。严格位于公共零点的单频信号无法从该 TDI 读出恢复。对 $x>1$ 且 $|\sin(2x)|<10^{-3}$ 的邻域，程序标记权重不可用，避免把浮点残余解释为有效信号。此阈值是数值保护，未表示任务的实际盲区宽度。即使刚好处于保护范围之外，邻近零点时运动臂和等臂传递函数的相对差仍可能较大。

The final expression assumes all selected detectors are live. At low frequency the response tends to $115.2\,x^6$, giving a strain PSD of approximately $10(P_x+4P_a/\omega^4)/(3L^2)$. The strain curve uses the continuous limit after cancelling the common factor $G$. A tone exactly at a transfer zero cannot be recovered in that TDI output. The implementation flags $x>1$ with $|\sin(2x)|<10^{-3}$ as unsafe for direct weighting. This numerical guard has no interpretation as a physical blind-band width. Near a transfer zero, even outside the guard, moving-arm and equal-arm responses can differ substantially in relative terms.

## 观测窗口 / Live time

勾选「按观测窗口折算」后，取 $d_i=T_{\mathrm{live},i}/T_{\mathrm{plan}}$。在整个计划时长上，单星座等效 ASD 为 $h_i/\sqrt{d_i}$。联合曲线采用下式，零观测时间的星座不参与求和。这种折算只描述可用时长对稳态天空平均灵敏度的影响。某一波源在不同窗口的天线响应可能不同，因此定向 SNR 需按具体开窗时刻积分。

With **Apply schedule** enabled, divide each live-time ASD by the square root of its effective live fraction $d_i$. Omit detectors with zero live time. The time-weighted equivalent sensitivity describes stationary, sky-averaged performance over the planned duration. The directional forecast integrates the source response over the actual windows.

$$
h_{\rm net,plan}=\left[\sum_i d_i h_i^{-2}\right]^{-1/2}.
$$

## 数值复核 / Numerical checks

网页以 16 点 Gauss–Legendre 极角余弦和 32 个方位角对天空求积。对称性使其只需求值 128 次。用 20 个切比雪夫节点对 $\mathcal R/(G x^2)$ 按 $x^2$ 插值。独立测试直接计算六条链路的发射和接收相位，展开两条八段延时光路，按 24 × 48 个方向分别积分 A、E。测试还逐个注入独立光程和检验质量噪声，检查 601 个频率下的通道噪声和零点两侧的极限。

The browser integrates over a 16-point Gauss–Legendre grid in the polar cosine and 32 azimuths. Symmetries reduce this to 128 evaluations. A 20-node Chebyshev expansion interpolates $\mathcal R/(G x^2)$ in $x^2$. The independent check uses six link endpoint phases, two eight-leg paths and a full 24 × 48 sky grid for both A and E. Separate optical and test-mass noise injections check 601 frequencies, with extra tests on both sides of common transfer zeros.

```sh
node tests/noise31-model.cjs
```
