import{ranges49 as L,href49 as v}from"./state49.mjs";import{attitude as I}from"./control49-model.mjs";import{optical49 as V}from"./optical49-model.mjs";const u=[["contrast","相干重叠系数","Field overlap",""],["lo","本振光功率","Local oscillator","mW"],["quantum","光电量子效率","Quantum efficiency",""],["read","电子学电流噪声","Electronic noise","pA/√Hz"]];const S=[[["#80e8ff","M24 148H277"],["#ffbc66","M232 78H277V148"],["#b9f6ff","M277 148V258"]],[["#76eac0","M463 25V148H424"],["#ffbc66","M232 78H424V148"],["#76eac0","M424 148V258"]],[["#ffbc66","M232 78H512V128H681"],["#cfadff","M681 148H555V258"],["#76eac0","M463 25V52H555V148"]]];const T=`<svg viewBox="0 0 760 326" role="img">
 <defs>
 <pattern id="bolts49" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.35" fill="#4c758a" opacity=".46"/></pattern>
 <linearGradient id="barrel49" x2="0" y2="1"><stop stop-color="#527f94"/><stop offset=".32" stop-color="#9dbbcb"/><stop offset=".48" stop-color="#43647b"/><stop offset="1" stop-color="#0d2d41"/></linearGradient>
 <linearGradient id="gold49" x2=".9" y2="1"><stop stop-color="#ffda8f"/><stop offset="1" stop-color="#b77128"/></linearGradient>
 </defs>
 <path d="M202 39H585L608 62V252L582 278H212L189 255V54Z" stroke="#4b7086" stroke-width="3" fill="#112f42"/>
 <path d="M202 39H585L608 62V252L582 278H212L189 255V54Z" fill="url(#bolts49)"/>
 <path d="M45 98L156 132H184V184H156L45 218Z" fill="url(#barrel49)" stroke="#86b1c5"/>
 <ellipse cx="45" cy="158" rx="17" ry="60" fill="#0c2236" stroke="#a6c8d7" stroke-width="4"/>
 <ellipse cx="45" cy="158" rx="12" ry="49" fill="#071a2a" stroke="#5187a4" stroke-width="2"/>
 <path d="M189 161H15L26 156M15 161L26 166" stroke="#ffbc66" stroke-width="2" fill="none"/>
 <path d="M145 141L155 148L145 155" stroke="#83e7ff" stroke-width="2" fill="none"/>
 <rect x="196" y="66" width="48" height="24" rx="4" fill="url(#barrel49)" stroke="#ffc583"/>
 <rect x="631" y="84" width="105" height="105" rx="6" fill="#0c1722" stroke="#55839c" stroke-width="4"/>
 <path d="M646 123V98H721V175H646V155" fill="none" stroke="#b6d5d9" stroke-width="4"/>
 <rect x="680" y="110" width="34" height="56" fill="url(#gold49)" stroke="#ffe2a6"/>
 <path d="M463 25C464 13 494 14 504 14H535" fill="none" stroke="#76eac0" stroke-width="3"/>
 ${S.map(l=>'<g class="path49">'+l.map(([t,p])=>'<path d="'+p+'" fill="none" stroke="'+t+'" stroke-width="3"/><path class="trace49" d="'+p+'" fill="none" stroke="white"/>').join("")+"</g>").join("")}
 ${[277,424,555].map((l,t)=>`<g transform="translate(${l},148)">
  <rect x="-14" y="-14" width="28" height="28" rx="3" fill="#579bb487" stroke="#a2deed"/>
  <path d="M-14 -14L14 14" stroke="#c7f8ff" stroke-width="3"/>
  <circle cy="108" r="21" fill="#071b2b" stroke="#7c9cad" stroke-width="3"/>
  <circle cy="108" r="14" stroke="${["#80e8ff","#76eac0","#cfadff"][t]}" stroke-width="2" fill="none"/>
  <path d="M-14 108H14M0 94V122" stroke="#6d92a5" stroke-width="2"/>
 </g>`).join("")}
 <g text-anchor="middle"><text x="100" y="254"/><text x="320" y="26"/><text x="684" y="222"/>
 <text x="220" y="114"/><text x="589" y="23"/><text x="277" y="306"/><text x="424" y="306"/><text x="555" y="306"/></g>
</svg>`;function R(l,{tr:t,set:p}){l.innerHTML=`<section id="mosa49"><div class="cap49"><h2></h2><div class="paths49"><button>ISI</button><button>RFI</button><button>TMI</button></div></div>
 <div class="board49"><div class="scheme49">${T}<p id="explain49"></p></div>
 <div><h3 id="mix49"></h3><div class="knob49"></div><p id="rx49"></p></div></div>
 <div id="budget49"></div><div class="spectrum49"><i></i><i></i><i></i></div>
 <p id="var49"></p><p id="limit49"></p>
 <div class="go49"><a href="optical49.md"></a><a id="point49"></a><a id="propagate49"></a></div></section>`;const e=o=>l.querySelector(o),h=o=>[...l.querySelectorAll(o)];let n,d=0;e(".knob49").innerHTML=u.map(([o])=>{const[i,r,c]=L.opt[o];return`<div><label for="op49-${o}"><span></span><output></output></label><input type="range" id="op49-${o}" min="${i}" max="${r}" step="${c}"></div>`}).join("");for(const[o]of u)e("#op49-"+o).oninput=i=>p("opt",{[o]:+i.target.value});const x=h(".paths49 button");function m(){const o=[["星间干涉 · 远端光与本振拍频，读出星间相位。发射与接收共用望远镜，箭头仅标本平台。","Interspacecraft · Remote light beats with the local oscillator. The telescope both sends and receives."],["参考干涉 · 同星另一平台经光纤送入参考光，测量两台本地激光器的相位差。","Reference · Light from the other bench on this spacecraft measures the phase difference between the two local lasers."],["检验质量干涉 · 检验质量反射光与同星光纤参考光拍频，TMI − RFI 保留双程位移信号。","Test mass · Reflected light beats with the backlink. TMI − RFI retains the double-pass displacement."]];x.forEach((i,r)=>i.setAttribute("aria-pressed",r===d));h(".path49").forEach((i,r)=>i.classList.toggle("live49",r===d));e("#explain49").textContent=t(...o[d]);e("svg").setAttribute("aria-label",t(...o[d]))}x.forEach((o,i)=>o.onclick=()=>{d=i;m()});function M(o){n=o;const i=V(n),r=I(n),c=a=>String(+a.toPrecision(4));e("h2").textContent=t("MOSA · 一套组件，三路读出","MOSA · Three interferometers per bench");const w=[["双向望远镜","Telescope"],["光学平台","Optical bench"],["引力基准","GRS"],["本振","LO"],["同星光纤","Backlink"],["星间","ISI"],["参考","RFI"],["检验质量","TMI"]];h("svg text").forEach((a,s)=>a.textContent=t(...w[s]));m();e("#mix49").textContent=t("星间平衡外差读出","Balanced interspacecraft readout");for(const[a,s,y,H]of u){const b=e("#op49-"+a);b.value=n.opt[a];b.previousSibling.firstChild.textContent=t(s,y);b.previousSibling.lastChild.textContent=n.opt[a]+" "+H}e("#rx49").textContent=t("差分拍频峰值 ","Peak beat current ")+c(i.peak*1e6)+" µA · "+t("相位读出 ","Phase ASD ")+c(i.phase*1e6)+" µrad/√Hz";const f=[i.shotM,i.elecM,r.pathASD,Math.hypot(i.totalM,r.pathASD)];const g=[t("散粒噪声","Shot noise"),t("电子学","Electronics"),t("指向耦合","Tilt to length"),t("总等效光程","Total path ASD")];e("#budget49").innerHTML=f.map((a,s)=>"<div><span>"+g[s]+"</span><b>"+c(a*1e12)+" pm/√Hz</b></div>").join("");const k=f.slice(0,3).map(a=>100*(a/f[3])**2);h(".spectrum49 i").forEach((a,s)=>a.style.width=k[s]+"%");e("#var49").textContent=n.free.f+" mHz · "+t("噪声功率占比 ","Fraction of noise power ")+k.map((a,s)=>g[s]+" "+c(a)+"%").join(" · ");e("#limit49").textContent=t("上方切换光路，数值始终对应星间通道。独立噪声按功率相加，未计激光频噪与时钟噪声。光学布局和光速为示意。","The switches trace optical paths. The budget always refers to ISI. Independent powers add, before laser and clock noise. Paths and pulse speeds are schematic.");e(".go49 a").textContent=t("读出公式与参考资料","Readout model & references");e("#point49").textContent=t("调节姿控与指向 →","Adjust pointing control →");e("#point49").href=v("?lab=free#detail49",n);e("#propagate49").textContent=t("送入 18 路测量与 TDI →","Propagate through 18 readouts & TDI →");e("#propagate49").href=v("../tdi/instrument.html#chain49",n);e("#mosa49").dataset.asd=f[3]}return M}export{R as mount};
