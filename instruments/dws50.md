# MOSA · 差分波前传感 / Differential wavefront sensing

[进入光学实验 / Open optics](./?lab=link#lab50) · [光电读出 / Photoreceiver](./optical49.md) · [时变干涉组合 / Moving-arm TDI](../tdi/dynamic50.md)

## 先找零点 / Find the null

点击「同轴匹配」，让接收束和本振在探测面具有相同束腰。即使存在对称的象限间隙，差分读数也应为零。增大偏航，观察左右半面拍频相位之差。再次匹配后，同时改变横向偏心与离腰距离。此时倾角仍为零，弯曲波前也能引起非零读数。

Choose **Match beams**. A symmetric gap reduces power but preserves the angular null. Increase yaw to separate the left and right phases. Match again, then change both horizontal offset and distance from the waist. Even at zero tilt, sampling a curved wavefront off centre can bias the readout.

## 光场与几何 / Field and geometry

望远镜、光学平台和含检验质量的引力参考传感器组成这里展示的 MOSA。透镜和分束器位置仅示意光路。远端指向影响入射功率，面板的偏航、俯仰与偏心则在中继后的探测面定义。模型从指定的出射束腰传播，不反演望远镜像差。三维图中的光束宽度和偏角为放大显示。

The telescope, optical bench and gravitational reference sensor form the illustrated MOSA. The relay and splitter show routing. The remote pointing sets incident power, while tilt and decentring are specified at the receiver. Propagation starts at the post-relay waist. No telescope aberrations are inferred. Beam widths and tilts are exaggerated in the scene.

For wavelength $\lambda=1064\,\mathrm{nm}$, let $k=2\pi/\lambda$, $z_R=\pi w_0^2/\lambda$, $w=w_0\sqrt{1+(z/z_R)^2}$ and $C=z/(z^2+z_R^2)$. With transverse coordinate $\mathbf r$, offset $\mathbf d$ and tilt $\boldsymbol\theta$, the normalized envelope is

$$
E=\frac{\sqrt{2/\pi}}{w}\exp\left[-\frac{|\mathbf r-\mathbf d|^2}{w^2}+i k\left(\boldsymbol\theta\cdot\mathbf r+\frac{C}{2}|\mathbf r-\mathbf d|^2\right)-i\arctan(z/z_R)\right].
$$

本振腰半径为 0.4 mm，方形探测面边长 1.6 mm。扣除十字形死区后，以每个半轴 128 等分的复合 Simpson 积分计算四区复拍频。正视读出图，A 起自左上，顺时针排列。色标相位截到 ±1 rad，数值用未截断的复场计算。象限数字为各区积分相位，切换场幅时数字含义不变。

The local oscillator has a flat wavefront and 0.4 mm waist radius. Integrate $B_j=\int_j E E_{\rm LO}^*\,d^2r$ over a 1.6 mm square minus the cross gap. Composite Simpson quadrature uses 128 subdivisions per active half-axis. Starting at top left, sectors run clockwise. The phase colour scale clips at ±1 rad. Integrated phases use unclipped complex fields in both displays.

$$
D_x=\arg[(B_B+B_C)(B_A+B_D)^*],\qquad D_y=\arg[(B_A+B_B)(B_C+B_D)^*].
$$

## 噪声 / Noise

对积分核乘以 $ikx$ 或 $iky$ 得到固定光斑中心时的相位斜率。每个半面的散粒噪声按该区接收光和本振光的直流电流计算。电子学噪声输入是全探测器合并后的单边电流幅度谱密度，假设各区独立同分布，单区为输入的一半。两个半面的相位噪声平方相加，开根后除以对应差分角斜率的绝对值。基础读出面板的对比度在此视作额外的可见度损失。

Differentiate the integrand using $ikx$ or $iky$ at fixed centroid. Scale shot noise by each half's photocurrent. The electronics input is the one-sided current ASD of the full receiver. Independent equal quadrants each have half this ASD. For half-plane $H$, the phase ASD is $\sqrt{2S_{\rm shot,H}+S_{\rm elec}}/(I_{\rm beat}|\sum_{j\in H} B_j|)$ with full-receiver electronics PSD and peak beat current including additional contrast loss. Divide the quadrature sum of the two phase ASDs by the absolute local slope. This is a paraxial small-signal estimate. Aperture, gap and optical settings are illustrative.

[Hechenblaikner, differential wavefront sensing](https://arxiv.org/abs/1006.4179) · [Optical bench design](https://doi.org/10.1088/0264-9381/30/8/085006) · [Tilt-to-length coupling](https://arxiv.org/abs/2402.07571)
