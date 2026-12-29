// SXS:BBH:0305 / Lev6, t in code units. Mesh rows run from +z to -z.
// Rotation of the mesh parameter origin is stored separately from deformation.
function decodeHorizons23(data) {
  const little = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function unpack(src, Type) {
    const binary = atob(src), size = Type.BYTES_PER_ELEMENT;
    const raw = new Uint8Array(binary.length);
    if (little) {
      for (let i=0; i<raw.length; ++i) raw[i]=binary.charCodeAt(i);
    } else {
      for (let i=0; i<raw.length; ++i) raw[i^ (size-1)]=binary.charCodeAt(i);
    }
    return new Type(raw.buffer);
  }
  function bracket(arr,t) {
    let lo=0, hi=arr.length-1;
    while (hi-lo>1) {
      const mid=(lo+hi)>>>1;
      if (arr[mid]<=t) lo=mid;
      else hi=mid;
    }
    return lo;
  }
  function object(v) {
    const t=unpack(v.times,Float64Array), s=unpack(v.series,Float32Array);
    const q=unpack(v.q,Uint16Array), keys=v.keys;
    const {nt,np,base,step}=v,n=nt*np, block=5*n;
    if (q.length!==keys.length*block || s.length!==13*t.length) throw Error('SXS 视界数据长度异常');
    const start=t[0],end=t[t.length-1];
    function evaluate(u,centerOnly) {
      if (!Number.isFinite(u) || u<start || u>end) return null;
      const i=bracket(t,u);
      // The common-horizon grid changes chart in a tiny interval after excision.
      // Sample the closest side instead of morphing two unrelated parametrizations.
      if (v.breaks.includes(i+1)) u=u-t[i]<=t[i+1]-u ? t[i] : t[i+1];
      const f=(u-t[i])/(t[i+1]-t[i]);
      const read=a=>s[13*i+a]*(1-f)+s[13*(i+1)+a]*f;
      const x=read(0), y=read(1), z=read(2);
      if (centerOnly) return [x,y,z];
      const mirr=read(3), angle=read(12), c=Math.cos(angle), sn=Math.sin(angle);
      const j=bracket(keys,i), a=t[keys[j]], b=t[keys[j+1]], r=(u-a)/(b-a);
      const xyz=new Float32Array(3*n), ricci=new Float32Array(n), enn=new Float32Array(n);
      function field(off,k) {
        return base[k]+step[k]*(q[off+k]*(1-r)+q[off+block+k]*r);
      }
      for (let h=0,off=block*j; h<n; ++h,off+=5) {
        const dx=field(off,0), dy=field(off,1);
        xyz[3*h]=x+c*dx-sn*dy;
        xyz[3*h+1]=y+sn*dx+c*dy;
        xyz[3*h+2]=z+field(off,2);
        ricci[h]=field(off,3);
        enn[h]=field(off,4);
      }
      return {x,y,z,mirr,area:16*Math.PI*mirr*mirr,mass:read(4),chi:[read(5),read(6),read(7)],
              nt,np,xyz,ricci,enn,ricciMin:read(8),ricciMax:read(9),ennMin:read(10),ennMax:read(11)};
    }
    return {start,end,nt,np,at:t=>evaluate(t,false),center:t=>evaluate(t,true)};
  }
  const A=object(data.A), B=object(data.B), C=object(data.C), obj={A,B,C};
  return {A,B,C,at:t=>({A:A.at(t), B:B.at(t), C:C.at(t)}),
          center:(t,k)=>obj[k]?obj[k].center(t):null};
}
