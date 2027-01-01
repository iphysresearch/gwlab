# 任务观测日历 / Observing schedule

[第 61 天 / Day 61](https://iphysresearch.github.io/gwlab/network/voyage41.html?schedule=drift&duty=100,100,100&day=61#w47) · [CSV](windows47.csv) · [仪器谱 / Spectra](NOISE.md) · [定位 / Sky inference](sky42.md)

### 试一试 / Explore

将光标移到第 61 天。太极与 LISA 的读出均为缺测，天琴仍可观测。将日历改为「设计噪声」，在同一时刻比较累计 SNR 和 90% 天区。在「噪声漂移」下，天琴这一段的光程与加速度噪声幅度分别乘以 1.6 与 1.1。点击色带选择时刻，方向键逐日移动，在 14 天窗口内逐小时移动。浅色光标显示当前时刻。窄缺口的显示宽度只作标记。

Seek to day 61. Taiji and LISA are offline and TianQin is observing. Compare the accumulated SNR and 90% sky area against design noise at the same epoch. Drift scales TianQin optical and acceleration noise amplitudes by 1.6 and 1.1 here. Click the ribbon to seek, or use arrows to step by a day (an hour in the 14-day view). A thin gap may occupy a minimum pixel width.

### 数据边界 / Scope

采用[设计噪声与光臂模型](NOISE.md)。LISA 每两周 7 小时维护借鉴 [Dey et al.](https://arxiv.org/abs/2104.12646)，第 7 天为自选起点。其他停机、噪声漂移和具体时刻都是压力测试假设，没有使用在轨遥测。太极每年第 60–63 天停机，随后 30 天光程与加速度噪声分别乘 1.15、1.8。天琴每年第 39–72 天使用上面的倍率。LISA 第 59.5–64 天连续停机替代其间的定期维护。天琴隔季开关独立生效。占空比在剩余未屏蔽时段上加权。若已列全缺口，请将三个滑块调为 100%。

These are [design spectra](NOISE.md) and simulated observing schedules. The seven-hour fortnightly LISA scenario follows [Dey et al.](https://arxiv.org/abs/2104.12646), with a chosen starting day. Additional outages and drift are hypothetical stress tests, with no flight telemetry. Each year Taiji goes offline on days 60–63, then has 30 days of optical and acceleration ASD scaled by 1.15 and 1.8. TianQin uses the scales above on days 39–72. LISA's extended outage on days 59.5–64 replaces the maintenance it contains. Alternating TianQin quarters still apply. Use 100% duty when the calendar accounts for all lost time.

### 积分 / Integration

$$S_{AE}(f,t)=o(t)^2 S_{OMS}(f)+g(t)^2 S_{acc}(f)+R(f) S_{fg}(f)$$

光程和加速度的倍率作用于各自的设计振幅谱，前景项保持独立。每个区间端点都成为积分节点。各星座独立按谐波频率求权重，用于累计信噪比与天区积分抽样。缺口期间信号相位继续推进，已获得的信息保留。零信号与缺测分别处理。色带按排班显示，源是否在频带内另计。读数是载波处等效仪器应变 ASD，不含混淆前景。

The optical and acceleration factors rescale separate amplitude spectra. Foreground power is independent. Integration cells split at every edge. Each mode gets its own frequency-dependent weight in the cumulative SNR and sky quadrature. Phase proceeds through gaps, with no data contribution. Calendar availability is independent of the source band. The displayed equivalent strain ASD at the reference carrier excludes foreground.

时变噪声采用分段平稳近似，忽略缺口引起的频谱泄漏与跨段噪声相关。短窗注入推断保留各自的独立假设。一段极短缺口前后的定位差可能小于天区抽样误差，宜比较两档采样。These are piecewise stationary forecasts without gap leakage or cross-window noise correlations. Separate short-window injection studies retain their own assumptions. Refine sky sampling when a short outage has a small effect.

### CSV

The header is `detector,start_d,end_d,oms_pm,acc_fm`. Use taiji, lisa or tianqin. Enter elapsed days in [0,1461] with left-closed, right-open intervals of at least one second. Optical and acceleration ASD levels use pm/√Hz and fm/s²/√Hz respectively, before spectral shaping. Use two zeros for a gap, otherwise 0.01–1000 per value. Up to 512 rows and 64,000 bytes. Overlaps within a detector are rejected. Missing intervals revert to design. CSV replaces the preset. The URL does not store it. Exported JSON includes normalized levels.

导入会替换预设，每行起止范围为第 0 至 1461 天，左闭右开，时长至少一秒。噪声填写频率整形前的光程与加速度幅度标度，单位分别为 pm/√Hz、fm/s²/√Hz。均为零代表缺口，否则各取 0.01–1000。最多 512 行、64,000 字节，同一个星座不允许重叠。未列时段使用设计值。网址不会保存文件，JSON 包含归一化结果。

## v4.8 任务设计窗口 / Mission design windows

[打开四年预测](https://iphysresearch.github.io/gwlab/network/voyage41.html?schedule=plan&years=4&day=1461#w47)。
这是一段共同的假想观测期。地球初始黄经为零，取秋分附近为相对第零天。按[天琴观测方案](https://admin.library.oapen.org/bitstream/handle/20.500.12657/60892/9789811258251.pdf?isAllowed=y&sequence=1#page=149)在每个 365.25 天模型年的 [70,160) 与 [252,344) 天打开观测窗，近似冬夏两季。关闭季节限制时天琴全年工作。按 [ESA LISA 定义报告](https://www.cosmos.esa.int/documents/15452792/15452811/LISA_DEFINITION_STUDY_REPORT_ESA-SCI-DIR-RP-002_Public%2B%281%29.pdf#page=72) 的大于 82% 设计预期，以 82% 为含维护损失的保守权重，不再叠加 7 小时维护。采用[太极设计](https://doi.org/10.1093/ptep/ptaa083)的几何和噪声模型，80% 窗内权重及推迟一年入网均为敏感性测试假设。各任务没有共同的已执行排班或遥测数据。重叠天数统计具备观测条件的窗口，未对随机停机做独立性假设。频段内累计信噪比平方和定位信息使用各自有效占空比。用户可单独调整权重。

The four-year common baseline is hypothetical. In each model year starting near September equinox, TianQin observes on days [70,160) and [252,344), approximating December–February and June–August. The seasonal switch can remove this constraint. LISA uses 82% as a conservative weight including maintenance, with no second duty penalty. Taiji's 80% weight and one-year delay are sensitivity assumptions. Overlap measures enabled windows before duty weighting. Integrated squared SNR and sky information use the live-time weights. No flight telemetry or committed joint operations calendar is implied.
