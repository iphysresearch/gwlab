# 无拖曳闭环与微推进器分配 / Drag-free control and thrust allocation

[进入控制实验 / Open the controls](https://iphysresearch.github.io/gwlab/instruments/?lab=free#lab50) · [六轴连续基线 / Continuous reference](./control49.md) · [TDI](https://iphysresearch.github.io/gwlab/tdi/instrument.html#chain49)

选择“低推力工况”，观察推力请求超过上限时的橙色区间。将时间游标移到 20 s，比较每个喷口的指令白线与实际推力色条。再单独增加上限、缩短指令时延。该预设只更改推进器设置，保留已有的控制增益和扰动。

Choose **Low thrust** to examine the amber saturation intervals. Scrub to 20 s and compare each white command tick with the actual thrust bar. Increase the limit, then shorten the delay separately. The preset preserves the gains and disturbance amplitudes already on the bench.

## 六轴动力学 / Six-axis dynamics

坐标依次为航天器相对理想自由落体参考的三轴位移及滚转、俯仰、偏航小角度。质量 450 kg，主惯量为 155、165、180 kg m²。外力方向按 $(1,-0.5,0.3)$，外力矩按 $(0.35,-0.75,1)$ 乘以仪器台给出的 X 力及偏航力矩幅值。脉冲从 0 开始，在所选时长结束时归零。以 10 Hz 采样平移与姿态，初始静止。相位零点正弦解和之前的连续反馈对照见[基础模型](./control49.md)。

Three positions of the spacecraft relative to an ideal free-fall reference precede small roll, pitch and yaw angles. A rectangular pulse starts at rest and switches off at the selected duration. The force vector scales with the X amplitude and the torque vector with the yaw amplitude. The [baseline](./control49.md) defines directions, mass and inertia. Each axis uses sampled proportional–derivative feedback with exact position and velocity readout. The translational and rotational loops use their respective natural frequencies and a common damping ratio.

$$D=\mathrm{diag}(450,450,450,155,165,180),\qquad u_i[n]=-D_{ii}(\omega_i^2 q_i[n]+2\zeta\omega_i\dot q_i[n]),\quad \omega_i=2\pi f_i.$$

## 推力分配 / Allocation

沿 X 方向的喷口 1、2 分别位于 $+a\,\hat y$ 和 $-a\,\hat y$，$a=0.4$ m。每处一对喷口产生正、负方向推力。沿 Y、Z 的喷口位置按轴循环置换。X 力与偏航力矩共用四路喷口，Y 对应滚转，Z 对应俯仰。各组求解独立的约束最小二乘分配问题。

Two opposing, one-sided jets sit at each of six ideal mounts. The X jets at offsets ±a along Y supply X force and yaw torque. Cyclic permutation gives Y with roll, Z with pitch. For the X group,

$$F_x=g_1+g_2,\qquad N_z=a(g_2-g_1),\qquad g_{1,2}^{*}=(u_x\mp u_{\rm yaw}/a)/2.$$

取 $g_i=\mathrm{clip}(g_i^*,-F_{\max},F_{\max})$，再分为 $\max(g_i,0)$ 与 $\max(-g_i,0)$ 两路非负推力。按力与力矩除以 $a$ 的误差平方和最小化时，分配矩阵两列正交、等长，上述投影是该对称布局的精确解。饱和按任一未裁剪请求超限计时，步长 0.1 s。它与推力经过滞后后实际达到上限是两个概念。

Clip each signed value to ±the per-jet limit, then split the sign into two positive-only commands. In coordinates $(F_x,N_z/a)$ the two columns are orthogonal and equal in norm. Clipping solves the bounded least-squares problem for this symmetric geometry. Saturation time counts 0.1 s intervals in which any raw demand exceeded the limit. Physical thrust can lag the clipped command.

未补偿的公共偏心距 $\delta r=l(-0.45,-1,0.35)$ 会引入附加力矩 $\delta r\times F$。姿态反馈会响应此项。控制分配仅使用标称对称位置。偏心项仅作用在实际喷口推力上。

The nominal allocator assumes centred geometry. An uncompensated common offset adds $\delta r\times F$ to the moment of the actual jet forces. It is observed through attitude feedback.

## 时延与执行器动力学 / Delay and actuator dynamics

以 $h=0.1$ s 为控制周期，命令经过整数个周期时延后零阶保持。每路喷口服从一阶惯性方程 $\tau\dot p=c-p$。在一个采样周期内，驱动命令 $c$ 不变，$p_0$ 为周期开始的推力。计算下列冲量与位移积分，通过线性力矩映射后用各轴质量或惯量归一化，外扰另作常量积分。

The controller uses a 0.1 s period with an integer-sample delay. For a delayed held command $c$, initial thrust $p_0$, and lag $\tau$, exact integration gives the following impulse and first position integral. Apply the linear force and torque map, scale by the corresponding masses or inertias and include the constant external pulse. The dashed comparator uses the same sampled loop with unlimited thrust, zero delay and immediate actuation.

$$B=\tau(1-e^{-h/\tau}),\quad \int_0^h p(t)\,dt=ch+(p_0-c)B,\quad \int_0^h(h-t)p(t)\,dt=ch^2/2+(p_0-c)\tau(h-B).$$

每 0.5 s 导出一行，共 513 行。数据包含位置、转角、偏航耦合光程、当前指令是否超限、各喷口未限幅的请求、已限幅未延迟的指令及实际推力。TTL 使用有符号偏航耦合系数乘偏航角。三维图的质量相对航天器位移与这里的 X 坐标符号相反。

The CSV contains 513 samples at 0.5 s spacing. It lists position, angles, signed yaw-to-length displacement, clipping flags, raw per-jet requests, commands before delay and physical thrust in SI units. The test mass relative to the spacecraft in 3D has the opposite sign to the spacecraft coordinate X.

## 频域和噪声边界 / Frequency response and noise limits

时域脉冲响应包含执行器限幅。频域噪声和 TDI 输入在零偏置、未饱和工作点线性化。采用 $e^{i\omega t}$ 约定，零阶保持和执行器基带响应及每轴闭环分母为

$$G(\omega)=\frac{\sin(\omega h/2)}{\omega h/2}\frac{e^{-i\omega(d+h/2)}}{1+i\omega\tau},\qquad D_i(\omega)=-\omega^2+G(\omega)(\omega_i^2+2i\zeta\omega_i\omega).$$

平移及转动分别求解开环增益为 1 的交叉频率。相位裕度取二者较小值。负值提示可能失稳，稳态谱估计不适用。白色推力噪声在执行器之后注入，偏航读出噪声在控制器之前注入，保留平移与转角之间的复相位关系。推力上限和脉宽只影响时域实验。小信号相位裕度不构成非线性或精确采样系统的稳定性认证。

The small-signal model uses the baseband hold, a pure delay $d$ and a first-order actuator. The minimum phase margin is estimated at the two unity-gain crossovers. Force noise enters after actuation. Yaw readout noise enters before the controller. Complex phases preserve correlation between translation and rotation. The pulse duration and thrust limit only affect the time-domain experiment. Baseband calculations omit aliases and clipping. A nonpositive margin warns of instability and invalidates a steady-state noise interpretation. This approximation does not certify nonlinear or sampled-data stability.

## 来源与适用范围 / Sources and scope

采用理想刚体和可调微推力余量。未包含真实平台几何、推进器偏置、死区、喷气羽流、敏感器滤波、轨道非惯性项或在轨辨识。喷口数量、安装位置、频率、时间常数和控制增益是教学假设。引用文献用于控制架构、动力学标定与约束分配方法。

The model uses illustrative thrust headroom, geometry and loop settings. It omits steady thrust bias, deadbands, plume effects, sensor filtering, orbital frame forces and flight calibration. The following references motivate the architecture and methods.

- [LISA dynamics and closed-loop simulation](https://arxiv.org/abs/2306.17262) — dynamics and control in the interferometer.
- [LISA Pathfinder platform stability](https://arxiv.org/abs/1812.05491) — free-fall and attitude performance.
- [LISA Pathfinder system identification](https://arxiv.org/abs/1806.08581) — dynamical calibration and relative timing.
- [Johansen & Fossen, Control allocation — A survey](https://www.sciencedirect.com/science/article/pii/S0005109813000368) — constraints and allocation methods.
