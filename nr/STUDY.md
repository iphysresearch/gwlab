# NR26 · 三档网格、共同面与独立目标轨道

[在线查看共同面](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=mots&frame=769#gw150914) · [切到目标轨道](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=dynamic&frame=773&run=target#gw150914) · [共同面算法](MOTS.md)

## 如何解读

观测、无穷远波形和近区三维场来自不同产品。模拟不能唯一还原 GW150914 的时空。前端以同一地心采样序号更新双站、后验、SXS、独立近场及 CCE 光标。视角只改变局部观察者。每帧取样间隔为 1/4096 秒，双站使用各自的到达时延，后验样本给出探测器系总质量和时间单位。三维数据不足时保留双站实测，场景不外推。

|数据|时间与同步|物理范围|
|---|---|---|
|GWOSC、GWTC-2.1、SXS 0305|延续原站的 917 个采样点和同一样本索引|双站白化应变、后验和绿色 SXS 投影。右表始终列出 SXS 视界|
|AthenaK N128 和 N192|共同 u/M 从 200 至 2369，每 0.5 取样。以 N192 的应变峰对齐 SXS 的应变峰|无穷远 CCE 的复数 (2,2) 模，保留两档相对时间和相位。无三维近场|
|三档独立 BY 演化|共用中档半径 5 M 的辐射曲率峰 T=19.2 M 对齐 SXS 同模峰。诊断覆盖 0–24 M|初值完全相同。浏览器沿用中档原版 0–22.016 M 子集。粗、细档各 49 张|
|独立目标双星|0–56 M，76 张。在 16–30 M 搜索窗中，半径 5 与 8 M 的峰分别为 24.024 与 27.720 M，采用前者对时|目标端质量及轴向角动量取自公开算例。初始间距、动量和网格均不同，仅作短程内落对照|

[公开模拟](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data) 和[论文](https://doi.org/10.1088/1361-6382/adfffa)由 Radice、Gamba、Zhu 和 Rashti 发布。提取及处理使用 [SpECTRE](https://doi.org/10.5281/zenodo.16906840)、[scri](https://doi.org/10.5281/zenodo.4041972)。N128 和 N192 按数据说明中的修正，最小网格间距分别为 0.015625 和 0.0104167 M。原始复模先作三次样条插值，在各自采样峰附近寻优。N128 的峰晚 1.26674 M，在 N192 峰处的相位差为 +0.38223 rad。前端显示重采样后线性内插的主值相位差，振幅趋于零时解释需谨慎。公开文件含波形，缺少与这次长旋近对应的完整时变度规。也可参考 [Einstein Toolkit 的相关数据范围](https://einsteintoolkit.org/gallery/bbh/index.html)。

目标双星以内部 ADM 端质量和为 M，质量为 0.54945 与 0.45055 M，角动量为 +0.09963 和 −0.08932 M²。起始间距由公开参数的 12.25 M 缩至 3.5 M，动量 (−0.060,0.145,0) 与反向，外边界 ±35.2 M，最小间距 0.1375 M，RK3，CFL 0.32。有限半径、规范、初始瞬态及边界污染未校准。**只匹配端质量和自旋目标，不能用于参数估计。** 这组数据不参加三网格收敛拟合。

## 误差与检验

* [三档比较](study/comparison.json)使用相同的初值修正、RK3、CFL 0.32 和 ±25.6 M 外边界。原生最小网格间隔依次为 2/15、1/10、2/25 M。先在每层计算约束，再将绝对值或范数重采样到 0.3 M 网格，在相邻原生切片间线性插值。每个整 M 时刻使用 z ≥ 0、r ≤ 5 M、三个 lapse 都 ≥ 0.5 且三个曲率均有效的交集。对图中 |H|、动量范数和相对 |H|，粗、中、细三档 P90 严格递减的时刻数分别为 25、25、24，分母为 25。单档全域外区统计没有半径限制，不能混作同一表。
* 切片函数及对数曲率强度采用相邻档差场的 RMS 比例，按非等比网格拟合表观阶。若单一主误差项占优，比例应接近 (h₁ᵖ−h₂ᵖ)/(h₂ᵖ−h₃ᵖ)，差场方向也应一致。T=16 M 时切片函数表观阶约 −0.96、差场余弦约 0.63，未达到稳定渐近收敛。初始一个穿刺点离最高层边缘仅 0.06 M，加密边界与坐标漂移也会带来系统误差。
* [共同面检验](study/mots-validation.json)给出解析测试与分支比较。T=13 至 17 M 的最大与最小面积之差占中档的 23.74%–27.92%。未证明最外性。粗档最初 3 张在部分位置的入向膨胀非负。目标组在 15.752 至 48.752 M 检出 45 张，27.764 M 起面积对应的不可约质量超过初始截断 ADM 估计，28.512 M 起两套离散均显示异常。最大比值 1.04285。此段只作数值污染诊断。49.5 至 56 M 未获合格候选。[入向膨胀](study/ingoing.json)和[质量尺度](study/quality.json)可逐帧复核。
* [视线积分](dynamic.c)在时间插值的 3+1 网格上，按当前切向量预测下一次穿过单元边界的位置以细分中点步。默认步长上限 0.115 M，精细模式 0.0575 M，预览只为交互。细档浏览器子网格为 49×49×25，间距 0.25 M，其余为 41×41×21，间距 0.3 M，均按赤道镜像恢复下半区。出射点方向是从坐标原点指向测试星图命中点的单位矢量。每套数据配对 3375 条光线，仅对两次都出射的光线统计角差。中档 P90 为 0.00514°，目标组 P90 为 0.00704°，目标组极值 2.73°。终止类别也可能改变。步长检验不能衡量底层度规和插值的全部误差。详见[中](rays.json)、[粗](study/coarse/rays.json)、[细](study/fine/rays.json)、[目标](study/target/rays.json)。

## 复算

先按 [BY25 说明](README.md)创建 run/athenak、run/build、run/plunge 及初值。原生输出占用数 GB，静态站点仅使用降采样副本。下列命令在仓库根执行，文件另存至 run 内。MOTS.md 中的 medium 对应 plunge。

```sh
mkdir -p run/coarse run/fine run/check
python3 nr/input25.py 24 > run/coarse/input
python3 nr/input25.py 40 > run/fine/input
for g in coarse fine; do
  (cd run/$g && ln -s ../correction.bin . && OMP_NUM_THREADS=6 OMP_PROC_BIND=false ../build/src/athena -i input time/cfl_number=0.32 time/integrator=rk3 time/ndiag=10 time/tlim=24)
done
python3 nr/target.py run/target
(cd run/target && OMP_NUM_THREADS=6 OMP_PROC_BIND=false ../build/src/athena -i input)
python3 nr/convergence.py run/coarse/bin run/plunge/bin run/fine/bin --end 24 -o run/check/comparison.json
for g in coarse fine; do
  python3 nr/pack.py run/$g run/check/$g $g 49 run/initial.json
done
python3 nr/pack.py run/target run/check/target target 76 none 16,30
for g in coarse fine target; do node nr/rays.cjs run/check/$g; done
git clone https://github.com/dradice/athenak-tutorial-gw150914.git run/tutorial
git -C run/tutorial checkout 1a343eac9ec82aa1e7bad26f80799b7ae32cc38b
python3 nr/cce.py run/tutorial/data run/check/cce.json
```

[数据组装](assemble.py)核对时间轴、采样数量、原生切片与共同面哈希、度规和积分程序哈希。运行 `python3 build.py --out dist` 无需下载原生模拟数据。打开实验后仅按需请求所选的度规文件。
