# 辐射反作用与相位 / Radiation reaction and orbital phase

[内侧顺行 / Inner](https://iphysresearch.github.io/gwlab/network/flux47.html?track=inner&day=1461) · [外侧顺行 / Outer](https://iphysresearch.github.io/gwlab/network/flux47.html?track=outer&day=1461) · [逆行 / Retrograde](https://iphysresearch.github.io/gwlab/network/flux47.html?track=retro&day=1461) · [整周混叠 / Cycle aliases](https://iphysresearch.github.io/gwlab/network/aliases47.html)

## 读图 / Reading the comparison

内侧顺行的两次计算都把自旋从 0.70 改成 0.72，初始轨道根数和探测器系质量相同。橙色指针沿用[固定轨道模型](teuk46.md)的轨道演化，只在原来的每一个轨道位置重算测地线频率。青色指针还在新自旋下重算辐射通量，随之更新半通径、偏心率和倾角。看图时把滑块从零移至四年，比较累计周数差与表盘上的短弧。

Both inner prograde calculations change the spin from 0.70 to 0.72, with identical initial orbital elements and detector-frame masses. Amber follows the [fixed trajectory](teuk46.md), updating the frequencies along the old path. Teal also updates the fluxes at the new spin and solves for the resulting secular evolution of the semi-latus rectum, eccentricity and inclination. Move the slider from zero to four years. Compare the accumulated difference with the short arc on the dial.

表盘追踪正频载波 $2|f_\varphi|$，顺时针增加。两路使用相同的相位零点。以 $\Phi_\varphi$ 表示从观测起点累计的方位相位，$C=|\Phi_\varphi|/\pi$ 是连续累计的载波周数。令 $\Delta C=C_\mathrm{updated}-C_\mathrm{fixed}$，短弧仅表示 $\Delta C-\lfloor\Delta C+1/2\rfloor$。例如 $-137.53937$ 周在表盘上与 $+0.46063$ 周重合。单次相位测量会漏掉整周信息。

The dial advances clockwise with the positive carrier $2|f_\varphi|$. Both clocks start at zero. The accumulated carrier count is $C=|\Phi_\varphi|/\pi$, with $\Phi_\varphi$ the integrated azimuthal phase. The short arc retains only the remainder in $[-0.5,0.5)$ after removing the nearest integer. For example, −137.53937 and +0.46063 cycles coincide on this dial. A single phase measurement loses the integer offset.

## 基准质量下的四年对比 / Four years at the reference masses

$M=10^6\,M_\odot$, $\mu=10\,M_\odot$, $T=1461$ d. $x_I$ is the signed inclination cosine. A negative sign denotes a retrograde orbit.

|初值 $(p/M,e,x_I)$ / Initial elements|自旋 / Spin|自洽周数 / Updated|固定轨道周数 / Fixed|相差 / Difference|截断差 / Higher − lower|
|---|---|---:|---:|---:|---:|
|13, 0.25, 0.7|0.70 → 0.72|179664.538325|179802.077695|-137.539370|+0.041264|
|15, 0.15, 0.85|0.90 → 0.88|142091.804049|142059.940532|+31.863517|+0.002265|
|16, 0.2, -0.7|0.50 → 0.52|128068.311040|128036.238337|+32.072703|+0.002750|

内侧顺行轨道还用 (11, 16, 22) 独立加密了一次。相对表内高截断的四年载波增量为 +0.001029 周。页面仍采用三条参考轨道统一的高截断 (10, 15, 20)。

A further run of the inner prograde track at (11, 16, 22) shifts its four-year carrier by +0.001029 cycles relative to the higher cutoff in the table. The interactive clock uses the same (10, 15, 20) limits on all three tracks.

## 计算与质量缩放 / Dynamics and mass scaling

依据 [Hughes et al. (2021)](https://arxiv.org/abs/2102.02713) 的绝热多谐波框架，对明示的三组新自旋分别求解长期轨道。使用 [pybhpt 1.1.1](https://doi.org/10.5281/zenodo.18317623) 计算[无穷远及视界通量](https://pybhpt.readthedocs.io/en/latest/pybhpt.flux.html)，并用[轨道雅可比矩阵](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html)转换为轨道变化率。无量纲时间 $\tau=t c^3/(G M)$，轨道根数 $y=(p/M,e,x_I)$，质量比 $q=\mu/M$。采用库的无量纲单位，对单位质量比的通量归一化后有

$$
\frac{dy}{d\tau}=-q\frac{\partial y}{\partial(E,L_z,Q)}(\mathcal F_{\infty}+\mathcal F_H),\qquad
\frac{d\Phi_j}{d\tau}=M\Omega_j(y,\chi).
$$

Following the adiabatic construction of [Hughes et al.](https://arxiv.org/abs/2102.02713), each spin gets its own orbit. [pybhpt](https://pybhpt.readthedocs.io/en/latest/pybhpt.flux.html) provides the infinity and horizon fluxes, including the sign of the horizon term. The [geodesic Jacobian](https://pybhpt.readthedocs.io/en/latest/pybhpt.geo.html) maps the specific orbital constants to orbital elements. Spin stays fixed within each run. At nine Chebyshev–Lobatto time nodes the secular rates and frequencies are reevaluated until the maximum absolute collocation residual of the orbital elements is below $10^{-10}$.

对每组新自旋，求解九个 Chebyshev–Lobatto 时间节点上的通量、根数与三条基频，迭代至根数配点方程最大绝对残差小于 $10^{-10}$。自旋在一次演化中保持不变。比较两组通量截断 $(\ell_{\max},|k|_{\max},|n|_{\max})$，分别为 $(8,12,16)$ 与 $(10,15,20)$。每个 $\ell$ 取 $|m|\le\ell$。按共轭成对求和，排除 $|M\omega_{mkn}|<10^{-5}$ 的近零频率项，以避免径向方程外边界数值问题。高低截断之差衡量模式敏感性，不能当作绝对误差上界。

We solve twice, with mode limits $(8,12,16)$ and $(10,15,20)$ in $\ell, |k|, |n|$, retaining $|m|\le\ell$. Conjugate pairs are combined. The radial solver excludes $|M\omega_{mkn}|<10^{-5}$ near zero frequency to avoid unstable outer boundary conditions. The cutoff difference tests mode sensitivity. It gives no absolute error bound.

设 $s=M/(10^6 M_\odot)$，$r=q/10^{-5}$，则参考时间为 $t'=tr/s$。同一自旋的根数取自基准解的 $t'$，频率除以 $s$，累计相位除以 $r$。这是绝热一阶质量缩放，仅使用表内时段。选择不同质量比时，参考波形链接返回相同轨道阶段的基准质量示例。

Set $s=M/(10^6 M_\odot)$ and $r=q/10^{-5}$. Read the reference elements at $t'=tr/s$, divide frequencies by $s$ and accumulated phases by $r$. This leading-order adiabatic scaling stays inside the tabulated span. For a changed mass ratio, the waveform link opens the reference masses at the equivalent orbital stage.

## 离网复核与限制 / Off-grid checks and limitations

对每条基准质量轨道，在第 119.5、682.1 和 1325.9 天分别用 512 点测地线重算正频通量。生成时采用 256 点及字典序半空间。复核时按正频选取共轭对，分别求和视界与无穷远通量，反向检查 $E,L_z,Q$ 的平衡。全部九次检验中，最大的逐分量相对平衡残差为 $6.07\times10^{-8}$。把实时重算的变化率与表内变化率对比，最大逐分量相对差异为 $1.86\times10^{-7}$ 以内。另在同一演化路径上直接计算测地线基频，用 96 点 Gauss–Legendre 求积与表内积分做比较。三组轨道各取八个历元，最大相位差为 $6.33\times10^{-4}$ rad。

Off-grid checks use days 119.5, 682.1 and 1325.9 on each track. The production sum uses 256-point geodesics and one lexicographic half of mode space. The check uses 512 points, sums positive frequencies and keeps the two flux boundaries separate. Over all nine checks the maximum componentwise relative balance residual is $6.07\times10^{-8}$. Componentwise fractional rate differences stay below $1.86\times10^{-7}$. A separate 96-point Gauss–Legendre integral of geodesic frequencies along the same paths differs from the table by at most $6.33\times10^{-4}$ rad across eight epochs per trajectory.

额外对照前端两套相位钟。用 72 点求积重算四种质量组合、三组轨道和八个历元的相位，共 96 次对照。三条累计相位最大绝对差为 0.00157 rad，两路载波周数差的最大绝对偏差为 0.0000452 周。

An additional 72-point quadrature checks both browser clocks across 96 combinations of four mass settings, three tracks and eight epochs. The largest discrepancies are 0.00157 rad in a fundamental phase and 0.0000452 cycles in the difference between the carriers.

仅计算一阶绝热平均演化，未包含瞬时共振跃迁、保守自力和二阶耗散自力。计算检验共用 pybhpt，不能验证微扰理论自身的物理误差。橙色参考轨道上预制的波形振幅仍与该轨道绑定。青色轨道只提供轨道根数、频率和相位，未把旧振幅接到新轨道，也没有用它生成探测器响应或联合后验。

This calculation omits transient resonance jumps, conservative self-force and second-order dissipative self-force. Checks share the pybhpt solver, leaving systematic physical errors untested. The existing waveform amplitudes belong to the amber trajectory. The teal trajectory supplies orbital elements, frequencies and phases only. It does not generate a new detector response or posterior.
