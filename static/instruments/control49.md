# 无拖曳与姿态控制 / Drag-free and attitude control

[进入六自由度实验 / Open the six-axis experiment](https://iphysresearch.github.io/gwlab/instruments/?lab=free#detail49)

把外加偏航力矩调到零，比较偏心距为零与非零的情况，再将角度耦合系数从正数改为负数。观察检验质量相对位移、卫星偏航和光程变化。改变读出噪声只影响谱密度，时域曲线显示的是确定性响应。

Set the applied yaw torque to zero. Compare centred and off-centre thrust, then reverse the sign of the optical coupling. Follow the relative motion, yaw and optical path. Sensor noise changes the spectral densities. The time series contain the deterministic response only.

## 参考系与参数 / Frame and parameters

位置是航天器质心相对于理想自由落体参考的位移。三个小转角是绕主惯量轴的滚转、俯仰和偏航。微推进器的净平移推力偏离质心，产生附加力矩。独立的姿态控制力矩没有净推力。这里取对角惯量矩阵、理想连续比例微分控制、共用阻尼比和固定驱动方向。质量、惯量、残余偏心距、耦合与噪声量级均为演示假设。未模拟推进器分配、执行器饱和、传感器滤波、时延或轨道非惯性项。

The position is the displacement of the spacecraft centre of mass relative to an ideal free-fall reference. Roll, pitch and yaw are small rotations about principal axes. An offset in the resultant translational thrust generates an additional torque. Independent attitude torques exert no net force. The plant uses a diagonal inertia tensor, ideal continuous proportional–derivative feedback, a shared damping ratio and fixed drive directions. Mass, inertias, offset, couplings and noise levels are illustrative. The model omits allocation, saturation, sensor filters, delays and orbital frame effects.

| 参数 / Parameter | 取值 / Value |
|---|---|
| 质量 / Mass | $M=450\,\mathrm{kg}$ |
| 主惯量 / Principal inertias | $I=(155,165,180)\,\mathrm{kg\,m^2}$ |
| 扰动力 / External force | $\mathbf F=F_0(1,-0.5,0.30)$ |
| 扰动力矩 / External torque | $\boldsymbol\tau=\tau_0(0.35,-0.75,1)$ |
| 等效力臂 / Effective lever | $\mathbf r=l(-0.45,-1,0.35)$ |

偏心距滑块 $l$ 控制有符号力臂分量，并非向量范数。输入框中的频率单位为 mHz，计算使用 SI 单位。$x$ 轴与上方单轴无拖曳实验共用参数。平台设计参见 [Armano et al., LISA Pathfinder platform stability](https://arxiv.org/abs/1812.05491)。

The offset slider $l$ sets a signed component of the lever arm. Frequencies are entered in mHz and converted to SI units. The $x$ axis matches the single-axis experiment shown above. See [Armano et al., LISA Pathfinder platform stability](https://arxiv.org/abs/1812.05491) for the mission context.

## 六自由度动力学 / Six-axis dynamics

令 $s=i\,2\pi f$，$\omega_j=2\pi f_j$。平移与姿态环分别使用 $j=x,\theta$。对每个自由度令 $C_j=\omega_j^2+2\zeta\omega_js$，$D_j=s^2+C_j$。稳态以余弦驱动，物理量取复振幅乘 $e^{i2\pi ft}$ 的实部。

Let $s=i\,2\pi f$ and $\omega_j=2\pi f_j$. Each translation or angular axis uses $C_j=\omega_j^2+2\zeta\omega_js$ and $D_j=s^2+C_j$ for $j=x,\theta$. Under cosine forcing the time trace is the real part of the complex amplitude times $e^{i2\pi ft}$.

$$\mathbf x=\frac{\mathbf F}{M D_x},\qquad
\mathbf u=-M C_x\mathbf x,\qquad
\theta_i=\frac{\tau_i+(\mathbf r\times\mathbf u)_i}{I_iD_\theta}.$$

脉冲实验从静止开始，同时施加恒定外力与力矩 5 秒。之后只有反馈。四阶 Runge–Kutta 每 0.125 秒演化 12 个一阶状态，每 0.5 秒输出，覆盖 256 秒。稳态结果按两个完整周期等间隔采样。两种 CSV 均保留端点，513 行，单位依次为秒、米、弧度和米。做周期傅里叶变换时去掉重复端点。

The pulse starts from rest. Constant force and torque act for 5 s, followed by feedback alone. Fourth-order Runge–Kutta integrates 12 first-order states every 0.125 s and outputs a sample every 0.5 s over 256 s. The steady drive is sampled over two complete cycles. Both CSV files include endpoints, with 513 rows in seconds, metres, radians and metres. Drop the duplicate endpoint before a periodic Fourier transform.

## 光程与噪声 / Optical path and noise

假设偏航 $\theta_z$ 在视线方向引入一阶光程误差 $\delta L=c_{\rm TTL}\theta_z$。正负号随选取的光学坐标而定。完整的 MOSA 和检验质量耦合包含更多项，参见 [Wanner et al., 2024](https://arxiv.org/abs/2403.06526)。

A single signed coefficient converts yaw into a first-order path error $\delta L=c_{\rm TTL}\theta_z$. Its sign depends on the chosen coordinates. For additional movable optical subassembly and test-mass couplings, see [Wanner et al., 2024](https://arxiv.org/abs/2403.06526).

白噪声驱动采用四个相互独立的单位源，前三个分别对应三轴推力，每轴单边幅度谱密度为 $N_F$。最后一个对应偏航测角，幅度谱密度为 $N_\theta$。平移反馈会抵消部分推力扰动，作用于力臂的剩余力为 $s^2 N_F/D_x$。推进器实测背景参见 [Armano et al., 2019](https://doi.org/10.1103/PhysRevD.99.122003)。

Four independent unit white sources drive three thrust axes and one yaw sensor. Each thrust axis has one-sided amplitude spectral density $N_F$ and the yaw sensor has $N_\theta$. Translation feedback reduces each thrust error to $s^2N_F/D_x$ at the lever. [Armano et al., 2019](https://doi.org/10.1103/PhysRevD.99.122003) describes measured thruster noise.

$$H_{x,j}=\frac{\delta_{xj} N_F}{M D_x},\qquad
H_{\theta,j}=\frac{(\mathbf r\times\mathbf e_j)_z\,s^2N_F}{I_zD_\theta D_x},\qquad
H_{\theta,4}=-\frac{C_\theta}{D_\theta}N_\theta.$$

$$S_{\theta_z}^{1/2}=\sqrt{\sum_{j=1}^{4}|H_{\theta,j}|^2},\qquad
S_L^{1/2}=|c_{\rm TTL}| S_{\theta_z}^{1/2}.$$

同一推力源造成的位移和偏航共享相位信息，叠加到同一读出时应先复数相加，再合并独立源的功率。$z$ 轴推力对偏航没有贡献。平移寄生刚度给出的加速度只作诊断，不反馈至卫星。

Translation and yaw from the same thrust source retain a relative phase. Add them coherently within a readout before summing independent powers. A thrust error along $z$ produces no yaw. The parasitic acceleration from translational stiffness is diagnostic only.
