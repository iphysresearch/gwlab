"""MOSA-only wavefront sensor and GRS cutaway. Apply after taiji24."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def apply(s):
    def replace(anchor, value):
        nonlocal s
        n = s.count(anchor)
        if n != 1:
            raise ValueError(f'Expected one Taiji25 anchor {anchor[:54]!r}, found {n}')
        s = s.replace(anchor, value, 1)

    if 'id="gw-r-dws"' in s:
        if '借鉴 LISA 原理' in s or 'const dws25=' not in s:
            raise ValueError('Partial Taiji25 installation')
        return s
    replace('借鉴 LISA 原理，布局为示意。', '光路与尺寸为示意。')
    replace('光路借鉴 LISA 原理。', '光路为示意。')
    replace('参考 Olaf Hartwig（2021）LISA 博士论文图 3.5、3.6 与 5.1，非太极工程图。</p>',
            '光路参考 Olaf Hartwig（2021）博士论文图 3.5、3.6 与 5.1。</p>'
            '<p><b>波前指向</b>　在太极漫游的 MOSA 视图打开「波前指向」，从入射侧观察星间读出的四象限光电探测器。'
            '设入射光相对本地光沿右、上方向的小倾角为 <i>θ</i><sub>x</sub>、<i>θ</i><sub>y</sub>。'
            '扣除公共拍频相位后，理想平面波的相位差为 <i>φ</i>(<i>x</i>, <i>y</i>) ≈ '
            '2π(<i>xθ</i><sub>x</sub> + <i>yθ</i><sub>y</sub>)/<i>λ</i>。'
            '用每个象限的一个点近似读数。左右、上下分别取半面的平均相位再相减。'
            '示例忽略光斑加权、像差、指向控制和倾斜到光程的耦合，不改变星间频移与 TDI。</p>')
    trigger = '<button id="gw-r-open" aria-controls="gw-r-scope" aria-expanded="false">事件与读数</button>'
    replace(trigger, trigger + '\n   <button id="gw-r-dwsToggle" aria-controls="gw-r-dws" aria-expanded="false" hidden>波前指向</button>')
    foot = '<div class="r-foot">'
    replace(foot, (ROOT/'sensor.html').read_text() + foot)
    css = '/* Scene controls are rendered only on demand.'
    replace(css, (ROOT/'sensor.css').read_text() + css)
    insert = "ui('open').onclick=()=>{panel.classList.toggle('scopeOpen');needs=true}"
    replace(insert, (ROOT/'sensor.js').read_text() + insert)
    hud = "set('scale',dim[n])"
    replace(hud, hud + "\n    dws25.show(sp&&n===3&&!nextRoute)")
    leave = "const old=restore,n=focus(),sp=R.route==='space'"
    replace(leave, leave+"\n   dws25.show(false)")
    tick = "if(teach.active){teach.tick(dt);return}"
    replace(tick, "if(teach.active||infer.active||lab.active||chain.active||sync6.joint)dws25.show(false)\n    "+tick)
    mount = 'const diode=group(base,x,Y,1.469)'
    replace("function gwInside4(scene,space,tour=false){",
            "const iscDws25={active:false,tints:{}}\nfunction gwInside4(scene,space,tour=false){")
    replace('for(const x of [tx,ref,tm]){', 'const qpd25={}\n   for(const x of [tx,ref,tm]){')
    replace("const shift=measured?.recv? .10*Math.tanh(measured.recv/3e-12) : 0", """
     const enabled=tour&&iscDws25.active
     qpd25.ring.visible=enabled
     for(const key of 'ABCD'){
       const m=qpd25[key].material
       m.color.set(enabled?iscDws25.tints[key]:0x165c7d)
       m.emissive.copy(m.color).multiplyScalar(enabled ? .73 : 0)
     }
     const shift=measured?.recv? .10*Math.tanh(measured.recv/3e-12) : 0""")
    replace(mount, mount + "\n     if(x===tx)diode.name='Taiji-ISC-QPD'")
    mark = "box(diode,steel,0,0,-.221,.014,.332,.01)"
    replace(mark, mark + '\n' + (ROOT/'quadrants.js').read_text())
    cage = 'const cage=group(base,cu,Y,Z)'
    replace(cage, cage + "\n   cage.name='Taiji-GRS-cutaway'")
    aperture = "ring(cage,gold,-.829,0,0,.195,.014,'x')"
    replace(aperture, aperture + """
   // Two recessed, electrically isolated sensing pads on the cutaway face.
   // Keep the optical port (beam along X) and the test mass envelope clear.
   for(const sign of [-1,1]){
     const y=sign*.451
     box(cage,black,-.759,y,0,.074,.322,.655,satin)
     box(cage,gold,-.712,y,0,.015,.284,.612)
     box(cage,0xc88c37,-.803,y,0,.015,.25,.567)
     for(const k of [-1,1]){
       box(cage,mid,-.792,y,k*.342,.106,.304,.042)
       drum(cage,steel,-.856,y,k*.342,.04,.03,'x',polish,8)
     }
   }
   // Open top and front to expose the clearance around the free mass.
   box(cage,black,.696,0,.034,.056,1.277,.606,satin)
   for(const side of [-1,1]){
     box(cage,gold,.662,side*.319,.034,.018,.584,.552)
   }""")
    if '借鉴 LISA 原理' in s:
        raise ValueError('Stale MOSA caption')
    return s


if __name__ == '__main__':
    source = ROOT.parents[2]/'dist/gwlab-v2.0/legacy/gwlab-v1.7.html'
    (ROOT/'public').mkdir(exist_ok=True)
    out = apply(source.read_text())
    assert apply(out) == out
    (ROOT/'public/preview.html').write_text(out)
