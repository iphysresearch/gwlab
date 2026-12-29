# GWLab · 引力波探测虚拟实验室

[进入实验室](https://iphysresearch.github.io/gwlab/)　·　[时变光线](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=dynamic&frame=773#gw150914)　·　[双星曲率体](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=curved&frame=754#gw150914)　·　[太极 MOSA](https://iphysresearch.github.io/gwlab/workspace.html?view=mosa#space)

首页的六张实拍预览直达太阳系、MOSA、时延干涉、时变光线、近区曲率和双白矮星分离。打开[太极 TDI 实验室](https://iphysresearch.github.io/gwlab/tdi/)，在时序图中比较直接差分、一代和二代组合，再切换星座运动、中心星和测距偏差。使用六条单向相位读数，每星一台等效激光器，噪声为可复现的合成窄带过程。抑制比受频带、重采样与等效模型限制，不能用作任务灵敏度。参见[二代 TDI](https://arxiv.org/abs/2212.05967)和[独立光时核对](tests/tdi-precision.json)。

NR26 新增[共同面候选](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=mots&frame=769#gw150914)、四套近场网格、约束残差、成像步长核验与两组真实长时程 CCE 波形。[数值研究](nr/STUDY.md)说明数据来源和误差。三档演化尚未证实收敛。公开长波形与短程近场独立对时。

在 GW150914 双站实测中选择三维并合与 SXS 0305，再用「三维场」切换独立 Z4c 演化、SXS 表观视界、外部辐射或解析对照。拖动旋转，双击复位。网格时段滑块可单步核对波形和观察时刻。紫灰区域表示光线回溯到了数据起点，黑色为低 lapse 截断。两者都不能作为事件视界的测量结果。

**数据边界**　H1/L1 使用 GWOSC 实测，后验来自 GWTC-2.1。绿色投影及右表视界来自 SXS。新网格来自另一次短程双星演化，只与 0305 做峰值对时。模拟并未重建这次观测唯一对应的时空。详见 [网格来源、对时与误差](nr/README.md)。

**空间探测**　每臂双向收发。太极漫游的 MOSA 剖面分开标注望远镜、光学平台和检验质量。在「波前指向」中调整两轴倾角，用四象限相对相位观察差分读数。理想平面波点采样未引入实际光斑、反馈、像差或倾斜到光程耦合，原有 TDI 和频移数值保持独立。

## 开发与部署

运行 `python3 build.py --out dist` 后，用 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist` 启动。请从 [本地入口](http://127.0.0.1:8000/) 访问，时变模式需要安全上下文。详见 [构建说明](BUILDING.md)。

主分支在 Chromium 和 Firefox 通过后才发布 dist。需要回滚时，在 [GWLab Pages](https://github.com/iphysresearch/gwlab/actions/workflows/pages.yml) 的 Run workflow 选择 main，输入历史提交的完整 SHA。NR26 的前一版为 [nr25](https://github.com/iphysresearch/gwlab/tree/nr25)，提交为 `32b61c833b226bd897f15d79a7d0d8fe79e078d9`。更早的 [nr24](https://github.com/iphysresearch/gwlab/tree/nr24) 仍可单独构建。不修改个人主站。

## 权利和来源

仓库公开供查看和版本追溯。各依赖、科学数据、原太阳系组件与纹理保留各自权利和使用条件。公开仓库不另授予统一的再分发或商用许可。请阅读 [第三方声明](static/licenses/THIRD_PARTY.md)、[补充许可](notices/)、[AthenaK 声明](nr/AthenaK-LICENSE.txt) 及发布版的 [数据清单](https://iphysresearch.github.io/gwlab/sources/SOURCES.json)。请勿把未发表数据、私有模板、凭据或报告原件提交到仓库。
