"""TwoPuncturesC short pilot at the published 12.25 M initial separation.
Physical parameters from dradice/athenak-tutorial-gw150914 (see README).
"""
from input import config
import sys
def orbit(end):
    s=config(24,end).replace('25.6','57.6').replace('num_levels = 5','num_levels = 6')
    s=s.replace('max_nmb_per_rank = 1024','max_nmb_per_rank = 1600')
    s=s[:s.index('radius_0_rad')] + '''radius_0_rad = 8
radius_0_reflevel = 2
'''
    for i,x in enumerate([5.5192,-6.7308],1):
        s+=f"""<refined_region{i}>
level = 5
x1min = {x-1.0}
x1max = {x+1.0}
x2min = -1.0
x2max = 1.0
x3min = -1.0
x3max = 1.0
"""
    s+='''<z4c>
shift_eta = 2.0
lapse_oplog = 2.0
lapse_harmonic = 0.0
diss = 0.5
damp_kappa1 = 0.0
damp_kappa2 = 0.01
chi_div_floor = 0.00001
nrad_wave_extraction = 2
extraction_radius_0 = 15.0
extraction_radius_1 = 20.0
extraction_nlev = 8
waveform_dt = 0.5
co_0_type = BH
co_0_x = 5.5192
co_0_mass = 0.54945
co_0_radius = 1.0
co_1_type = BH
co_1_x = -6.7308
co_1_mass = 0.45055
co_1_radius = 1.0
<problem>
par_b = 6.125
par_m_plus = 0.51363
par_m_minus = 0.40207
target_M_plus = 0.54945
target_M_minus = 0.45055
par_P_plus1 = -0.00049
par_P_plus2 = 0.083116
par_P_plus3 = 0.0
par_P_minus1 = 0.00049
par_P_minus2 = -0.083116
par_P_minus3 = 0.0
par_S_plus3 = 0.09963
par_S_minus3 = -0.08932
center_offset1 = -0.6058000000000003
give_bare_mass = true
npoints_A = 28
npoints_B = 28
npoints_phi = 16
Newton_tol = 1e-10
Newton_maxit = 5
<output1>
file_type = bin
variable = z4c
dt = 1.0
<output2>
file_type = rst
dt = 8.0
'''
    return s
if __name__=='__main__': print(orbit(float(sys.argv[1])))
