# 三星座与定位天球 / Constellations and the sky

[打开观测台 / Observatory](mission40.html) · [模型与假设 / Assumptions](mission40.md) · [轨道与链路 / Orbit conventions](METHODS.md)

星座与地球使用黄道日心坐标，共用从参考时刻起算的秒数。第 0 天，地球位于黄经零度。图中的时间代表模型时刻。太极与 LISA 的质心分别领先、落后地球 20°，天琴在地球附近。解析轨道用于比较任务构型，不能用于安排实际观测。总览中的星座和天体均已放大。彩色短弧表示质心走过的最近 18°，与实际开机时间无关。点击星座可检查相对质心的三颗卫星、双向链路和轨迹。未加入联合计算的星座仍在运动。

The heliocentric view uses the orbit model at the same epoch as the instantaneous TDI channels. Day zero puts Earth on the positive ecliptic x axis. Taiji leads and LISA trails Earth by 20° in this idealized configuration. TianQin orbits Earth. The overview enlarges bodies and arrays. Colored arcs span the previous 18° of orbital longitude, independently of observing gaps. Spacecraft glyphs in the local views are enlarged. Short wavefront separations are suppressed when unresolved. Use arrows to rotate, +/− to zoom, and Home to reset.

## 定位图 / Sky projection

选择天区时对准模拟波源。视图用球面等距方位投影，黄道北向上，东向左。实线和虚线分别表示当前和更早时刻的 90% 局部 Fisher 预测，不能代表实测后验。手动调节时间时保留视场半径，便于比较收缩。拖动可改变视角，地球图标显示半球，复位键重新按当前椭圆取景。失去局部约束时不绘制虚假的小天区。可用的预测由联合模型给出，天空背景仅采样亮星。

The angular camera maps the forecast ellipse from its east–north tangent plane to unit directions with the exponential map. For unit source vector **n**, tangent vector **v** and r = ‖**v**‖ in radians, the plotted direction is **n** cos r + **v** sin r / r. The position angle runs from ecliptic east toward north. This avoids coordinate singularities at the longitude seam and poles. The azimuthal equidistant projection is centered on the current viewing direction. The circle radius is angular. The reported area is the local Fisher forecast, independent of rendering scale. Dashed historical contours share the current angular projection. Large or singular ellipses are omitted. The field stays fixed during playback until reset, a source change or the first valid localization.

Bright-star positions from David Nash / Astronexus, [HYG Database v4.1](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg), selected to magnitude 5 and rotated into J2000 ecliptic coordinates in the existing GWLab star table, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [TianQin design](https://arxiv.org/abs/1512.02076) and [sky localization with space interferometers](https://arxiv.org/abs/2009.03476) for scientific context.
