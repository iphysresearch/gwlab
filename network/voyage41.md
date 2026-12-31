# 从波源到星座 / From source to constellation

[开始漫游 / Start](https://iphysresearch.github.io/gwlab/network/voyage41.html) · [模型 / Tracks](evolution41.md) · [定位 / Localization](sky41.md) · [轨道 / Orbits](METHODS.md)

## 怎样复现同一时刻

选择波源、观测年限、参与星座和占空比，再拖动时间轴。地址栏记录稳定后的参数和历时，日数从模型起点算起，不对应任务发射日。天琴隔季开窗。改变观测配置会重算整个观测期。混淆前景使用相应观测年限的固定参考谱。日数、频率、振幅、TDI 读数和累计信噪比共用一个时刻。天区计算在单独的 Worker 执行，播放时标注最近算完的日期，停止后等当前天区就绪方可导出。JSON 保存轨迹和天区数值摘要，不含整幅自适应网格。

- [J0651](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=gb&day=1461) 对照初始频率，四年中频移只有数纳赫。亮星按 J2000 黄道经纬度投影。图上的白矮星为符号，大小不用于估计半径。
- [大质量双黑洞](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=mbhb&day=1460) 选择“放大末段”后再播放。阶段标记能直接跳到并合和振铃。最后的轨迹与环线使用现象学近似。
- [EMRI](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=emri&day=775.25) 点“双星”，选“慢看相位”。每个显示秒前进约 0.2 个引力波周期。轨道角等于累积主谐波相位的一半。模型只演化至 ISCO。
- [恒星级双黑洞](https://iphysresearch.github.io/gwlab/network/voyage41.html?source=sbbh&day=1460.9) 进入 10 Hz 时，空间积分已在 0.1 Hz 停止。末段采用秒轴，可观察余下约 5.34 秒的轨迹。地面相干重建页面使用独立的真实观测事件。

## Reading the views

Select a source, time span and duty fractions. Drag the timeline, then choose a constellation for its spacecraft view. The URL records the settled epoch and observing configuration. The simulation uses elapsed days and idealized heliocentric orbits. Schedule changes apply from day zero. The optional confusion fit uses the selected duration. TDI samples, the source track and cumulative SNR share the cursor. A separate worker computes the conditional sky map. Its stamped epoch can trail playback. Exports wait for the same epoch and include the sky summary, excluding the full adaptive grid.

Use the final stretch for the seconds or hours near merger. Slow phase advances about one fifth of a GW cycle per display second. The leading harmonic gives the orbital angle as half its accumulated phase. Faster playback can alias apparent motion. Source and instrument views use separate physical scales. The camera looks at a rescaled orbital plane with enlarged bodies. A schematic ring marks ringdown. In the solar view, wave fronts are tangent plane waves with the instantaneous phase and frequency. They do not integrate a rapidly chirping wave across the whole solar system.

The ground crossing in the stellar binary preset is computed from the model and has no observational association with the ground-event catalog. Selecting a trial direction on the likelihood map changes the sky camera and marks that direction. The injected source, the trajectory and the TDI response remain fixed. Choose 256 strata to check sensitivity to time integration. Changing this setting does not marginalize over nuisance parameters.

### 资料与许可 / Sources and licenses

[HYG v4.1, David Nash / Astronexus](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). GWLab uses the existing stars32 table of bright stars rotated to J2000 ecliptic coordinates. Model references, noise conventions, waveform limitations and validation results are in [evolution41](evolution41.md) and [sky41](sky41.md).
