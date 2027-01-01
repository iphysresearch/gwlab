# GWLab v4.8 探测仪器 / Detector instruments

[星间光链路 / Optical link](https://iphysresearch.github.io/gwlab/instruments/?lab=link) · [无拖曳 / Drag-free control](https://iphysresearch.github.io/gwlab/instruments/?lab=free) · [臂腔 / Arm cavity](https://iphysresearch.github.io/gwlab/instruments/?lab=cavity)

## 光链路 / Laser link

圆孔均匀照明，波长 1064 nm。两端望远镜直径相同。单向接收功率按远场衍射积分，接收口径远小于光斑。发射效率与接收效率合并为可调的总效率。每条臂有两个传播方向。动画将角度放大，右上光斑的强度压缩后显示，横轴为有符号的角度偏差。光链路的出射功率、效率与指向偏差是实验参数。实际设计会受到截断高斯光束、像差和指向抖动影响。

The link assumes a uniform circular aperture at 1064 nm, equal aperture diameters and a small receiver compared to the distant spot. The plotted quantity is power in one direction. Both ends transmit and receive. Spot intensity is compressed for display. Efficiency and launch power are adjustable examples. Jitter, Gaussian truncation and aberrations are omitted.

$$P_r=\eta P_t\left(\frac{\pi D^2}{4\lambda L}\right)^2\left[\frac{2J_1(u)}{u}\right]^2,\qquad u=\frac{\pi D\theta}{\lambda}.$$

[LISA Definition Study](https://arxiv.org/abs/2402.07571) · [NIST DLMF, §10.2](https://dlmf.nist.gov/10.2)

## 检验质量 / Test mass

以检验质量为参考，航天器相对自由落体参考的闭环位移满足二阶阻尼系统，横轴是外力的正弦驱动频率。以等效刚度乘以相对位移得到寄生加速度幅值，忽略反作用。450 kg 航天器质量与控制器极点均为演示设置。没有包含完整航天器姿态、读出噪声、时延和执行器模型。

The single-axis feedback example shows displacement of the spacecraft relative to the free-fall reference. Parasitic stiffness is a diagnostic, with no backreaction. Mass and loop parameters are illustrative. Noise, latency, attitude and thruster saturation are omitted.

$$|x|=\frac{F/M}{\sqrt{(\omega_0^2-\omega^2)^2+(2\zeta\omega_0\omega)^2}},\quad |a|=|\kappa x|.$$

[LISA Pathfinder dynamics](https://arxiv.org/abs/1806.08581) · [Drag-free control](https://doi.org/10.1088/0264-9381/22/10/002)

## 光学腔 / Optical cavity

单臂共振腔采用 Advanced LIGO 的代表性臂长与精细度。归一化调制以延迟场逐次叠加得到。仅表示单臂光场对输入调制的响应，不可将半功率频率用作全干涉仪的校准带宽。

The normalized field transfer sums repeated round trips. The model represents input modulation in a single resonant cavity. The coupled response with signal recycling has a different bandwidth.

$$T=2L/c,\quad H(f)=\frac{1-r}{1-r e^{-2\pi i f T}},\qquad f_{1/2}=\frac{1}{2\mathcal F T}.$$

[Advanced LIGO](https://arxiv.org/abs/1411.4547) · [Interferometer Techniques](https://dcc.ligo.org/public/0122/P1500233/001/Interferometer_Techniques.pdf)
