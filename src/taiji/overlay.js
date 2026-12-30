
// 太极空间引力波探测器叠加层
// 依赖页面已有的 window.__solar（camera / scene / controls / planets），
// 轨道数据来自 Triangle-Simulator 的 Orbit(OrbitData/MicroSateOrbitEclipticTCB)，见 window.__TAIJI_DATA__。
import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const SOLAR = window.__solar;
const DATA = window.__TAIJI_DATA__;
if (!SOLAR || !DATA) {
  console.error("[taiji] 缺少 __solar 或 __TAIJI_DATA__，叠加层未启动");
} else {
  startTaiji(SOLAR, DATA);
}

function startTaiji(S, DATA) {
  const AU_SCENE = 45; // 页面中地球轨道半径为 45 个场景单位，对应 1 AU
  const AU_M = 1.496e11;
  const C_LIGHT = 299792458.0;
  const SC_NAMES = ["S/C 1", "S/C 2", "S/C 3"];
  const ARM_PAIRS = [
    [0, 1, "L12"],
    [1, 2, "L23"],
    [2, 0, "L31"],
  ];
  const TWO_PI = Math.PI * 2;

  const M = DATA.lon.length;
  const LON = DATA.lon;
  const R = DATA.r; // [sample][sc][xyz]，单位 AU，黄道坐标系

  // ---------- 状态 ----------
  const state = {
    visible: true,
    laser: true,
    trail: true,
    follow: false,
    scale: 10, // 星座放大倍率，1 为真实比例
    leadDeg: 20, // 星座中心相对地球的相位角，正值表示领先地球
  };

  // ---------- 轨道插值（按星座中心的黄经查表，再做 Catmull-Rom 插值） ----------
  const tmpPos = new Float64Array(9);
  const clampI = (i) => (i < 0 ? 0 : i > M - 1 ? M - 1 : i);
  function sampleIndex(lam) {
    let lo = 0;
    let hi = M - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (LON[mid] <= lam) lo = mid;
      else hi = mid;
    }
    const span = LON[lo + 1] - LON[lo];
    return span > 0 ? lo + (lam - LON[lo]) / span : lo;
  }
  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function evalPos(s, out) {
    const i = clampI(Math.floor(s));
    const t = s - i;
    const a = clampI(i - 1);
    const b = clampI(i + 1);
    const c = clampI(i + 2);
    for (let k = 0; k < 9; k++) {
      const q = (k / 3) | 0;
      const w = k % 3;
      out[k] = catmull(R[a][q][w], R[i][q][w], R[b][q][w], R[c][q][w], t);
    }
  }

  // ---------- 场景对象 ----------
  const root = new THREE.Group();
  root.name = "TaijiRoot";
  S.scene.add(root);

  const scGroup = new THREE.Group();
  const linkGroup = new THREE.Group();
  const trailGroup = new THREE.Group();
  const angleGroup = new THREE.Group();
  root.add(scGroup, linkGroup, trailGroup, angleGroup);
  // 从相机一侧补光，避免卫星背对太阳时只剩剪影
  const fillLight = new THREE.DirectionalLight(0xffffff, 1.8);
  root.add(fillLight, fillLight.target);

  function makeDotTexture() {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.85)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }
  const dotTex = makeDotTexture();

  // 卫星模型：六棱柱主体 + 两个光学终端（指向另外两颗卫星），参照白皮书图 I.3
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.55, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.3, roughness: 0.7 });
  const mosaMat = new THREE.MeshStandardMaterial({ color: 0xaab3bd, metalness: 0.7, roughness: 0.35 });
  const hexGeo = new THREE.CylinderGeometry(1, 1, 0.5, 6, 1);
  const capGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.06, 6, 1);
  const mosaGeo = new THREE.CylinderGeometry(0.17, 0.22, 1.05, 14, 1);
  const hornGeo = new THREE.CylinderGeometry(0.1, 0.2, 0.34, 10, 1);
  const scNodes = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(hexGeo, bodyMat));
    for (const sgn of [1, -1]) {
      const cap = new THREE.Mesh(capGeo, darkMat);
      cap.position.y = sgn * 0.28;
      g.add(cap);
    }
    const mosa = [new THREE.Group(), new THREE.Group()];
    for (const m of mosa) {
      const tube = new THREE.Mesh(mosaGeo, mosaMat);
      tube.rotation.x = Math.PI / 2; // 圆柱默认沿 y 轴，转到沿局部 z 轴
      tube.position.z = 0.95;
      m.add(tube);
      g.add(m);
    }
    for (const ang of [Math.PI / 2, Math.PI / 2 + (TWO_PI / 3), Math.PI / 2 + (TWO_PI / 3) * 2]) {
      const horn = new THREE.Mesh(hornGeo, darkMat);
      horn.position.set(Math.cos(ang) * 1.02, -0.12, Math.sin(ang) * 1.02);
      horn.rotation.z = Math.PI / 2;
      horn.rotation.y = -ang;
      g.add(horn);
    }
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: dotTex, color: 0xbfe6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.renderOrder = 5;
    g.add(glow);
    g.userData = { mosa, glow };
    scGroup.add(g);
    scNodes.push(g);
  }

  // 激光链路：三条臂各一束红色光束，另加沿臂往返移动的光点（示意）
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const beams = ARM_PAIRS.map(() => {
    const mesh = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.renderOrder = 4;
    linkGroup.add(mesh);
    return mesh;
  });
  const photons = [];
  for (let a = 0; a < 3; a++) {
    for (let dir = 0; dir < 2; dir++) {
      for (let n = 0; n < 2; n++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: dotTex, color: 0xffd2a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        sp.renderOrder = 6;
        sp.userData = { a, dir, phase: n / 2 + dir * 0.25 };
        linkGroup.add(sp);
        photons.push(sp);
      }
    }
  }

  // 一年内的卫星轨迹：暗线为全程，亮线为已经走过的部分；虚线为星座中心轨迹
  const trailFull = [];
  const trailDone = [];
  for (let i = 0; i < 3; i++) {
    const mk = (color, opacity) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M * 3), 3));
      const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
      trailGroup.add(l);
      return l;
    };
    trailFull.push(mk(0x6fc3d8, 0.28));
    trailDone.push(mk(0xa8ecff, 0.9));
  }
  const gcTrail = (() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M * 3), 3));
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0xffb765, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0.4 }));
    trailGroup.add(l);
    return l;
  })();

  // 太阳-地球、太阳-太极连线，以及两者夹角的圆弧
  function makeDashed(color, opacity) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color, dashSize: 0.8, gapSize: 0.6, transparent: true, opacity }));
    angleGroup.add(l);
    return l;
  }
  const lineEarth = makeDashed(0x6fa8ff, 0.6);
  const lineTaiji = makeDashed(0xffa24a, 0.65);
  const ARC_N = 48;
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((ARC_N + 1) * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.85 }));
  angleGroup.add(arc);

  // ---------- 标签 ----------
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.top = "0px";
  labelRenderer.domElement.style.pointerEvents = "none";
  labelRenderer.domElement.style.zIndex = "20";
  document.body.appendChild(labelRenderer.domElement);
  function makeLabel(text, cls) {
    const div = document.createElement("div");
    div.className = "tj-label " + cls;
    div.textContent = text;
    const obj = new CSS2DObject(div);
    obj.center.set(0.5, 1);
    return obj;
  }
  const scLabels = SC_NAMES.map((n) => makeLabel(n, "tj-sc-label"));
  const gcLabel = makeLabel("太极", "tj-gc-label");
  const arcLabel = makeLabel("", "tj-arc-label");
  gcLabel.center.set(0.5, 0.5);
  for (const l of [...scLabels, gcLabel, arcLabel]) root.add(l);

  // ---------- 控制面板 ----------
  const panel = document.getElementById("display-controls");
  const box = document.createElement("div");
  box.className = "tj-box";
  box.innerHTML =
    '<div class="ctl-label">太极空间引力波探测器</div>' +
    '<div class="toggle-row">' +
    '<button id="tj-show" class="grid-toggle-btn active" type="button">显示太极 ✓</button>' +
    '<button id="tj-follow" class="grid-toggle-btn" type="button">跟随太极</button>' +
    "</div>" +
    '<div class="toggle-row">' +
    '<button id="tj-laser" class="grid-toggle-btn active" type="button">激光链路 ✓</button>' +
    '<button id="tj-trail" class="grid-toggle-btn active" type="button">一年轨道 ✓</button>' +
    "</div>" +
    '<div class="speed-row"><span class="speed-txt">星座放大</span>' +
    '<input type="range" id="tj-scale" min="1" max="40" step="1" value="' + state.scale + '">' +
    '<span class="speed-val" id="tj-scale-val">×' + state.scale + "</span></div>" +
    '<div class="speed-row"><span class="speed-txt">相对地球相位</span>' +
    '<input type="range" id="tj-lead" min="-60" max="60" step="1" value="' + state.leadDeg + '">' +
    '<span class="speed-val" id="tj-lead-val">' + state.leadDeg + "°</span></div>" +
    '<div class="tj-info">' +
    '<span class="k">相位映射日</span><span class="v" id="tj-v-day">--</span>' +
    '<span class="k">臂长 L12 / L23 / L31</span><span class="v" id="tj-v-arms">--</span>' +
    '<span class="k">三臂平均几何光时</span><span class="v" id="tj-v-ltt">--</span>' +
    '<span class="k">星座中心日心距离</span><span class="v" id="tj-v-r">--</span>' +
    '<span class="k">星座中心与地球距离</span><span class="v" id="tj-v-earth">--</span>' +
    "</div>" +
    '<div class="tj-note">本页为相位映射演示，调角会改变样本日。光点仅示意流向。进入太极编队可按轨道日查看数据。</div>';
  const tips = panel && panel.querySelector(".tips");
  if (tips) panel.insertBefore(box, tips);
  else if (panel) panel.appendChild(box);

  const $ = (id) => document.getElementById(id);
  function setBtn(btn, on, textOn, textOff) {
    btn.classList.toggle("active", on);
    btn.textContent = on ? textOn : textOff;
  }
  function syncButtons() {
    setBtn($("tj-show"), state.visible, "显示太极 ✓", "显示太极");
    setBtn($("tj-laser"), state.laser, "激光链路 ✓", "激光链路");
    setBtn($("tj-trail"), state.trail, "一年轨道 ✓", "一年轨道");
    setBtn($("tj-follow"), state.follow, "跟随太极 ✓", "跟随太极");
  }
  $("tj-show").addEventListener("click", () => {
    state.visible = !state.visible;
    if (!state.visible) stopFollow();
    syncButtons();
  });
  $("tj-laser").addEventListener("click", () => {
    state.laser = !state.laser;
    syncButtons();
  });
  $("tj-trail").addEventListener("click", () => {
    state.trail = !state.trail;
    syncButtons();
  });
  $("tj-follow").addEventListener("click", () => {
    if (state.follow) stopFollow();
    else if (state.visible) startFollow();
  });
  $("tj-scale").addEventListener("input", (e) => {
    const k = parseFloat(e.target.value);
    if (state.follow && fly === null && lastGc) {
      // 跟随时让相机距离随星座一起缩放
      S.camera.position.sub(lastGc).multiplyScalar(k / state.scale).add(lastGc);
    }
    state.scale = k;
    $("tj-scale-val").textContent = "×" + k;
    rebuildTrails();
  });
  $("tj-lead").addEventListener("input", (e) => {
    state.tripDay = undefined;
    state.leadDeg = parseInt(e.target.value, 10);
    $("tj-lead-val").textContent = state.leadDeg + "°";
  });

  // ---------- 相机跟随 ----------
  let fly = null;
  const lastGc = new THREE.Vector3();
  let hasLastGc = false;
  const dbg = window.__solarDbg || {};
  function stopFollow() {
    state.follow = false;
    fly = null;
    syncButtons();
  }
  function startFollow() {
    S.cancelFly();
    state.follow = true;
    fly = { elapsed: 0, dur: 1.1, fromCam: S.camera.position.clone(), fromTarget: S.controls.target.clone() };
    syncButtons();
  }
  // 用户改用页面自带的视角按钮时，让出相机控制权
  const viewBtns = document.getElementById("view-btns");
  if (viewBtns) viewBtns.addEventListener("click", () => stopFollow(), true);

  S.camera.near = 0.02;
  S.camera.updateProjectionMatrix();

  // ---------- 轨迹重建（仅放大倍率改变时） ----------
  function rebuildTrails() {
    const k = state.scale;
    for (let i = 0; i < M; i++) {
      const cx = (R[i][0][0] + R[i][1][0] + R[i][2][0]) / 3;
      const cy = (R[i][0][1] + R[i][1][1] + R[i][2][1]) / 3;
      const cz = (R[i][0][2] + R[i][1][2] + R[i][2][2]) / 3;
      const gx = cx * AU_SCENE;
      const gy = cz * AU_SCENE;
      const gz = -cy * AU_SCENE;
      for (let s = 0; s < 3; s++) {
        const x = gx + (R[i][s][0] - cx) * AU_SCENE * k;
        const y = gy + (R[i][s][2] - cz) * AU_SCENE * k;
        const z = gz - (R[i][s][1] - cy) * AU_SCENE * k;
        trailFull[s].geometry.attributes.position.setXYZ(i, x, y, z);
        trailDone[s].geometry.attributes.position.setXYZ(i, x, y, z);
      }
      gcTrail.geometry.attributes.position.setXYZ(i, gx, gy, gz);
    }
    for (const l of [...trailFull, ...trailDone, gcTrail]) {
      l.geometry.attributes.position.needsUpdate = true;
      l.geometry.computeBoundingSphere();
    }
    gcTrail.computeLineDistances();
  }
  rebuildTrails();

  // ---------- 每帧更新 ----------
  const earth = S.planets.find((p) => p.data && p.data.name === "地球");
  const scPos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const gcPos = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const dirs = [new THREE.Vector3(), new THREE.Vector3()];
  const realArm = [0, 0, 0]; // 真实臂长 [m]
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _x = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const clock = new THREE.Clock();
  let frame = 0;
  let infoTimer = 0;
  let photonTime = 0;
  let labelsOn = true;

  function setBeam(mesh, a, b, radius) {
    _a.addVectors(a, b).multiplyScalar(0.5);
    mesh.position.copy(_a);
    _b.subVectors(b, a);
    const len = _b.length();
    mesh.scale.set(radius, len, radius);
    mesh.quaternion.setFromUnitVectors(UP, _b.normalize());
  }

  function updateInfo() {
    const elDay = $("tj-v-day");
    if (!elDay) return;
    const rAu = Math.hypot(gcR[0], gcR[1], gcR[2]);
    let lSum = 0;
    const armsTxt = [];
    for (let a = 0; a < 3; a++) {
      lSum += realArm[a];
      armsTxt.push((realArm[a] / 1e7).toFixed(1));
    }
    let dEarth = NaN;
    if (earth && earth.orbitGroup) dEarth = gcPos.distanceTo(earth.orbitGroup.position) / AU_SCENE;
    elDay.textContent = (Number.isFinite(state.tripDay) ? "联动快照 · 第 " : "第 ") + (state.idx / DATA.samplesPerDay).toFixed(1) + " 天";
    $("tj-v-arms").textContent = armsTxt.join(" / ") + " 万公里";
    $("tj-v-ltt").textContent = (lSum / 3 / C_LIGHT).toFixed(2) + " 秒";
    $("tj-v-r").textContent = rAu.toFixed(4) + " AU";
    $("tj-v-earth").textContent = isNaN(dEarth) ? "--" : dEarth.toFixed(3) + " AU（" + (dEarth * AU_M / 1e7).toFixed(0) + " 万公里）";
  }
  const gcR = [0, 0, 0]; // 星座中心的日心黄道坐标 [AU]

  function update(dt) {
    frame++;
    // 以地球在页面中的相位角为时间基准，使太极与地球保持设定的相位差
    const th = earth ? earth.angle : 0;
    const lead = THREE.MathUtils.degToRad(state.leadDeg);
    const lam = DATA.lon0 + ((((th + lead - DATA.lon0) % TWO_PI) + TWO_PI) % TWO_PI);
    state.idx = Number.isFinite(state.tripDay) ? state.tripDay * DATA.samplesPerDay : sampleIndex(lam);
    evalPos(state.idx, tmpPos);

    const k = state.scale;
    const cx = (tmpPos[0] + tmpPos[3] + tmpPos[6]) / 3;
    const cy = (tmpPos[1] + tmpPos[4] + tmpPos[7]) / 3;
    const cz = (tmpPos[2] + tmpPos[5] + tmpPos[8]) / 3;
    gcR[0] = cx;
    gcR[1] = cy;
    gcR[2] = cz;
    gcPos.set(cx * AU_SCENE, cz * AU_SCENE, -cy * AU_SCENE);
    const armScene = ((DATA.armNominalM / AU_M) * AU_SCENE * k);
    const scR = Math.max(0.045, armScene * 0.05);
    const px = (S.camera.position.distanceTo(gcPos) * 1.155) / window.innerHeight; // 约 1 像素对应的场景长度
    for (let i = 0; i < 3; i++) {
      const o = i * 3;
      scPos[i].set(
        gcPos.x + (tmpPos[o] - cx) * AU_SCENE * k,
        gcPos.y + (tmpPos[o + 2] - cz) * AU_SCENE * k,
        gcPos.z - (tmpPos[o + 1] - cy) * AU_SCENE * k
      );
    }

    // 星座平面法向
    normal.subVectors(scPos[1], scPos[0]).cross(_a.subVectors(scPos[2], scPos[0])).normalize();
    if (normal.y < 0) normal.negate();

    // 卫星位置与姿态：两个光学终端分别指向另外两颗卫星
    const glowSize = Math.max(scR * 3.2, px * 16);
    for (let i = 0; i < 3; i++) {
      const g = scNodes[i];
      g.position.copy(scPos[i]);
      g.scale.setScalar(scR);
      let m = 0;
      for (let j = 0; j < 3; j++) {
        if (j === i) continue;
        dirs[m].subVectors(scPos[j], scPos[i]);
        dirs[m].addScaledVector(normal, -dirs[m].dot(normal)).normalize();
        m++;
      }
      _x.crossVectors(normal, dirs[0]).normalize();
      _m.makeBasis(_x, normal, dirs[0]);
      g.quaternion.setFromRotationMatrix(_m);
      const ang = Math.atan2(normal.dot(_a.crossVectors(dirs[0], dirs[1])), dirs[0].dot(dirs[1]));
      g.userData.mosa[0].rotation.y = 0;
      g.userData.mosa[1].rotation.y = ang;
      const gs = glowSize / scR;
      g.userData.glow.scale.set(gs, gs, 1);
      scLabels[i].position.copy(scPos[i]).addScaledVector(UP, scR * 2.8);
    }

    gcLabel.position.copy(gcPos).addScaledVector(UP, armScene * 0.1);
    _b.subVectors(S.camera.position, gcPos).normalize();
    fillLight.position.copy(gcPos).addScaledVector(_b, 10);
    fillLight.target.position.copy(gcPos);

    // 激光链路与光点
    const beamR = Math.max(px * 1.5, 0.012);
    if (document.getElementById("play-btn").classList.contains("active")) photonTime += dt;
    for (let a = 0; a < 3; a++) {
      const [i, j] = ARM_PAIRS[a];
      setBeam(beams[a], scPos[i], scPos[j], beamR);
      realArm[a] = Math.hypot(tmpPos[i * 3] - tmpPos[j * 3], tmpPos[i * 3 + 1] - tmpPos[j * 3 + 1], tmpPos[i * 3 + 2] - tmpPos[j * 3 + 2]) * AU_M;
    }
    const dotSize = Math.max(px * 7, beamR * 5);
    for (const p of photons) {
      const [i, j] = ARM_PAIRS[p.userData.a];
      const f = (photonTime * 0.45 + p.userData.phase) % 1;
      const from = p.userData.dir === 0 ? scPos[i] : scPos[j];
      const to = p.userData.dir === 0 ? scPos[j] : scPos[i];
      p.position.lerpVectors(from, to, f);
      p.scale.set(dotSize, dotSize, 1);
    }

    // 轨迹进度
    const count = Math.min(M, Math.max(2, Math.floor(state.idx) + 1));
    for (let s = 0; s < 3; s++) trailDone[s].geometry.setDrawRange(0, count);

    // 太阳-地球、太阳-太极夹角
    const arcR = 34;
    const thE = th % TWO_PI;
    const offset = Math.atan2(cy,cx)-thE;
    const shownLead = Number.isFinite(state.tripDay) ? Math.atan2(Math.sin(offset),Math.cos(offset)) : lead;
    lineEarth.geometry.attributes.position.setXYZ(0, 0, 0, 0);
    lineEarth.geometry.attributes.position.setXYZ(1, earth ? earth.orbitGroup.position.x : 0, 0, earth ? earth.orbitGroup.position.z : 0);
    lineEarth.geometry.attributes.position.needsUpdate = true;
    lineEarth.computeLineDistances();
    lineTaiji.geometry.attributes.position.setXYZ(0, 0, 0, 0);
    lineTaiji.geometry.attributes.position.setXYZ(1, gcPos.x, 0, gcPos.z);
    lineTaiji.geometry.attributes.position.needsUpdate = true;
    lineTaiji.computeLineDistances();
    for (let n = 0; n <= ARC_N; n++) {
      const ang = thE + (shownLead * n) / ARC_N;
      arcGeo.attributes.position.setXYZ(n, Math.cos(ang) * arcR, 0.2, -Math.sin(ang) * arcR);
    }
    arcGeo.attributes.position.needsUpdate = true;
    arcGeo.computeBoundingSphere();
    const mid = thE + shownLead / 2;
    arcLabel.position.set(Math.cos(mid) * (arcR + 2.6), 0.2, -Math.sin(mid) * (arcR + 2.6));
    arcLabel.element.textContent = Number.isFinite(state.tripDay) ? "太极快照 · 太阳系比例示意" : state.leadDeg === 0 ? "相位差 0°" : "太极" + (state.leadDeg > 0 ? "领先" : "落后") + "地球 " + Math.abs(state.leadDeg) + "°";

    // 显示开关
    root.visible = state.visible;
    linkGroup.visible = state.laser;
    trailGroup.visible = state.trail;
    if (frame % 15 === 1) {
      const btn = document.getElementById("toggle-labels-btn");
      labelsOn = !(btn && !btn.classList.contains("active"));
    }
    const showLabels = state.visible && labelsOn;
    const armLenPx = armScene / px; // 一条臂在屏幕上的像素长度
    const showScLabels = showLabels && armLenPx > 110;
    for (let i = 0; i < 3; i++) scLabels[i].visible = showScLabels;
    gcLabel.visible = showLabels && !showScLabels;
    arcLabel.visible = showLabels;
    if (!showLabels) labelRenderer.render(root, S.camera);

    // 相机跟随
    if (state.follow) {
      if (dbg.followKey !== undefined && dbg.followKey !== "free") {
        stopFollow();
      } else if (fly) {
        fly.elapsed += dt;
        const u = Math.min(1, fly.elapsed / fly.dur);
        const e = u * u * (3 - 2 * u);
        _b.subVectors(fly.fromCam, gcPos).normalize();
        if (_b.y < 0.45) {
          _b.y = 0.45;
          _b.normalize();
        }
        _a.copy(gcPos).addScaledVector(_b, armScene * 2.6 + 1.5);
        S.camera.position.lerpVectors(fly.fromCam, _a, e);
        S.controls.target.lerpVectors(fly.fromTarget, gcPos, e);
        if (u >= 1) fly = null;
      } else if (hasLastGc) {
        _b.subVectors(gcPos, lastGc);
        S.camera.position.add(_b);
        S.controls.target.add(_b);
      }
    }
    lastGc.copy(gcPos);
    hasLastGc = true;

    infoTimer += dt;
    if (infoTimer > 0.15) {
      infoTimer = 0;
      updateInfo();
    }
  }

  window.addEventListener("resize", () => {
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
  });

  (function loop() {
    requestAnimationFrame(loop); if(window.__gwLocal){clock.getDelta();return;}
    const dt = Math.min(clock.getDelta(), 0.1);
    update(dt);
    if (root.visible && labelsOn) labelRenderer.render(root, S.camera);
  })();

  window.__taiji = { state, root, gcPos, scPos, scNodes, labelRenderer, stopFollow };
}

