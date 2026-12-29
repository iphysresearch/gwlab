import sys
n=int(sys.argv[1])
r=25.6
print("""<job>
basename = binary
<mesh>
nghost = 4""")
for i in '123':
 print(f'nx{i} = {n}\nx{i}min = {-r}\nx{i}max = {r}\nix{i}_bc = outflow\nox{i}_bc = outflow')
print('<meshblock>')
for i in '123':print(f'nx{i} = {n//4}')
print('''<time>
evolution = dynamic
integrator = rk4
cfl_number = 0.24
nlim = -1
tlim = 40.0
ndiag = 20
<mesh_refinement>
refinement = static
<refined_region1>
level = 4
x1min = -1.55
x1max = 1.55
x2min = -1.55
x2max = 1.55
x3min = -1.55
x3max = 1.55
<z4c>
shift_eta = 1.5
lapse_oplog = 2.0
diss = 0.35
damp_kappa1 = 0.02
damp_kappa2 = 0.0
chi_div_floor = 0.0001
floor_chi = true
chi_min_floor = 0.000001
nrad_wave_extraction = 2
extraction_radius_0 = 5.0
extraction_radius_1 = 8.0
extraction_nlev = 8
waveform_dt = 0.25
co_0_type = BH
co_0_x = 1.26
co_0_mass = 0.55
co_1_type = BH
co_1_x = -1.54
co_1_mass = 0.45
<problem>
pgen_name = gwlab25
<output1>
file_type = bin
variable = z4c
dt = 0.5
''')
