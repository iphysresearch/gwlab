"""Add pinned O3 GWOSC strain excerpts and link five existing GWTC-1 bundles.

Run after gwtc34-build.py. The cache must contain the exact 32-s HDF5 basenames
in gwtc35-inputs.json. Quality checks in events3-build.py apply to the entire
record. Missing downloads are never synthesized or treated as DQ vetoes.
"""
from argparse import ArgumentParser
from fractions import Fraction
from pathlib import Path
import json
import runpy

HERE = Path(__file__).resolve().parent
base = runpy.run_path(str(HERE / 'events3-build.py'))
digest, dump = base['digest'], base['dump']


def build(raw, out):
    inputs = json.loads((HERE / 'gwtc35-inputs.json').read_text())
    catalog = json.loads((out / 'gwtc3.json').read_text())
    early = json.loads((out / 'catalog.json').read_text())['events']
    events = {e['name']: e for e in catalog['events']}
    for item in early:
        e = events[item['name']]
        path = out / (e['name'] + '.json')
        assert item['gps'] == e['gps'] and digest(path) == item['sha256']
        assert json.loads(path.read_text())['key'] == item['key']
        e['strain'] = {k: item[k] for k in ('key', 'name', 'gps', 'start', 'zero', 'files', 'sha256')}
        e['strain'].update(legacy=True, archive=item['catalog'], omitted={})
    for name, bundle in inputs.items():
        e = events[name]
        assert not e.get('strain', {}).get('product')
        files = bundle['files']
        unavailable = bundle['unavailable']
        assert files and not bundle['omitted'] and set(files).isdisjoint(unavailable)
        start = int(next(iter(files.values()))['url'].split('-')[-2])
        zero = round((Fraction(e['gps']) - start) * base['FS'])
        assert 15 * base['FS'] <= zero <= 17 * base['FS']
        streams = {}
        key = 'GW190521-v2' if name == 'GW190521' and '/O3_Discovery_Papers/' in next(iter(files.values()))['url'] else e['key']
        for site, src in files.items():
            path = raw / src['url'].split('/')[-1]
            assert src['url'].startswith('https://gwosc.org/eventapi/')
            assert '/' + name + '/' + key.split('-')[-1] + '/' in src['url']
            assert path.name.startswith(site[0] + '-' + site + '_GWOSC_4KHZ_')
            assert digest(path) == src['sha256'], path.name
            streams[site] = base['extract'](path, site, start, zero, src)
        target = out / 'records' / (name + '.json')
        dump(target, dict(key=key, streams=streams))
        e['strain'] = dict(key=key, name=name, gps=e['gps'], start=start, zero=zero,
                           files=files, unavailable=unavailable, omitted={}, sha256=digest(target))
    with_strain = [e for e in events.values() if e.get('strain')]
    dump(out / 'gwtc3.json', catalog)
    print(json.dumps(dict(new_HDF5=sum(len(b['files']) for b in inputs.values()),
                          reused=len(early), events=len(with_strain),
                          streams=sum(len(e['strain']['files']) for e in with_strain))))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Quality checks require Python assertions')
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('raw', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    build(args.raw, args.out)
