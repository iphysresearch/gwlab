# 从复振幅到累计信噪比与联合定位 / From complex amplitudes to SNR and localization

[顺行轨道四年观测 / Four-year observation](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&years=4&day=1461&sky=marginal#mission45) · [复振幅库 / Amplitude bank](teuk45.md) · [多历元注入 / Multi-epoch injections](intrinsic45.md)

在同一历元将距离由 800 Mpc 调到 1600 Mpc。相位、频率与轨迹保持不变，波形振幅与理想信噪比减半，定位区域通常增大。改变方位角会改变瞬时叠加，独立谱线功率中的共同相位会抵消。天区方向与相对自旋轴的观测角分开设置，图中的相机只控制显示。按方向键或拖动演化图移动时间，Shift 加速，Home 和 End 跳到两端。对比波形中点按某一行进入该探测器。

Double the distance from 800 to 1600 Mpc. The strain and ideal SNR halve at fixed detector-frame masses and phase. Change the observer azimuth to see interference in the time trace. Each line's phase cancels from its averaged power. Sky coordinates, spin-frame viewing angles and camera rotation have distinct meanings. Drag the time track or use arrow keys with optional Shift. Home and End select the limits. Click a detector row in the waveform comparison to visit that constellation.

## 响应与积分 / Response and quadrature

For a fixed mass ratio and fixed dimensionless initial orbit, both detector-frame masses scale by $s$. The track is read at $t/s$, frequency scales by $1/s$, and complex amplitudes by $s(800\,\mathrm{Mpc}/D_L)$. The constellation clock remains at $t$. See [Teukolsky amplitudes and convergence](teuk45.md) and [Kerr evolution](emri42.md). Custom flux tracks use the envelope prescription. The 15-mode control restores the v4.4 forecast.

$$
\rho^2(t) = \sum_d q_d \int_0^t W_d(u)
\sum_{j\in J}\frac{|A_{dj}(u)|^2+|E_{dj}(u)|^2}
{S_{d,AE}(f_j)+R_d(f_j)S_{\rm conf}(f_j)}\,du .
$$

$A,E$ are peak complex phasors and the spectra are one-sided. We cancel the common TDI factor in signal and noise before division. Within a line the two polarizations interfere coherently. Between resolved frequencies the forecast neglects interference. Duty $q_d$ weights the power. The observing window $W_d$ splits TianQin’s scheduled gaps at exact quarter years. Each quarter uses 24 cells with two Gauss nodes each, including a new quadrature on a partial last cell. The [finite arm model](evolution41.md) uses independent constellation noise. Optional confusion noise is a stationary fit. Closely spaced signals, correlated foregrounds and waveform systematics can invalidate this approximation.

两质量按同一比例缩放，探测器仍使用真实观测历时。瞬时波形相干叠加复振幅，累计功率保留同一谱线内两种偏振的交叉项。每季度 24 段，每段取两个高斯点，天琴停机边界单独分段。未分辨谱线间的相干项、跨星座噪声相关和波形系统误差会影响精度。

## 天区积分 / Sky integration

The [sky likelihood](sky42.md) keeps one complex multiplier per polarization across every selected line and detector. In the internal quadrature convention the second column includes a factor of $i$, with nominal coefficients $(1,-i)$. Either condition on these coefficients or integrate their four real quadratures under independent standard normal priors. The map fixes the trajectory, uses an isotropic sky prior and injects zero noise. It has no mass or spin uncertainty. The separate [eight-parameter experiment](intrinsic45.md) uses noisy compressed data.

Each detector uses 64 or 256 time strata of equal integrated power. At each epoch order lines by frequency, partition their received power into 12 or 24 equal strata and use a deterministic shifted sample in each. The total SNR weight is exact for the selected bank. Angular structure is approximate. Increasing the number of strata also refines the frequency rule. The map replaces the older local Fisher ellipse for this mode.

天区以立体角均匀先验进行零噪声预测，轨道固定，可对两个复增益的四个实分量边缘化。每座星座先按累计功率分为 64 或 256 个时间层，每层再按接收功率对频率分 12 或 24 层。功率守恒并不保证面积收敛。下表仅列出三组四年样例的 90% 边缘化天区，质量、自旋联合推断另用独立模拟数据。

| 轨道 / Track | θ | φ | s | 前景年限 / Foreground years | 64 × 12 (deg²) | 256 × 24 (deg²) |
|---|---:|---:|---:|---:|---:|---:|
| 01 | 57° | 0° | 1 | 0 | 1.2785 | 1.2632 |
| 02 | 35° | 33° | 1.5 | 4 | 229.65 | 226.05 |
| 03 | 115° | 224° | 1 | 0 | 15.727 | 15.450 |

These runs use default duty and gaps, 800 Mpc and a 0.3% selection threshold. Increasing the time integration from 24 to 96 cells per quarter changed SNR by at most $4.71\times10^{-8}$ relative. Restoring all modes in the finite bank changed SNR by at most $1.26\times10^{-6}$ in these tests. The inner track retained all 800 candidates. The screening threshold and these sample differences provide no global bound. See [mode summation](https://arxiv.org/abs/2102.02713), [rapid EMRI waveforms](https://arxiv.org/abs/2008.06071), [second-generation TDI](https://arxiv.org/abs/2212.05967), [the A/E response convention](FORECAST.md) and [the independent angular checks](teuk45.md).
