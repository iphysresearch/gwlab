# Kerr 极端质量比旋近的复振幅 / Complex amplitudes for Kerr inspirals

> v4.5 默认采用[自适应长期预测](mission45.md)。本文的固定 15 条包络预测保留为对照。
> [Adaptive forecasts](mission45.md) are the default in v4.5. The fixed 15-mode forecast remains available as a control.

[内侧顺行 / Inner prograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&amp=teuk&day=775.25#spectrum44) · [外侧顺行 / Outer prograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=outer&amp=teuk&day=775.25#spectrum44) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=retro&amp=teuk&day=775.25#spectrum44) · [轨道与相位 / Orbits and phases](emri42.md) · [星座响应 / Detector response](FORECAST.md)

先选一条参考轨道，暂停播放，比较同一时窗内保留的谱线和完整振幅表。切换星座后，太极、LISA 和天琴各自的臂长与方向会改变残差。即使选用全表，仍有离线截断和轨道模型误差。页面中的长期信噪比与天区预测另用近似谱线功率计算。

Pick a reference orbit and pause. Compare the retained lines with the full browser table in the same time window. Change constellation to see how the arm length and orientation affect the residual. Even the full table has offline truncation and orbital modeling errors. The long-term SNR and sky forecasts separately use approximate line powers.

## 数据覆盖范围 / Coverage

在三条四年参考轨道上，使用 [Z. Nasipak 的 pybhpt](https://doi.org/10.5281/zenodo.18317623) 1.1.1 离线求解自旋权 $-2$ 的 Teukolsky 方程。只插值同一条轨道随时间变化的振幅。改变初始轨道参数后，页面切换为近似包络。这些模拟不适用于相干搜索或精密参数测量。

We solve the spin-weight $-2$ Teukolsky equation offline with [pybhpt](https://github.com/znasipak/pybhpt) 1.1.1. The interpolation domain is time along each of three four-year reference inspirals. Other initial conditions use the approximate envelope. These simulations are unsuitable as precision parameter-estimation or coherent search templates.

|轨道 / Orbit|$(a/M,p_0/M,e_0,x_{I0})$|候选组 / Eligible groups|浏览器全表 / Stored|过零或近零剔除 / Masked pairs|
|---|---|---:|---:|---:|
|内侧顺行 / Inner|$(0.7,13,0.25,0.70)$|13,240|800|105|
|外侧顺行 / Outer|$(0.9,15,0.15,0.85)$|13,314|480|31|
|逆行 / Retrograde|$(0.5,16,0.20,-0.70)$|13,270|720|75|

探测器系质量 $M=10^6 M_\odot$、$\mu=10 M_\odot$，光度距离 $D_L=800\,\mathrm{Mpc}$。观察方向相对黑洞自旋轴的极角为 $57^\circ$，方位角为零。与轨道的倾角参数 $x_I$ 分开处理。黄道经纬度 $(72^\circ,-21^\circ)$，偏振角 $\psi=30^\circ$。使用 v4.3 高阶绝热参考轨道，未计入后绝热修正、瞬态共振跳变或俯冲。

The detector-frame masses are $M=10^6 M_\odot$ and $\mu=10 M_\odot$ at luminosity distance $D_L=800\,\mathrm{Mpc}$. The observer sits at polar angle $57^\circ$ from the black-hole spin axis and azimuth zero, independently of the orbital inclination $x_I$. The ecliptic sky position is $(72^\circ,-21^\circ)$ with polarization angle $\psi=30^\circ$. The highest v4.3 adiabatic flux track omits post-adiabatic corrections, transient resonance jumps and plunge.

## 从曲率到两种偏振 / From curvature to polarizations

按 [Hughes 等，式 4.1–4.5](https://arxiv.org/abs/2102.02713) 的绝热构造，取初始径向、极向和方位角为零。令 $\hat\omega=M\omega$，$G=c=1$。每个正频率三元组 $(m,k,n)$ 有相反符号的配对。两者都实际求解，分别在同一频率内对 $\ell$ 作复数求和。

Following [Hughes et al., Eqs. 4.1–4.5](https://arxiv.org/abs/2102.02713), set the three initial angles to zero and write $\hat\omega=M\omega$ in $G=c=1$ units. For each positive-frequency triple $(m,k,n)$ solve both it and its negative independently, then sum coherently over $\ell$ for each sign.

$$
\Phi=m\Phi_\phi+k\Phi_\theta+n\Phi_r,\quad
\Phi_j=\int_0^t\Omega_j(t')\,dt',\quad \omega=\dot\Phi.
$$

$$
P=-\frac{2\mu}{D_L\hat\omega^2}
 \sum_{\ell} Z^{\infty}_{\ell mkn}\,
 {}_{-2}S_{\ell m}(57^\circ\,;\,a\omega),\qquad
N=P_{-m,-k,-n}.
$$

$$
h_+-i h_\times=P e^{-i\Phi}+N e^{i\Phi},\quad
C_+=P^*+N,\quad C_\times=i(N-P^*),\qquad
h_j=\operatorname{Re}(C_j e^{i\Phi}).
$$

无穷远复振幅 $Z^\infty$ 取自 pybhpt 的 Up 解。角函数使用球谐展开至 $j=24$。投影时 $\mathbf p=\mathbf N\cos\psi+\mathbf E\sin\psi$，$\mathbf q=\mathbf E\cos\psi-\mathbf N\sin\psi$，其中 $\mathbf N,\mathbf E$ 是天球北向、东向。$\mathbf p\times\mathbf q$ 指向传播方向。振幅已含观察角和散射相位，不能再次乘倾角因子，也不叠加旧包络的 $120^\circ$ 初相。

The upgoing solution gives $Z^\infty$. The spheroidal angular function uses a spherical expansion through $j=24$. In the sky basis above, $\mathbf N$ and $\mathbf E$ are local north and east. The cross product $\mathbf p\times\mathbf q$ points along propagation. The amplitudes already include viewing geometry and scattering phases. No second inclination factor or legacy $120^\circ$ carrier offset is applied.

## 两级截断 / Two selection stages

1. **离线**　$2\le\ell\le10$，$|m|\le\ell$，$|k|\le15$，$|n|\le20$。在归一化时间 $u=2t/(1461\,\mathrm{d})-1$ 上用 257 点及切比雪夫导数界 $|T'_j|\le j^2$ 筛除不能确保全程 $\hat\omega>10^{-5}$ 的正频候选。每条轨道取九个切比雪夫极值节点，按各组应变功率占比与 $\omega^6$ 加权功率占比之和的跨节点最大值排序，保留主频和表列数量的谱线。实部、虚部分别拟合八次多项式，系数用单精度存储。
2. **交互**　全表中再次筛选。以 17 个历元的应变和 $|f|^3$ 加权应变分别控制舍弃项的平方和，取保留集合的并集。固定索引避免播放时谱线突跳。$|f|^3$ 取自刚性等臂二代 TDI 的低频标度，实际投影保留有限臂长响应。容差只衡量表内截断，不能保证每个采样点的相对误差，特别是在响应零点附近。

1. **Offline.** Use $(\ell_{\max},|k|_{\max},|n|_{\max})=(10,15,20)$ and $|m|\le\ell$. Certify $\hat\omega>10^{-5}$ over the fitted track using 257 points and the Chebyshev derivative bound above. Rank groups by the largest sum of their fractional strain power and fractional $\omega^6$-weighted power across nine Chebyshev extrema. Always retain the carrier. Store degree-eight real and imaginary coefficients separately in binary32.
2. **Interactive.** Apply another cut inside the table using both strain and $|f|^3$-weighted strain quadrature norms. The union across 17 epochs avoids switching lines during playback. The weighting follows the low-frequency scaling of equal-arm second-generation TDI. The projection uses the finite-arm transfer function. The tolerance concerns truncation inside this table and cannot bound every sample near a response null.

## 数值核验 / Numerical checks

每条轨道用 13 个历元检验，其中 4 个留出点在全程的 11.3%、41.0%、77.4%、95.9%。用 Python 对带正负号的原始模式与六条单向链路独立求和，逐星座比较 $A,E$，不加停机掩码。定义 $\epsilon=\sqrt{\sum_t(\Delta A^2+\Delta E^2)/\sum_t(A_\mathrm{ref}^2+E_\mathrm{ref}^2)}$。下表列出每条轨道上三座星座中最大的 $\epsilon$。首列检验插值、存储与投影，后两列分别反映浏览器容量和求解范围的影响。

Each orbit has 13 test dates including four held out at 11.3%, 41.0%, 77.4% and 95.9% of the track. An independent Python calculation sums the signed modes and six one-way links without duty masks. Entries are the largest paired-channel relative norm $\epsilon$ among the three detectors. The first column tests interpolation, storage and projection. The other columns test the browser capacity and the solver cutoff.

|轨道 / Orbit|全表与同组直算 / Same groups|全表与所有候选 / All eligible|两种求解范围 / $(8,12,16)$ vs $(10,15,20)$|
|---|---:|---:|---:|
|内侧 / Inner|$1.4523\times10^{-7}$|0.5275%|1.6858%|
|外侧 / Outer|$2.3058\times10^{-8}$|0.2580%|1.0487%|
|逆行 / Retrograde|$3.1761\times10^{-8}$|0.4199%|1.7779%|

另外对 312 个带符号模式将采样数从 256 增至 512，重新求角函数并对照无穷远能流 $|Z^\infty|^2/(4\pi\hat\omega^2)$。另做圆赤道弱场极限测试。有限截断间的差值只能表明数值敏感性，不能给出无限模式极限的精度或多年相位的物理误差。近零频筛选中未求解的部分没有误差上界。

For 312 signed modes we doubled the sample count from 256 to 512, recomputed the angular functions with a separate eigensolver and checked the infinity flux against pybhpt. A weak-field circular equatorial check fixes normalization and handedness. These checks share the same radial solver. The differences between finite cutoffs measure sensitivity only. They cannot certify infinite-mode accuracy, multi-year phase fidelity or the error from unresolved near-zero frequencies.

**来源 / Sources**　[Hughes et al. 2021](https://arxiv.org/abs/2102.02713) · [Nasipak 2026](https://doi.org/10.1103/7zkx-vbg9) · [pybhpt](https://doi.org/10.5281/zenodo.18317623) · [Rigid adiabatic response](https://arxiv.org/abs/gr-qc/0311069)
