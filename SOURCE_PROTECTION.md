# GWLab 静态发布与源码可见性 / Static releases and source visibility

## 可见范围 / Exposure

从 v3.7 开始，后续开发、数据归约流程和打包工具保存在私有仓库。公开仓库保留截至 v3.6 的历史和各版本回退资料。公开的主分支提供文档、测试和固定发布版本的提取工具。GitHub Pages 只提供静态文件，站点没有账户、分析服务器或数据库。

GitHub lets anyone [clone a public repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories). [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) distributes static files. Private development from v3.7 keeps new source trees, reduction recipes and build tooling out of the public repository. Historical releases, browser code, WebAssembly and published scientific data remain accessible. Earlier public copies cannot be recalled.

**复制风险仍高。** 浏览器收到的 HTML、CSS、JavaScript、WebAssembly 和数据都能保存。去除源码映射、压缩标识符仅能提高直接阅读的成本。禁止右键、检查域名或隐藏按钮无法阻止克隆。请勿在客户端存放任何凭证、未授权数据或保密算法。请尊重数据与软件各自的署名和使用条件。

## 发布和回退 / Release and rollback

1. 私有环境按白名单生成站点，压缩新增模块，保留许可，扫描原始数据、凭证、开发路径、映射及未登记文件。用相同输入比较压缩前后计算结果。
2. 公开主分支记录产物提交及三份清单的 SHA-256。CI 只取该提交，核对每个文件及路径，再由 Chromium 和 Firefox 执行交互测试。验收另测 WebKit 并回读线上文件。
3. 需要回退时，在 GWLab Pages 工作流指定主分支历史版本的完整提交号。也可用恢复工作流指定已验收的静态提交。保留 v3.6 及更早的独立归档。

The private build uses reviewed paths, pinned tools and local verification. The public workflow materializes the pinned distribution from the gh-pages branch and checks metadata, path membership, byte counts and SHA-256 digests. Run the Pages workflow with a full earlier main commit for rollback, or use the restore workflow with an earlier artifact commit. Hashes detect drift relative to the trusted pin. They do not prevent copying or replace repository access controls.

Public release assets exclude the private development archive and raw input files. Automatic GitHub source downloads refer to the public tree. Data supplied through the challenge reader are analyzed in browser memory. Keep private inputs outside shared computers and do not publish derived exports without permission.

## v3.9 访客统计 / Visitor statistics

公开页面使用与 IPhysResearch 博客相同的 MapMyVisitors 统计标识。数字汇总两个站点的访问，不能解读为 GWLab 独立访客量。地图在隔离的文档中运行，向 MapMyVisitors 及其依赖站点请求资源，第三方会收到请求的 IP、浏览器等网络信息。统计页不会收到分析页面的查询参数、导入文件、原始波形或后验数据。点击页脚的眼睛图标可保存本机偏好。自动化测试和本地预览默认不计入访问。

The public site shares its [MapMyVisitors](https://mapmyvisitors.com/) counter with the IPhysResearch blog. Counts cover both sites. A sandboxed subdocument loads the map and its dependencies, including jQuery. External services receive normal connection metadata such as IP address and user agent. The map has no access to the analysis DOM, local storage or input files. Use the eye icon in the footer to remember that preference for future visits. Blocking the service leaves the scientific experiments operational.

## v4.0 静态发布 / Static release

三座星座的预测和台站波形分析在浏览器中运行。公开包包含可下载的模型代码、数据与方法说明。私库单独保管构建源码和独立数值复算脚本。压缩只提高阅读成本，不能阻止下载、复制或重新托管。旧的公开提交仍可获取。

The mission forecast and station comparison run in the browser. Their packaged code, inputs and method notes are downloadable. Build sources and independent numerical checks stay in the private repository. Minification cannot block copying, cloning the distribution or rehosting it. Earlier public revisions remain accessible.

## v4.1 发布范围 / Distribution scope

波源演化、条件天区图和地面相干投影在客户端运行。发布包不含独立的 Python 复核程序。观测配置可保存在 URL 中，公开链接只应用于公开的预设参数。
Waveform tracks, conditional sky scans and ground projections run on the client. Independent Python checks remain private. Shared URLs can contain the public preset and observing configuration.

## v4.8 及后续版本 / Publication policy

仅在整数大版本（如 v5、v6）创建公开 GitHub Release。小版本继续更新静态站点，记录部署提交、元数据、校验结果和回退版本，在私有开发仓库打标签并在本地归档。现有历史发布保留。v4.8 的波形、定位与地面分析均在浏览器内执行，可被下载。归档包不随站点分发。

Reserve public GitHub Releases for integer major versions such as v5 and v6. Minor versions deploy to Pages with pinned commits, verification records and rollback metadata. Retain the development tag privately and archive locally. Existing releases remain available. Browser-delivered calculations remain downloadable.

### v4.8 浏览器分发边界 / Browser distribution

新版构建在生成三维工作区的文件名和完整性摘要前先压缩脚本。仪器响应、EMRI 复振幅表、相位钟、时移统计和在浏览器内执行的似然均可从公开静态包获取。离线复算、数据处理代码和开发仓库凭据不属于公开包。浏览器仍能保存脚本，完整性校验只用于识别分发文件被改动的情况。

The workspace is minified before computing its content-addressed filename and subresource integrity digest. The public bundle includes instrument models, amplitude tables, phase coefficients, time-slide statistics and client-side likelihood code. Offline solvers, private verification recipes and credentials remain outside it. Integrity checks detect altered files. They cannot prevent copying.

### v4.9 仪器参数与公开范围 / Instrument settings and visibility

仪器台在当前标签页保存数值参数。分享链接可包含这些参数和公开事件、台站标识。浏览器会下载仪器模型、三维场景和公开应变数据。构建清单、压缩和哈希用于核对发布范围和完整性，无法禁止复制这些文件或克隆公开仓库。独立复算脚本与开发归档留在私有环境。

The workbench stores numeric settings in the current tab. Shared URLs may include these settings and public event and detector IDs. Instrument models, 3D assets and public strain data are downloadable. Packaging and checksums verify scope and integrity. Anyone can copy public artifacts and clone a public repository. Independent checks and development archives stay private.

### v5.0 数字孪生 / Digital twins

分享链接可以包含光学、推进器和反馈设置。仿真、导出与重放均在浏览器内完成。公开文件包括压缩的模型、轨道和已发布的应变数据。源映射、独立复核程序和开发归档保留在私有环境。静态发布无法阻止他人保存、分析或复制已分发的内容。

Shared URLs may include optical, thruster and feedback settings. Simulation, export and replay run in the browser. The public files contain minified models, orbits and published strain. Source maps, independent audit programs and development archives stay private. Anyone can save, inspect or copy the delivered static content.
