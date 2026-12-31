"""Optional independent SciPy comparison for tests/challenge36-files.cjs."""
import csv
import json
import sys

import h5py
import numpy as np
from scipy import signal

with open(sys.argv[2], encoding="utf-8") as stream:
    records = list(csv.DictReader(stream))
r = records[0]
n, fft, idx = [int(r[k]) for k in ("samples", "nfft", "start_index")]
dt = float(r["dt_s"])
sel = slice(idx, idx+n)
with h5py.File(sys.argv[1], "r") as f:
    if "H5LISA" in f:
        t, x, y, z = f["H5LISA/PreProcess/TDIdata"][sel].T
    elif "obs" in f:
        a = f["obs/tdi"][sel].reshape(-1)
        t, x, y, z = (a[k] for k in "tXYZ")
    elif "data" in f:
        t = f["data/time"][sel]
        assert r["removed_component"] == "gb"
        x, y, z = f["data/XYZ"][:, sel] - f["data/gb"][:, sel]
    else:
        t = f["time"][sel]
        x, y, z = (f["XYZ/"+k+"2"][sel] for k in "XYZ")
assert t[0] == float(r["start_s"]) and np.allclose(np.diff(t), dt)
aet = np.array([(z-x)/np.sqrt(2), (x-2*y+z)/np.sqrt(6), (x+y+z)/np.sqrt(3)])
assert np.count_nonzero(~np.isfinite(aet).all(axis=0)) == int(r["missing_rows"])
psd, cross = [], []
kwargs = dict(fs=1/dt, window="hann", nperseg=fft, detrend="constant", noverlap=0)
for j in range(0, n-fft+1, fft//2):
    seg = aet[:, j:j+fft]
    if np.isfinite(seg).all():
        freq, p = signal.welch(seg, **kwargs)
        psd.append(p)
        cross.append(signal.csd(seg[0], seg[1], **kwargs)[1])
assert len(psd) == int(r["valid_segments"])
ref = np.mean(psd, axis=0)
msc = np.abs(np.mean(cross, axis=0))**2/(ref[0]*ref[1])


def col(key):
    return np.array([float(row[key]) for row in records])


np.testing.assert_allclose(freq, col("frequency_Hz"), rtol=1e-13)
test = np.array([col(k+"_PSD_per_Hz") for k in "AET"])
err = np.max(np.abs(ref-test), axis=1)/np.max(ref, axis=1)
msc_error = np.max(np.abs(msc-col("AE_MSC")))
print(json.dumps(dict(maxScaledError=err.tolist(), mscError=msc_error,
                      generation=float(r["generation"]), removed=r["removed_component"])))
assert np.max(err) < 1e-11 and msc_error < 1e-6
