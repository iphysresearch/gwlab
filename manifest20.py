#!/usr/bin/env python3
from pathlib import Path
import argparse, hashlib, json, re

def sha(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
      for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def validate(root):
    errors=[]
    for p in root.rglob('*'):
      if not p.is_file():continue
      if p.suffix.lower() in {'.map','.pem','.key','.p12'}:errors.append('forbidden '+str(p.relative_to(root)))
      if p.stat().st_size<128*1024*1024:
       try:t=p.read_text(encoding='utf-8')
       except UnicodeDecodeError:continue
       if re.search(r'/Users/[A-Za-z0-9._-]+/',t):errors.append('local path '+str(p.relative_to(root)))
       if re.search(r'sourceMappingURL\s*=',t,re.I):errors.append('source map '+str(p.relative_to(root)))
       if re.search(r'-----BEGIN .*PRIVATE KEY-----|\bsk-[A-Za-z0-9]{20,}\b',t):errors.append('credential-like text '+str(p.relative_to(root)))
    return errors
def main():
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('--version',default='v3.5');a=p.parse_args()
 if not (a.root/'index.html').is_file():raise SystemExit('missing index.html')
 errors=validate(a.root)
 if errors:
  print('\n'.join('ERROR '+x for x in errors));return 2
 files=sorted(x for x in a.root.rglob('*') if x.is_file() and x.name not in {'MANIFEST.sha256','RELEASE.json'})
 entries=[];lines=[]
 for pth in files:
  rel=pth.relative_to(a.root).as_posix();digest=sha(pth);size=pth.stat().st_size
  entries.append({'path':rel,'sha256':digest,'bytes':size});lines.append(f'{digest}  {rel}')
 manifest='\n'.join(lines)+'\n';(a.root/'MANIFEST.sha256').write_text(manifest,encoding='utf-8')
 source_file=a.root/'sources/SOURCES.json'
 if source_file.exists():
  doc=json.loads(source_file.read_text());doc['sources'][0]['sha256']=next(x['sha256'] for x in entries if x['path']=='legacy/gwlab-v1.7.html');source_file.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
  entries=[{'path':x['path'],'sha256':sha(a.root/x['path']),'bytes':(a.root/x['path']).stat().st_size} if x['path']=='sources/SOURCES.json' else x for x in entries]
  lines=[f"{x['sha256']}  {x['path']}" for x in entries];manifest='\n'.join(lines)+'\n';(a.root/'MANIFEST.sha256').write_text(manifest,encoding='utf-8')
 msha=hashlib.sha256(manifest.encode()).hexdigest()
 release={'schema':'gwlab-pages-release/v2','version':a.version,'artifact':'componentized-static','entrypoint':'index.html','manifest':{'path':'MANIFEST.sha256','sha256':msha},'revision':'gwlab-'+a.version,'api_modes':['static'],'files':entries,'licenses':['licenses/THIRD_PARTY.md','emri/FEW-LICENSE.txt'],'sources':['sources/SOURCES.json'],'total_bytes':sum(x['bytes'] for x in entries)}
 (a.root/'RELEASE.json').write_text(json.dumps(release,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'ok':True,'files':len(entries),'manifest_sha256':msha,'bytes':release['total_bytes']}))
if __name__=='__main__':raise SystemExit(main())
