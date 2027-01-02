# MOSA · 光学读出 / Optical readout

[仪器台 / Workbench](./?lab=link#detail49) · [无拖曳 / Control](./control49.md) · [TDI](../tdi/instrument.html#chain49)

一个可移动光学组件包括望远镜、光学平台和带检验质量的引力参考传感器。每颗航天器有两个这样的组件，与两颗邻星分别双向收发。星间干涉仪读出远端光与本振的相位差。参考干涉仪通过同星光纤比较两台激光器。检验质量干涉仪将反射光与同星光纤参考光混频。在此符号约定下，TMI − RFI 消去共同的本地激光相位项，保留双程位移及差分读出噪声。图示只画一个组件，光路与光强均为示意。

Each movable optical subassembly comprises a telescope, an optical bench and a gravitational reference sensor with a test mass. Each spacecraft hosts two such assemblies with bidirectional links. Select ISI for the remote beat, RFI for the laser comparison via the backlink, or TMI for the double-pass local displacement. TMI and RFI use the same backlink beam. With the phase conventions used here, TMI − RFI retains double-pass displacement and differential readout noise while cancelling the shared local laser term. The diagram abstracts the optics on one assembly.

## 星间噪声预算 / Interspacecraft noise budget

Use the [far-field diffraction model](./METHODS.md) for received power P. For local oscillator power B, quantum efficiency η and field overlap γ, assume a balanced, lossless splitter and unit downstream throughput. R = η e λ/(hc), total DC photocurrent I = R(P+B), peak differential beat current A = 2Rγ√(PB). For ideal quadrature demodulation with independent white noise in the two RF sidebands,

    S_I,shot^½ = √(2 e I)
    S_x^½ = λ √2 / (2π A) × √(2 e I + i_read²)

电流噪声为单边幅度谱密度，读出项已合并两端口。预算中单向光程的散粒、电子学和姿态耦合噪声独立，按方差相加。控制频率处的角度噪声通过 TTL 系数转成光程。确定性角度扰动单独给出。静态离轴角改变接收光功率，与姿态抖动分开。没有模拟锁定丢失、杂散光和象限不平衡。

The readout ASD combines both output ports. Independent one-way shot, electronics and tilt-to-length noise powers add at the control probe frequency. A deterministic yaw response is separate from this ASD. Static mispointing changes received power. Loss of lock, stray light and quadrant imbalance are outside this model. The [TDI panel](../tdi/instrument.html#chain49) propagates correlated bench motions and delayed noise components separately. 3D brightness, displacement and rotation use bounded display gains.

## 参考资料 / References

- [Nam et al., Time-delay interferometry noise transfer functions](https://arxiv.org/abs/2211.02539) — measurement conventions and instrumental couplings.
- [LISA interferometry](https://arxiv.org/abs/0911.3175) — heterodyne readout.
- [LISA Definition Study Report](https://arxiv.org/abs/2402.07571) — architecture and mission design. Parameters here are adjustable teaching examples.
