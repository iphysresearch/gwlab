window.GWEnglish.add({
 "分布式数值相对论 · GWLab":"Distributed numerical relativity · GWLab",
 "分布式数值相对论":"Distributed numerical relativity",
 "在同一台机器上分区推进双黑洞初值，检查重启后数值解能否复现。":"Evolve binary black hole initial data across MPI ranks on one node and check reproducibility after restart.",
 "查看 SXS 双黑洞视界 ↗":"View SXS apparent horizons ↗",
 "正在读取核验记录…":"Loading the comparison…",
 "核验记录加载失败，请刷新重试。":"Could not load the comparison. Reload to retry.",
 "双黑洞的坐标间距":"Binary coordinate separation",
 "坐标时刻":"Coordinate time","穿刺点间距":"Puncture separation","活动网格块":"Active mesh blocks",
 "选择输出帧":"Select a snapshot",
 "点为实际输出，连线仅辅助阅读。时间与间距以总质量 M 为单位，间距依赖坐标规范。此段独立演化尚未到达并合。":"Markers are saved snapshots. Lines guide the eye. Time and gauge-dependent coordinate separation are in units of total mass M. This independent evolution ends before merger.",
 "回看前一段重启实验 ↗":"Review the previous restart test ↗",
 "重启后，数值解还一致吗？":"Do the solutions agree after restart?",
 "对照实验":"Run comparison","固定分区 · 2 → 2":"Fixed decomposition · 2 → 2","重新分区 · 2 → 4":"Redistribution · 2 → 4",
 "比较区间":"Comparison interval","不同的场值":"Differing entries","场值最大绝对差":"Max. absolute difference",
 "场值均方根差":"RMS difference","最大轨迹偏差":"Max. tracker deviation",
 "按网格位置配对 22 个单精度演化场，轨迹单独比较。不同变量的尺度各异，绝对差仅用于复现检查。":"We pair 22 FP32 fields by mesh location and compare tracks separately. Absolute differences across fields of different scales only test reproducibility.",
 "长时程资源估算":"Long-run resource estimate",
 "按初始网格均分，每 50 M 输出一次并保留三份检查点。未计通信、额外缓冲区和自适应加密峰值。此处为预算，尚未执行多节点长旋近。":"Assumes balanced initial blocks, output every 50 M and three checkpoints. Communication, extra buffers and AMR peaks are excluded. The multi-node inspiral is still a projection.",
 "基础网格":"Base grid","MPI 进程数":"MPI ranks","单进程最大负载下限":"Peak rank memory floor",
 "总工作内存下限":"Total memory floor","单份检查点":"One checkpoint","预计归档占用":"Archive estimate",
 "核验记录 · JSON":"Comparison data · JSON","MPI 复算与 Slurm 脚本 ↗":"MPI replay and Slurm scripts ↗","数据与文献 ↗":"Data and references ↗"
})
window.GWEnglish.add({
 "细网格双精度场值差异计数":"Differing FP64 entries on the fine mesh",
 "演化步":"Cycle","网格内部":"Interior","幽灵区":"Ghost cells",
 "幽灵区为相邻块交换边界数据所用的网格层。表中只计数值差异，未确定误差来源。":"Ghost layers hold boundary data shared between mesh blocks. The counts alone do not establish the cause of the differences.",
 "每进程网格块":"Blocks per rank"
})

window.GWEnglish.add({
 '数值相对论归档 · GWLab':'Numerical relativity archive · GWLab',
 '数值相对论归档':'Numerical relativity archive',
 '比较波形、余留黑洞与约束残差随分辨率的变化。':'Explore how resolution affects the waveform, remnant and constraint residuals.',
 'MPI · 重启与重分区':'MPI · Restarts and repartitioning'
})
