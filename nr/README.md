# BY25 近场数据与验证

**NR26**　新增[多分辨率检验、独立目标轨道和 CCE](STUDY.md)与[共同面求解](MOTS.md)。以下记录中档演化的原始设置。

## 对照关系

在 [SXS 0305](https://zenodo.org/records/1215528) 的公开产品中，可取得视界和波形。检查 [后续版本](https://zenodo.org/records/13182440) 的初始数据包，只找到初始步的度规，无法据此对整个并合过程追迹。这里使用独立的 [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2) 真空 Z4c 演化。未用 SXS 阴影、解析双 Kerr 叠加或实测应变补齐网格。原解析模式仍可用于对照。

初始长度和时间单位取两穿刺点内部 ADM 端质量之和 M。目标质量 0.55、0.45，轴向自旋参数 0.33、−0.44，位置 x=1.26、−1.54，动量 (−0.078, 0.103, 0) 及其相反数。选用的是短程内落轨道。共形平坦、极大切片的 Bowen–York 初值由零填充 FFT 自由空间积分迭代，源支持被截断，外侧过渡到单极项。裸质量、截断 ADM 质量估计、残差及穿刺点输入见 [审计文件](bundle/audit.json)。

静态嵌套网格范围为 ±25.6 M，最小步长 0.1 M。RK3，CFL 0.32。演化到 40 M，保存 81 片。因坐标漂移和精细网格范围有限，仅发布最初 45 片，覆盖 0 至 22.016 M。浏览器载入步长 0.3 M、每轴 41 点的子域，z≥0 存储，镜像时反转 βᶻ、γˣᶻ 和 γʸᶻ 的符号。时间按实际输出时刻线性插值。十个独立分量采用 lapse、shift 和逆空间度规的形式，量化步长 1/8192。由此可恢复有限采样域内的四维度规。没有发布原生分辨率的全部变量和计算域。

## 观测和成像

R=5 M 和 8 M 提取球的 |Ψ₄₂₂| 在比较窗内的采样峰分别位于 19.2 和 22.272 M。以 5 M 峰作观察者锚点。对每一条后验样本，按探测器系总质量给出的时间单位 τ 换算地心时差，采用

$$T/M=19.2+ (t_{geo}-t_{peak})/τ - (u^{SXS}_{Ψ,peak}-u^{SXS}_{h,peak})/M.$$

两台仪器各自使用该样本的投影时延与原始公开数据。观察方向只影响相机。每帧以 1/4096 s 对齐，CSV 导出 BY25 时间与支持标志。时钟为跨模拟比较约定，未校准近区传播、初始瞬态、规范、有限提取半径及不同轨道的系统差。未将独立演化投影当作实测模板或后验。

时变光线采用过去指向零测地线，瞬时欧拉相机的协变空间基按逆度规正交归一。以 s=Tobs−T 为积分参数，H=α√(γⁱʲpᵢpⱼ)+βⁱpᵢ。每个中点重新查询时间、三线性空间插值及梯度。积分至 5.1 M 球面时重新求交点。星图是球面标定纹理。低 lapse 截断条件为 α < 0.27。紫灰表示到达初始面，色深随路径最小坐标半径变化。有限时段的图像含未决区域，尤其在前半段。相机坐标 θ 从 +z 起算，φ 从 +x 起算。未建模吸积盘、辐射转移或远方天文摄影。

曲率取空间度规和外曲率的四阶差分，在各原生层级重建电、磁 Weyl 张量，再取真空不变量模。粗细网格交界处的边界由共形变量三次插值补全。显示 log₁₀ M⁴|K+iP|，K、P 是真空下的 Kretschmann 与 Pontryagin 标量。色标在 −3.5 与 +0.65 饱和。剖切与透明度为显示选择。低 lapse 无效邻点不参与标量插值，有效权重 ≤ 1/2 时留空，悬停读数要求完整支持。单点量化步长为 1/2048。

## 误差

- 发布窗外区 α ≥ 0.5 有效点的 |H| 切片 P90 最高约 0.01483 M⁻²。按局部张量尺度归一后的 Hrel 切片 P90 最高约 1.30，近乎平直处的分母可能很小。这些指标同时含演化和抽取误差。三档比较尚未证实收敛，禁止用作精密参数估计。
- [解析曲率测试](curvature-audit.json) 包含平直、Schwarzschild 和 Kerr。将静态 Schwarzschild 解注入同一层级结构，[提取测试](interface-audit.json) 的有效区域曲率相对误差中位数约 0.18%，P90 约 0.50%。这两项仅测试实现。
- [光线测试](rays.json) 比较解析时变 lapse、shift、空间梯度与不同步长。配对终止率和出射位置变化只反映积分误差的一部分。屏幕预览分辨率和步长较粗，暂停后细化。

## 从头演化

常规建站只需要预计算文件。若要重新生成，以下命令从仓库根目录执行，使用全新 run 目录、NumPy、SciPy、CMake、支持 OpenMP 的 C++ 编译器和小端 CPU。WASM 使用 Zig 0.14.1。不同平台的浮点结果、原始输出头和压缩版本会影响字节哈希。

```sh
mkdir run && cd run
git clone https://github.com/IAS-Astrophysics/athenak.git
git -C athenak checkout d59a54baf7f35275998458672bd62e8eb62f19d2
git -C athenak submodule update --init --recursive
python3 ../nr/initial.py
python3 ../nr/gen25.py athenak
cmake -S athenak -B build -DPROBLEM=z4c/gwlab25 -DAthena_ENABLE_OPENMP=ON -DKokkos_ENABLE_SERIAL=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build -j 10
mkdir plunge
python3 ../nr/input25.py 32 > plunge/input
(cd plunge && ln -s ../correction.bin . && OMP_NUM_THREADS=10 OMP_PROC_BIND=false ../build/src/athena -i input time/cfl_number=0.32 time/integrator=rk3 time/ndiag=10)
python3 ../nr/pack.py plunge bundle
python3 ../nr/verify_sample.py
python3 ../nr/verify_interfaces.py
python3 ../nr/verify_curvature.py
cd ..
sh nr/compile.sh
node nr/rays.cjs
```

先在 run/bundle 检查新结果。确认后才替换 nr/bundle 并重新构建。请勿把 run 下的原生计算文件发布至 Pages。
