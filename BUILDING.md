# v3.9 公开发行版 / Public distribution

使用完整 Git 克隆。浅克隆请先执行 `git fetch origin refs/heads/gh-pages:refs/remotes/origin/gh-pages`。执行 `python3 build.py --out dist` 后，程序从固定的静态提交恢复站点并校验文件。没有 Git 历史时，请从 [Releases](https://github.com/iphysresearch/gwlab/releases) 下载 Pages ZIP，解压后将其中的 gwlab 目录作为站点根目录。

Use a full clone or fetch gh-pages as above. The build command restores the verified site at the commit in PAGES_BUILD.json. Without Git history, serve the gwlab directory from the Pages release ZIP. The v3.6 source snapshot is retained for reference. Changes to that historical tree do not rebuild the current release. See [distribution policy](SOURCE_PROTECTION.md).

---

# 工作区构建

在项目根目录运行以下命令。Python 3.9 及以上版本可直接完成 v3.6 构建，全程读取仓库内的公开文件。

```sh
python3 build.py --out dist
python3 -m http.server --bind 127.0.0.1 --directory dist 8000
```

打开 [本地首页](http://127.0.0.1:8000/) 和 [GW150914 三维并合](http://127.0.0.1:8000/workspace.html?view=merger#gw150914)。对照模拟采用按需加载，请使用 HTTP 服务。

## 从源码定位改动

| 位置 | 内容 |
| --- | --- |
| `static/index.html`、`static/workspace.html`、`static/components/` | 首页、承载工作区的外壳及独立的模拟数据包 |
| `src/workspace.html`、`src/app/main.js.in` | 嵌入页面和脚本的组装顺序 |
| `src/observation/` | 双站实测、后验与相干分析、并合视图及样式 |
| `src/science23/`、`src/science24/` | 视界、共用时钟、体绘制和光线追迹 |
| `nr/`、`src/science25/`、`src/science26/` | [独立演化、MOTS、约束与 CCE](nr/STUDY.md)，分档数据和 WebAssembly |
| `nr/amr27/`、`nr/long27/`、`src/science27/` | 移动网格、七档 SpEC 视界对照及坐标时间交互 |
| `static/tdi/`、`static/components/journey27.js` | 原理与仪器 TDI、联动参数白名单和同标签页恢复 |
| `static/emri/`、`static/gallery/` | EMRI、FEW 表及许可、案例截图 |
| `src/ground/`、`src/taiji/`、`src/taiji24/`、`src/instrument/` | 地基台站、星座、双向光束和测量链 |
| `src/posterior/`、`src/workers/`、`src/dwd24/` | 本地后验处理、计算线程和多源频谱 |
| `src/data/`、`src/vendor/` | 早期公开版内嵌数据、运行库与原有太阳系组件。保留各自的版权和许可声明 |
| `static/sources/`、`static/licenses/` | 站点公开来源和第三方许可 |
| `reference/` | 原始 NR24 的 SHA-256 清单与发布、回滚元数据 |

构建器按字节展开 `@@include(path)@@`，按 Base64 编码嵌入 `@@base64(path)@@`。两种路径均从 `src/` 起算。脚本片段在同一作用域中组装。调整依赖顺序时，先检查 `src/app/main.js.in` 和 `src/observation/panel.js.in`。输出目录不应提交至开发分支。

如果项目根目录提供 `augment.py`，构建器会先将静态组件拷贝至暂存目录，再调用 `augment.apply(html, out)`，将返回的字符串写成 `legacy/gwlab-v1.7.html`。可选的 `augment.finalize(out)` 随后生成本次发布的元数据。使用 `--baseline` 可跳过这些扩展，核对原始静态文件及组装页面与 NR24 参考清单的一致性。直接修改基线文件后，核对会明确列出差异。

以下指令在单独的 nr24 标签检出目录中运行。主分支修改过的源码会触发预期的基线差异。

```sh
baseline=$(mktemp -d)
python3 build.py --baseline --out "$baseline"
(cd "$baseline" && shasum -a 256 --check MANIFEST.sha256)
```

## NR30 浏览器检查

本地装好 Node.js 和 Playwright 浏览器并启动上述 HTTP 服务后，以下检查会访问真实工作区和 TDI 页面。Chrome 稳定通道可设置 `CHROME_CHANNEL=chrome`。未设置时使用 Playwright 自带的 Chromium。精细光线测试耗时更长，可另设 `FULL_DETAIL=1` 运行 study.cjs。

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium firefox
python3 nr/amr27/verify.py
node tests/sources.cjs dist
node tests/tdi-model.cjs
node tests/tdi-instrument-model.cjs
node tests/emri-model.cjs
python3 -B nr/run28/verify.py
node tests/tdi-control-model.cjs
node tests/emri-kerr-model.cjs
python3 -B nr/run29/verify.py
node tests/emri-grid-model.cjs
for browser in chromium firefox; do
  for name in smoke verify dynamic study amr tdi tdi-instrument emri journey gallery tdi-control tdi-locales emri-kerr locale nav29 lazy emri-grid workspace30 gpu30 emri-inclined; do
    BROWSER=$browser node tests/$name.cjs http://127.0.0.1:8000/
  done
done
```

旧构建目录可能包含已更名的网格文件。若构建器发现未管理文件，请用空目录输出，并保留旧版本供回退。

## 独立科学复算

- [移动网格和共同面](nr/amr27/README.md)记录 AthenaK 编译、初值、演化与重启差异。CI 只复核已发布的诊断文件。
- [长旋近坐标相位和共同面面积](nr/long27/README.md)列出各档输入和独立复算方法。
- EMRI 的交叉检验使用 [SciPy 参考积分](tests/emri-reference.py)。前端使用未经修改的 FEW 原始表，发布前核对其 SHA-256。
- 联动入口使用 `journey=1`，同一标签页保存白名单内的公开模拟参数。禁用会话存储时使用 URL 传递这些参数。普通直达链接使用各自的默认设置。


## NR28 verification

- [Independent checkpoint tests and resource estimates](nr/run28/README.md) include mismatched-pair rejection on the native run directory. The static build reads the public summary.
- [Kerr reference data](tests/emri-kerr-inputs.py) are generated offline. The release checks the flux binary and the reference modes by SHA-256. The numerical test compares those assets against fixed reference outputs.
- The English catalogs in `static/locale/` use UTF-8 text keys. The shared runtime loads early, before rendering, and applies section-specific translations last. Keep explicit option values independent of language. Add scientific terms to the reviewed catalogs whenever labels change.
- The browser tests check browser-language defaults, persistence, the real iframe, frame 752, live geometry, mobile layout and the NR28 evidence. Source and license records are built by `augment.py`.


## NR30 复核 / Reproducibility

```sh
python3 -B nr/run30/verify.py
node tests/emri-inclined-model.cjs
node tests/sources.cjs dist
```

[重分区对照](nr/run30/README.md)列出输入、原生文件核验与集群预检。网站只加载核验记录。浏览器按需读取两条[倾斜轨道](static/emri/inclined.html)之一，并在 Worker 内合成波形与延迟响应。运行 [pybhpt 参考计算](tests/emri-inclined-check.py)需要额外的科学计算环境。

[Repartitioning checks](nr/run30/README.md) document initial states, native file comparisons and cluster preflight. The site serves the records. For [inclined orbits](static/emri/inclined.html) a worker synthesizes strain and delayed responses from a track loaded on demand. [Independent reference calculations](tests/emri-inclined-check.py) require a local pybhpt installation.

## NR29 资源与复算 / Assets and replay

在 HTTPS 或 localhost 下运行。构建会用 [split29.py](split29.py) 将旧工作区拆为入口与带内容哈希的脚本、图像、计算模块及数据。保留相对路径，整套发布。不要把单个 HTML 当作离线副本。可从 [NR29 对照](nr/run29/) 和 [Kerr 误差对照](tests/emri-grid-report.py) 复算。常规静态构建读取已经生成的数据，毋须启动 MPI 或安装 pybhpt。

Serve the complete output on HTTPS or localhost. The module loader uses Web Crypto and the content-addressed resources listed in `legacy/chunks.json`. The browser checks exercise retries after corrupted responses, rapid navigation, both languages, restart comparisons, interpolated waveforms, and local mode import. Native MPI and pybhpt calculations run separately from the static build. Keep earlier releases intact for rollback.

## NR31 数值存档与联动检查 / Numerical archive and linked views

构建会核对两份公开数据的 SHA-256。科学复算的环境、参数与未决问题见 [NR](nr/run31/) 和 [EMRI](tests/emri-phase31.py)。后续工作集中在空间响应和地面实测。保留 NR 数据及其版本化的复核入口。

Both datasets are pinned during the build. Run the following checks in addition to the NR30 suite, using the local URL of the served build. Python and Node verification use archived data. They do not launch the native evolutions.

```sh
python3 -B nr/run31/verify.py
node tests/emri-phase31-model.cjs
for browser in chromium firefox; do
  for spec in panels31 emri-phase31 observatory31; do
    BROWSER="$browser" node "tests/$spec.cjs" http://127.0.0.1:8000/ "screens/$browser-$spec"
  done
done
```

## v3.0 联合观测与事件对比 / Network and event comparison

常规构建使用已校验的数据，无需联网下载 HDF5 文件。可按[地面数据处理记录](static/events/METHODS.md)复算，也可按[空间响应方法](static/network/METHODS.md)独立核查链路和 TDI。启动本地服务器后，在仓库根目录执行以下检查。

The static build ships the verified event data and the reference vectors. To reproduce the data separately, see the [event pipeline](static/events/METHODS.md) and [network model](static/network/METHODS.md). With the local server running, run these checks from the repository root.

```sh
node tests/network3-model.cjs
node tests/events3-model.cjs
for browser in chromium firefox; do
  BROWSER=$browser node tests/network3.cjs http://127.0.0.1:8000/
  BROWSER=$browser node tests/events3.cjs http://127.0.0.1:8000/
done
```

## v3.1 联合探测与导航 / Network forecasting and navigation

在上面的静态站点运行时执行以下测试。数值复核覆盖六链噪声传播、独立角向积分、单星座和联合信噪比、天区协方差及停测区间。浏览器检查覆盖多语言、窄屏、交互、CSV 和 Worker 回退。

Start the local static server first. These tests check independent link-noise propagation, sky quadrature and covariance, single and network SNR, observing windows, bilingual navigation, mobile layouts, CSV exports and worker fallback.

```sh
node tests/noise31-model.cjs
node tests/forecast31-model.cjs
for browser in chromium firefox; do
  BROWSER=$browser node tests/comparison31.cjs http://127.0.0.1:8000/
  BROWSER=$browser node tests/navigation31.cjs http://127.0.0.1:8000/
done
```

## v3.2 全天区与实测时差 / All-sky forecasts and ground timing

构建后在站点根目录地址运行以下回归。发布包包含去源前景拟合、亮星表和离源对照数据，浏览器不需要科学计算服务。复核原始 GWOSC 数据的独立步骤见 [地面事件](static/events/METHODS.md)，计算约定见 [全天图](static/network/SCIENCE32.md)。

Run these additional checks with the URL of the served build. Recreating the off-event controls from GWOSC is optional and separate from the offline build.

```sh
for name in science32 globe32 atlas32 events32; do node "tests/$name-model.cjs"; done
for engine in chromium firefox; do
  for name in sky32 events32; do BROWSER=$engine node "tests/$name.cjs" http://127.0.0.1:8000/; done
done
```

## v3.3 银河系双星与 GWTC-3 / Galactic binaries and GWTC-3

静态构建校验 GWTC-3 目录中的 91 个文件。构建和回归不需要下载原始 HDF5。离线科学数据的来源、筛选、再生成和模型验证分别见 [双白矮星](static/network/population33.md)、[复协方差](static/network/COVARIANCE33.md)、[事件目录](static/events/GWTC3.md)。

The build verifies the hashes of the 91 generated GWTC-3 records. Neither build nor regression requires original HDF5 files. To check the additional modules against the served site, run the following commands in the test environment described above.

```sh
for name in population33 covariance33 galaxy33 gwtc33; do node "tests/$name-model.cjs"; done
for engine in chromium firefox; do
  for name in galaxy33 gwtc33; do BROWSER=$engine node "tests/$name.cjs" http://127.0.0.1:8000/; done
done
```

## v3.4 双星扣除、天区推断和并合群体 / Binaries, sky inference and mergers

在仓库根目录构建后运行。Build the site and serve the directory over HTTP. The optional generators for COSMIC and public strain data are documented in [evolution34](static/network/evolution34.md) and [GWTC-3](static/events/GWTC3.md). The release uses only committed derivatives.

```sh
python3 build.py --out dist
node tests/sources.cjs dist
for name in evolution34 subtract34 bayes34 populations34; do node tests/$name-model.cjs; done
# Serve dist on port 8000 in a second terminal before the browser tests.
for engine in chromium firefox; do
  for name in galaxy33 gwtc33 subtract34 bayes34 populations34 gallery; do
    BROWSER=$engine node tests/$name.cjs http://127.0.0.1:8000/
  done
done
```

浏览器下载的 CSV 保留信号与噪声模型标识。The snapshot used for rollback is the v3.3 source revision documented in README. Keep the old source archive and its byte-verified Pages artifact.

## v3.6 联合推断与数据挑战 / Mixture analysis

Use a clean checkout. The [public exposure check](SOURCE_PROTECTION.md) scans source and Pages files before deployment. Reproduce the [four-band](static/network/global.md), [single-window](static/network/inference.md) and [selection](static/events/selection.md) studies separately from CI. Run optional [challenge-file checks](static/network/challenge.md) only on local, authorized data. Keep output outside the checkout.

```sh
node tests/inference36-study.mjs > /tmp/mixture-study.json
node tests/global36-sweep.mjs > /tmp/global-sweep.json
```

## v3.5 盲搜、联合推断与实测应变 / Search, inference and strain

在仓库根目录构建。默认发布包只含浏览器端运行所需的公开数据。实测数据的复算需要另外准备指定的原始文件。

Build from the repository root. The static site includes the public extracts for browser use. Reprocessing strain requires the pinned inputs described in [GWTC3.md](static/events/GWTC3.md).

```sh
npm ci --ignore-scripts
npx playwright install chromium firefox webkit
python3 build.py --out dist
python3 tests/protection.py dist
node tests/release36.cjs dist
for model in inference36 global36 challenge36 selection36 blind35 joint35 gwtc33 populations34; do
  node "tests/$model-model.cjs" || exit 1
done
python3 -m http.server 8173 --bind 127.0.0.1 --directory dist
```

在第二个终端运行交互测试。Use a second terminal for the interactive checks.

```sh
set -e
export GWLAB_ALL_STRAINS=1
for browser in chromium firefox; do
  for spec in inference36 global36 challenge36 selection36 blind35 joint35 transfer35 gallery gwtc33 populations34 workspace30; do
    BROWSER=$browser node "tests/$spec.cjs" http://127.0.0.1:8173/
  done
done
for spec in inference36 global36 challenge36 selection36 blind35 joint35 transfer35 gwtc33 populations34; do
  BROWSER=webkit node "tests/$spec.cjs" http://127.0.0.1:8173/
done
```

[盲搜](static/network/blind.md)只从六路合成观测量搜索。转到[联合推断](static/network/joint.md)时，以候选参数为参考独立生成单源数据，避免把同一段噪声用于挑选和检验。覆盖率针对指定先验下的重复模拟。群体比较只描述目录中已探测的事件。

The [blind search](static/network/blind.md) operates on six simulated streams. The [joint experiment](static/network/joint.md) uses a candidate as the reference for a fresh single-source injection. Its coverage checks concern the specified prior and simulation. Population comparisons describe detected events only.

批量模拟可选。下列命令复算盲搜压力测试和覆盖率，不需要原始台站数据。Optional simulation checks regenerate the search stress test and the coverage experiment without raw strain files.

```sh
node tests/blind35-sweep.mjs > blind-sweep.json
node tests/joint35-coverage.mjs > joint-coverage.json
```
