"""Translate a pinned tutorial deck and inspect the 3D mesh only (no evolution).
The user supplies the published input to avoid bundling external source files.
"""
import json,subprocess,pathlib,hashlib,re,sys,os
PIN='c9b4ad1815f40e63a05aafb7d115d6d86433740db500f9f65e23f4b59f253d22'
def deck(path,n):
    data=path.read_bytes()
    if hashlib.sha256(data).hexdigest()!=PIN:raise ValueError('Expected original GW150914 tutorial input')
    lines=[]
    for line in data.decode().splitlines():
        ln=line.split('#')[0].strip()
        if not ln:continue
        if ln.startswith('<'):group=ln[1:-1]
        if group=='mesh_refinement' and ln.startswith('max_nmb_per_rank'):ln='max_nmb_per_rank = 100'
        if group in ['mesh','meshblock'] and re.match('nx[123] +?=',ln):ln=ln[:3]+' = '+str(n if group=='mesh' else n//2)
        if group=='z4c_amr' and ln.startswith('<'):lines.extend(['<amr_criterion1>','method = user'])
        if group in ['refinement1','refinement2']:ln=ln.replace('<refinement','<refined_region')
        if group=='problem' and ln.startswith('pgen_name'):continue
        # Explicit, infrequent 3D output for estimating storage at initialization.
        if group=='output1':break
        lines.append(ln)
    lines+=['<output1>','file_type = bin','variable = z4c','dt = 50.0',
            '<output2>','file_type = rst','dt = 50.0']
    return '\n'.join(lines)+'\n'
def inspect(path,exe,root):
    report={}
    for n in [128,192]:
        folder=root/f'N{n}'
        folder.mkdir(parents=True,exist_ok=True)
        params=deck(path,n)
        (folder/'input').write_text(params)
        proc=subprocess.run([str(exe),'-i','input','-m','mesh_refinement/max_nmb_per_rank=8192'],
                         cwd=folder,check=True,env=dict(os.environ,OMP_NUM_THREADS='1',OMP_PROC_BIND='false'),text=True,capture_output=True)
        log=proc.stdout
        (folder/'mesh.log').write_text(log)
        blocks=int(re.search(r'Total number of MeshBlocks = (\d+)',log)[1])
        physical=int(re.search(r'physical levels of refinement = (\d+)',log)[1])
        assert physical==11 and sum(int(x) for x in re.findall(r': (\d+) MeshBlocks',log))==blocks
        cells=blocks*(n//2)**3
        report[str(n)]=dict(solver='AthenaK -m',status='mesh only',inputSha256=hashlib.sha256(params.encode()).hexdigest(),
                            sourceSha256=PIN,levels=physical+1,initialBlocks=blocks,initialCells=cells,
                            dx=4096/n/2**physical,rawBytesPerInitialZ4cDump=cells*22*4)
    return report
if __name__=='__main__':
    inp,exe,root=map(lambda s:pathlib.Path(s).resolve(),sys.argv[1:])
    print(json.dumps(inspect(inp,exe,root),indent=1))
