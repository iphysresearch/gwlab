# 公开范围与每次发布检查 / Public release boundary

**直接复制风险高。** 公开仓库包含可读的源码、测试与构建方法。[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) 还会向浏览器发送静态资源。只复制首页会缺少模块、Worker 和数据，下载整个仓库或发布包仍能复现站点。压缩、拆包、WASM 和隐藏右键都无法保证保密。请保留原始作者、引文和适用的第三方数据许可。

**Copy risk is high.** The repository and release archives are intentionally reproducible. Browser code, workers, data files and WebAssembly are accessible. Checksums identify a build and can detect accidental changes against a trusted reference. They do not limit copying or authenticate an untrusted mirror.

每次发布都在干净的工作树构建。执行 `python3 tests/protection.py dist` 和 `node tests/release36.cjs dist`。Actions 将检查结果写入摘要，有异常时停止发布。核实以下事项。

- 审阅新文件和数据来源，逐项核准科学二进制文件的摘要。仓库与 Pages 分开核对。严禁把挑战数据原档、私有模板、未发表结果、受限授权数据及凭据加入 Git 历史或发布包。
- 核对发布清单、内容 SHA、回退提交、引用及链接。对线上实际字节独立回读，复核 GitHub Release 附件。
- 报告公开体积、扫描发现、例外及残余复制风险。原始挑战文件仅在浏览器处理。请勿在有不受信任脚本的页面打开敏感数据。

The gate inspects tracked and non-ignored new files plus the entire Pages tree. It flags common credential patterns, local paths, raw formats, HDF5 signatures, unreviewed binary assets and deployed source maps. Six negative controls exercise those rules. Only the upstream runner prefix inside h5wasm is exempted from home-path checks. Limits include unknown token formats, encoded content, old Git history, cached objects and reuse by third parties. Review data rights and diffs manually. If a credential leaks, revoke it immediately and review exposure across history and releases. Keep sensitive algorithms and data off this public site. No private API is configured.
