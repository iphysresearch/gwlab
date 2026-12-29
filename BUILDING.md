# 工作区构建

在项目根目录运行以下命令。Python 3.9 及以上版本可直接完成 NR25 构建，全程读取仓库内的公开文件。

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
