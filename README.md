# GWLab · 引力波探测虚拟实验室

[进入实验室](https://iphysresearch.github.io/gwlab/)　·　[时变光线](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=dynamic&frame=773#gw150914)　·　[双星曲率体](https://iphysresearch.github.io/gwlab/workspace.html?view=merger&field=curved&frame=754#gw150914)　·　[太极 MOSA](https://iphysresearch.github.io/gwlab/workspace.html?view=mosa#space)

在 GW150914 双站实测中选择三维并合与 SXS 0305，再用「三维场」切换独立 Z4c 演化、SXS 表观视界、外部辐射或解析对照。拖动旋转，双击复位。网格时段滑块可单步核对波形和观察时刻。紫灰区域表示光线回溯到了数据起点，黑色为低 lapse 截断。两者都不能作为事件视界的测量结果。

**数据边界**　H1/L1 使用 GWOSC 实测，后验来自 GWTC-2.1。绿色投影及视界来自 SXS。新网格来自另一次短程双星演化，只与 0305 做峰值对时。模拟并未重建这次观测唯一对应的时空。详见 [网格来源、对时与误差](nr/README.md)。

**空间探测**　每臂双向收发。太极漫游的 MOSA 剖面分开标注望远镜、光学平台和检验质量。在「波前指向」中调整两轴倾角，用四象限相对相位观察差分读数。理想平面波点采样未引入实际光斑、反馈、像差或倾斜到光程耦合，原有 TDI 和频移数值保持独立。

## 开发与部署

运行 `python3 build.py --out dist` 后，用 `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist` 启动。请从 [本地入口](http://127.0.0.1:8000/) 访问，时变模式需要安全上下文。详见 [构建说明](BUILDING.md)。

主分支在 Chromium 和 Firefox 通过后才发布 dist。需要回滚时，在 [GWLab Pages](https://github.com/iphysresearch/gwlab/actions/workflows/pages.yml) 的 Run workflow 选择 main，输入历史提交的完整 SHA。上版是 [nr24](https://github.com/iphysresearch/gwlab/tree/nr24)，提交为 `07a78b815f11ca084a35dfafedac85627d898b56`。不修改个人主站。

## 权利和来源

仓库公开供查看和版本追溯。各依赖、科学数据、原太阳系组件与纹理保留各自权利和使用条件。公开仓库不另授予统一的再分发或商用许可。请阅读 [第三方声明](static/licenses/THIRD_PARTY.md)、[补充许可](notices/)、[AthenaK 声明](nr/AthenaK-LICENSE.txt) 及发布版的 [数据清单](https://iphysresearch.github.io/gwlab/sources/SOURCES.json)。请勿把未发表数据、私有模板、凭据或报告原件提交到仓库。
