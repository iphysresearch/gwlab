# 从波源到星座 / From source to constellation

> v4.5 默认采用[自适应长期预测](mission45.md)。本文的固定 15 条包络预测保留为对照。
> [Adaptive forecasts](mission45.md) are the default in v4.5. The fixed 15-mode forecast remains available as a control.

## v4.4 · 瞬时波形和长期预测 / Instantaneous waveforms and forecasts

三条参考轨道默认使用 [Teukolsky 复振幅](teuk44.md)。自定义轨道使用自适应包络。[谐波选择和残差](wave44.md)只作用于瞬时波形。下文的 15 线模型仍用于长期 SNR 和天区预测，并可在振幅菜单中复现。[轨道与天区联合推断](intrinsic44.md)采用独立的短时模拟数据。

The reference tracks now use [complex Teukolsky amplitudes](teuk44.md) by default. Custom orbits use adaptive envelopes. [Harmonic selection](wave44.md) affects instantaneous waveforms. The 15-line model below remains available in the amplitude menu and drives long-term SNR and localization. [Orbit and sky inference](intrinsic44.md) uses separate short simulated observations.

[开始漫游 / Start](https://iphysresearch.github.io/gwlab/network/voyage41.html) · [模型 / Tracks](evolution41.md) · [定位 / Localization](sky42.md) · [轨道 / Orbits](METHODS.md)

## v4.3 · 相位检验和联合响应 / Phase checks and network response

打开[内侧顺行轨道](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=inner&day=1461&compare=1)，点击“查看偏差曲线”。上方保留带符号的累计周数差，下方对数纵轴表示绝对差。选择 02 或 03，保持相同观测时刻，比较高自旋和逆行案例。谐波截断差只能反映数值敏感性。[通量与适用范围](emri42.md)

点击“星座对比”可同时观察三套仪器在相同时间偏移、相同纵轴下的 A、E 通道。空白段表示没有样本。点击星座切换相机和单星座读数。连续六维后验与天球共用同一条演化轨道。导出的 JSON 含归一化权重、相位差和当前启用的对比波形。[留出注入检验](sky42.md)

Select **Plot drift** to compare signed cycle differences with the logarithmic plot of their magnitudes. Tracks 01–03 use independently evolved flux cutoffs. The two prograde tracks and one retrograde track have different initial elements. They do not isolate the effect of changing one parameter.

**Compare** draws all three pairs of A/E traces on identical scales. A missing trace marks an observing gap. Select a constellation to move the camera. Switch off **Compare** for its individual readout. The continuous sky samples, orbit, traces and combined SNR follow one time cursor. JSON exports carry weights, cycle differences and the selected traces.

## 轨道与相位 / Orbit and phase

1. [自定义倾斜偏心轨道](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=775.25) 可变自旋、半通径、偏心率和极向转折角，支持顺行与逆行。点击“跟随小天体”观察最近五个径向周期内的轨迹。屏幕坐标用 Boyer–Lindquist 球坐标作欧氏投影，黑洞和小天体为图标。
2. [v4.2 微扰对照](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=bhpt&day=1461) 仅对应一组初值。逐时显示近似模型减参考轨道的累计载波周数。切回自定义轨道后可继续编辑初值。长期预测仍用 [15 个保留谐波](emri42.md) 近似。
3. 在波形图中切换源端双偏振与各台站 A/E。每个谐波单独求有限臂响应，再相干相加。预报 SNR 时加和各谐波的噪声加权功率，隐含频线已分辨的假设，忽略短时观测与近共振时的交叉项。太阳系入射波面示意主分量。
4. 默认[边缘化四个振幅分量](sky42.md)。选择“固定振幅与相位”复核基准。网格变化显示最后两次加密间的面积相对差。天球查看将相机移向峰值并绘出 90% 单元，刻度环以当前视线为中心。地图的数值只对应图中日期。

Choose **Follow the orbit** to see the last five radial periods in an illustrative projection of Boyer–Lindquist coordinates. The editable track supports either direction of motion. The perturbative reference uses a single initial orbit. Its readout subtracts its accumulated carrier cycles from the approximate track. Both use the [same harmonic approximation](emri42.md).

Each tone has its own finite-arm transfer and phase. Time-domain traces sum the tones coherently. Integrated SNR assumes resolved tones and omits cross terms, which can matter in short observations or near resonances. The wavefront overlay shows the carrier. The source strain remains available during detector gaps. The default sky calculation integrates four real amplitude coefficients. **On globe** centers the peak and shows 90% cells with angular rings. Angular refinement is a numerical check. The time stamp identifies the applicable map.

## 怎样复现同一时刻

选择波源、观测年限、参与星座和占空比，再拖动时间轴。地址栏记录稳定后的参数和历时，日数从模型起点算起，不对应任务发射日。天琴隔季开窗。改变观测配置会重算整个观测期。混淆前景使用相应观测年限的固定参考谱。日数、频率、振幅、TDI 读数和累计信噪比共用一个时刻。天区计算在单独的 Worker 执行，播放时标注最近算完的日期，停止后等当前天区就绪方可导出。JSON 保存轨迹和天区数值摘要，不含整幅自适应网格。

- [J0651](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=gb&day=1461) 对照初始频率，四年中频移只有数纳赫。亮星按 J2000 黄道经纬度投影。图上的白矮星为符号，大小不用于估计半径。
- [大质量双黑洞](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=mbhb&day=1460) 选择“放大末段”后再播放。阶段标记能直接跳到并合和振铃。最后的轨迹与环线使用现象学近似。
- [EMRI](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&orbit=generic&day=775.25) 点“双星”，选“慢看相位”。每个显示秒前进约 0.2 个引力波周期。默认轨道由三条 Kerr 基频驱动。选择圆赤道对照时，轨道角等于累积主谐波相位的一半，并在 ISCO 截止。
- [恒星级双黑洞](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=sbbh&day=1460.9) 进入 10 Hz 时，空间积分已在 0.1 Hz 停止。末段采用秒轴，可观察余下约 5.34 秒的轨迹。地面相干重建页面使用独立的真实观测事件。

## Reading the views

Select a source, time span and duty fractions. Drag the timeline, then choose a constellation for its spacecraft view. The URL records the settled epoch and observing configuration. The simulation uses elapsed days and idealized heliocentric orbits. Schedule changes apply from day zero. The optional confusion fit uses the selected duration. TDI samples, the source track and cumulative SNR share the cursor. A separate worker computes the selected sky map. Its stamped epoch can trail playback. Exports wait for the same epoch and include the sky summary, excluding the full adaptive grid.

Use the final stretch for the seconds or hours near merger. Slow phase advances about one fifth of a GW cycle per display second. For circular orbits the leading harmonic gives the orbital angle as half its accumulated phase. Faster playback can alias apparent motion. Source and instrument views use separate physical scales. The camera looks at a rescaled orbital plane with enlarged bodies. A schematic ring marks ringdown. In the solar view, wave fronts are tangent plane waves with the instantaneous phase and frequency. They do not integrate a rapidly chirping wave across the whole solar system.

The ground crossing in the stellar binary preset is computed from the model and has no observational association with the ground-event catalog. Selecting a trial direction on the likelihood map changes the sky camera and marks that direction. The injected source, the trajectory and the TDI response remain fixed. Choose 256 strata to check sensitivity to time integration. Changing this setting does not marginalize over nuisance parameters.

### 资料与许可 / Sources and licenses

[HYG v4.1, David Nash / Astronexus](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). GWLab uses the existing stars32 table of bright stars rotated to J2000 ecliptic coordinates. Model references, noise conventions, waveform limitations and validation results are in [evolution41](evolution41.md) and [sky41](sky41.md).
