"""Run with python3 tests/tdi-precision.py (Python 3.9+, Node 18+).

Compare the browser's retarded times with 48-digit decimal arithmetic.
This checks numerical evaluation of the same binary64 ephemeris, not its
astrophysical accuracy, interpolation error or the mission's ranging noise.
Each sampled time is a reception time. Trace links backwards to emission.
"""
import hashlib
import json
from decimal import Decimal as F, getcontext
from pathlib import Path
import statistics
import struct
import subprocess
import sys

getcontext().prec = 48
SCRIPT = Path(__file__).resolve()
ROOT = SCRIPT.parent.parent
EPHEMERIS = ROOT / "src/data/orbit.bin"
MODEL = ROOT / "static/tdi/model.mjs"
data = EPHEMERIS.read_bytes()
assert data == (ROOT / "static/tdi/orbit.bin").read_bytes()
n = 365
a = [F.from_float(v[0]) for v in struct.iter_unpack("<d", data)]
C = F(299792458)
PS = F(10) ** 12


def pos(i, t):
    """Evaluate the original cubic B-spline directly at each retarded time."""
    left, right = 3, n
    while right - left > 1:
        m = (right + left) // 2
        if a[m] <= t:
            left = m
        else:
            right = m
    vals = []
    for k in range(3):
        pts = [a[n + 4 + 9*j + 3*(i - 1) + k] for j in range(left - 3, left + 1)]
        for dt in (1, 2, 3):
            for j in reversed(range(dt, 4)):
                r = left - 3 + j
                x = (t - a[r]) / (a[r + 4 - dt] - a[r])
                pts[j] += (1 - x) * (pts[j - 1] - pts[j])
        vals.append(pts[3])
    return vals


def retarded(i, j, t):
    """Emission time of the photon received by j from i at time t."""
    b = pos(j, t)
    tau = F(10)
    for _ in range(15):
        r = pos(i, t - tau)
        new = sum((x - y)**2 for x, y in zip(b, r)).sqrt() / C
        if abs(tau - new) < F("1e-35"):
            return t - new
        tau = new
    raise RuntimeError("light-time iteration failed near t=" + str(t))


def trace(i, t, words):
    A, B = i % 3 + 1, (i + 1) % 3 + 1
    history = []
    for c in words:
        j = A if c == "A" else B
        t = retarded(i, j, retarded(j, i, t))
        history.append(t)
    return history


js = """
import {experiment} from './static/tdi/model.mjs'
import fs from 'node:fs'
const raw = fs.readFileSync('static/tdi/orbit.bin')
const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)
const runs = []
for(const day of [0,120,230,363])for(const vertex of [1,2,3]){
 const r = experiment(b,{day,vertex})
 for(const k of [0,512,2047]){
   runs.push({day,vertex,k,js_s:r.channels.map(ch=>ch.lag[k])})
 }
}
console.log(JSON.stringify({node:process.version,runs}))
"""
report = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e", js], text=True, cwd=ROOT
))
runs = report.pop("runs")
for record in runs:
    t = F(record["day"]*86400 + 512 + 2*record["k"])
    left, right = (trace(record["vertex"], t, word) for word in ("ABBA", "BAAB"))
    # Delay of left path minus delay of right path. Prefixes give 0th, 1st,
    # and 2nd generation observables using 1, 2, and 4 round trips per path.
    ref = [right[m] - left[m] for m in (0, 1, 3)]
    record["ref_s"] = [str(x) for x in ref]
    record["abs_error_ps"] = [
        float(abs(x - F.from_float(y))*PS) for x, y in zip(ref, record["js_s"])
    ]

e = [x["abs_error_ps"][2] for x in runs]
assert len(e) == 36 and max(e) < .1, "unexpected second-generation delay error"
report.update({
    "python": sys.version.split()[0],
    "sha256": {
        p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in (SCRIPT, MODEL, EPHEMERIS)
    },
    "description": "48-digit Decimal reference from identical position splines. "
                   "Samples test numerical evaluation only, not orbit accuracy.",
    "reception_time_s": "86400 * day + 512 + 2 * k",
    "channel_order": ["A - B", "AB - BA", "ABBA - BAAB"],
    "samples": len(runs),
    "second_generation": {
        "median_abs_error_ps": statistics.median(e), "max_abs_error_ps": max(e)
    },
    "default": next(x for x in runs if (x["day"], x["vertex"], x["k"]) == (120, 1, 512)),
})
print(json.dumps(report, indent=2))
report["runs"] = runs
SCRIPT.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
