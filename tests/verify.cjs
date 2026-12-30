/* Verify both real HDF5 Workers and fallback in GWLab's workspace.
 * Run with "node verify.cjs https://<host>/<site>/" after installing Playwright.
 * Set BROWSER=firefox or CHROME_CHANNEL=chrome as needed. No user data is sent.
 */
'use strict';
const { chromium, firefox } = require('playwright');
const { gunzipSync } = require('node:zlib');
const assert = require('node:assert/strict');

// Recreate this synthetic HDF5 fixture with h5py and NumPy:
//   import h5py, io, numpy as np, gzip, base64
//   data = io.BytesIO()
//   with h5py.File(data, 'w') as f:
//       cols = ['mass_1','mass_2','ra','dec','luminosity_distance']
//       samples = np.zeros(2048, dtype=[(k,'<f8') for k in cols])
//       samples[:] = [(32+i%17/16,24,1,.125,400) for i in range(len(samples))]
//       f['PublicationSamples/posterior_samples'] = samples
//       f['PublicationSamples/skymap/data'] = np.arange(1,49,dtype='<f8')
//       f['PublicationSamples/skymap/meta_data/nest'] = 0
//   print(base64.b64encode(gzip.compress(data.getvalue(),mtime=0)).decode())
const data = 'H4sIAAAAAAAC/+3Xz08cZRgH8Hd2S7JpY7IkxhDjYWOMIcYYWlHxJ6Bs2agp2GLSG11hE4n8CrtN5NZjvfVP6NGjR48ee+TIn+GxN9xlnkF2bWGKHlQ+L4cv7zvPzLAvn3nf2Z9aCzdfuvrq1TRotVq6kurpdDuKdvhtNtQvjt+LzCIfRv5cKcaz42MTMT4e1x+tW7ndbA6qj0ZacZ9Hi/kdakm7jK3VnF8e5N3oNyKfVIbrlu9/t7mx1u5t7GzfaW/tbna6wz5nXvC+Wf+JGJz7OCv6ueQsi4ECZGQ1tY6PvDKW0mQ/t9rd7ur18+8z3piNS8yl6Wtp+qga59443/yzzt1r58fqFzh3vbN2PDJxgXM3729tbO90N3r7q+sb3V57e60z9P96kWsN2lh/dDCflUoly6c5/6uq2cGVOHUu+8vV5ubivx35+2yev0Xu5+O1knX1knUTJesaJesmS9ZNlaybKVk3V7KuVbJuuWTd3ZJ190rWfV+ybrdk3Y8l6x6UrOOUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWUU0455ZRTTjnllFNOOeWU0/+50ywNfvofJR9I46l+nE8XsvwjLua5crvZTP3Ko5EWp6XDVl7XSNplbK3m/PLx0hP9yciZ8FO03Z1ur7O3sbO32m1v7W52ujHe/WF/q72bUlE9VfK+d24tLQwE16J/EG6L64w61s6ax8rJPDaqZ9cXz/kvXw/P92H0n966nPOdpbF8LrKin6+sWZYNuS6y2j8+ODLemI25n0vT19L0Ucz/WH90cLxSqRxfoBbXq2ZTX+VXfDAy0Q//hbNS7Dsp9qFaZD3y5ciJyNciG5GvR74R+WbkZORbkW9HvhM5FXk98kbku5HTke9Fvh/5wci++WHkR5EfR34S+WnkZ5Gzw+8lJ+8x89GPTJ9HPzJ9Ef3ItBD9yNSMfmS6Gf3ItBj9yP6L5fP299Hn9Lz9fXcpr6tbKu3vp9b/iaXh5We93WsPcqvTa68WnVP7w8zf3Ze+PHtfKXwefDPyHhD9iRX7Uh61ofmp9mdu8Hu9lk72obP3nycxo7WROz3+j83Lc77/jHg5b318tPLs2dAu5/pYrEMzI+vNdqfbO/3ctf6R9/Y/v//8uux7zkXaH3XetEjYVQEA';

async function exercise(encoded) {
  const bytes = Uint8Array.from(atob(encoded), c=>c.charCodeAt(0));
  const file = new File([bytes], 'synthetic.h5');
  const tests = [window.GWLabHDF5Worker15, window.GWLabHEALPixWorker16];
  if (!tests.every(api=>api?.workerSourceAvailable())) throw Error('Worker bootstrap unavailable');
  const RealWorker = window.Worker, phases = new Set();
  const opts = {chunkBytes:65536, sliceRows:256, onProgress:m=>phases.add(m.phase)};
  const starts = [], stops = [];
  window.Worker = class extends RealWorker {
    constructor(url) { super(url); starts.push(url); }
    terminate() { stops.push(true); super.terminate(); }
  };
  try {
    const doc = await tests[0].parseFile(file,opts);
    const sky = await tests[1].parseFile(file,opts);
    const rejectCodes = [];
    for (const api of tests) {
      for (const override of [{signal:AbortSignal.abort()},{maxBytes:512}]) {
        try { await api.parseFile(file,override); rejectCodes.push('no error'); }
        catch (err) { rejectCodes.push(err.code); }
      }
    }
    window.Worker = undefined;
    const ref = await tests[0].parseFile(file, {sliceRows:256});
    const map = await tests[1].parseFile(file);
    return {
      runtime:document.querySelectorAll('script#gw-h5-runtime').length,
      starts:starts.filter(url=>url.startsWith('blob:')).length, stops:stops.length,
      phases:[...phases], rejectCodes,
      worker:[doc.source.worker, sky.source.worker, sky.source.credible_worker],
      fallback:[!!ref.source.worker, !!map.source.worker],
      rows:doc.rows.length, slices:doc.source.slice_count,
      chunks:[doc.source.chunk_count, sky.source.chunk_count],
      known:doc.rows.every((r,i)=>r.mass_1===32+i%17/16 && r.mass_2===24 && r.luminosity_distance===400),
      sameSamples:doc.rows.length===ref.rows.length && doc.rows.every((row,i)=>
        doc.parameters.every(k=>row[k]===ref.rows[i][k])),
      sameProb:sky.prob.length===map.prob.length && sky.prob.every((v,i)=>v===map.prob[i]),
      sameRegions:[.5,.9].every(l=>sky.regions[l].indices.length===map.regions[l].indices.length &&
        sky.regions[l].indices.every((v,i)=>v===map.regions[l].indices[i])),
      peak:sky.peak.ipix, nside:sky.nside,
      cells:[.5,.9].map(l=>sky.regions[l].cell_count),
      norm:sky.prob.reduce((sum,v)=>sum+v,0)
    };
  } finally { window.Worker = RealWorker; }
}

(async () => {
  const browserName = process.env.BROWSER || 'chromium';
  const type = {chromium,firefox}[browserName];
  const browser = await type.launch({
    headless:process.env.HEADED!=='1',
    ...(type===chromium ?
      {channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']} :
      {firefoxUserPrefs:{'webgl.force-enabled':true}})
  });
  try {
    const page = await browser.newPage({locale:'zh-CN'});
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(120000);
    const url = new URL('workspace.html#gw150914', process.argv[2]);
    await page.goto(url.href);
    const iframe = page.locator('iframe[data-ready="true"]');
    await iframe.waitFor();
    const frame = await (await iframe.elementHandle()).contentFrame();
    const r = await frame.evaluate(exercise, gunzipSync(Buffer.from(data,'base64')).toString('base64'));
    console.log(JSON.stringify({browser:browserName,version:browser.version(),...r,errors},null,2));
    assert.equal(r.runtime,1);
    assert.equal(r.starts,6);
    assert.equal(r.stops,6);
    assert.deepEqual(r.rejectCodes,['ABORTED','FILE_TOO_LARGE','ABORTED','FILE_TOO_LARGE']);
    assert.deepEqual(r.worker,[true,true,true]);
    assert.deepEqual(r.fallback,[false,false]);
    assert.deepEqual(r.chunks,[2,2]);
    assert.equal(r.slices,8);
    assert.equal(r.rows,2048);
    assert.ok(['read','decode','probability','credible'].every(p=>r.phases.includes(p)));
    assert.ok(r.known && r.sameSamples && r.sameProb && r.sameRegions);
    assert.equal(r.nside,2);
    assert.equal(r.peak,47);
    assert.deepEqual(r.cells,[15,34]);
    assert.ok(Math.abs(r.norm-1)<1e-12);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
