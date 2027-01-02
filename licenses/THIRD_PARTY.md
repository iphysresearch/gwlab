# v2.0 third-party and source notice

The v2.0 shell is authored for GWLab. The legacy scientific bundle is carried forward from v1.7.

| Component | Location | Notice |
|---|---|---|
| Three.js and addons | embedded in legacy bundle | retain the upstream license notice present in the source distribution |
| h5wasm 0.11.1 | legacy bundle vendor section | [NIST license statement and bundled HDF5 notices](h5wasm-0.11.1.txt) |
| jsfive 0.4.2 | legacy bundle vendor section | retain the license notice shipped with the project |
| GWOSC and public posterior metadata | legacy data catalog | cite the source URLs included in the legacy report and provenance fields |

The v2.0 release does not ship private template banks, private posterior samples, credentials or unpublished data.

## GW150914 waveform reconstruction

The LIGO Scientific Collaboration and the Virgo Collaboration provide the [GWOSC GW150914 release](https://gwosc.org/events/GW150914/) and [GWTC-2.1 v2 parameter estimation data](https://doi.org/10.5281/zenodo.6513631) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GWLab uses LOSC_4_V2 strain, off-source spectra, and the C01:IMRPhenomXPHM branch of the public nocosmo release. GWLab computed the Welch PSD, whitened comparisons, antenna projections, pointwise signal quantiles, residuals, and single-template matched-filter traces offline. These derived products are available under CC BY 4.0. The reconstruction uses LALSuite and does not imply endorsement or reproduce the full search or parameter-estimation pipeline.

## GW150914 network and three-dimensional viewer

Credit for the event and control inputs belongs to the LIGO Scientific Collaboration and Virgo Collaboration (CC BY 4.0, links above). GWLab derived the coherent fits, residual statistics, constant-Q maps, and individual waveform modes used for the time-synchronized binary illustration from these public inputs. The Q transform uses analytic bi-square frequency windows and a fixed Gaussian-noise energy normalization. Its numerical implementation is independent of GWpy. The scene is illustrative. All numerical products were computed offline.

## KaTeX

KaTeX 0.16.25 produces static formula markup and embedded fonts. See https://github.com/KaTeX/KaTeX.
The MIT License (MIT)

Copyright (c) 2013-2020 Khan Academy and other contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Numerical relativity

Larry Kidder, Harald Pfeiffer, Mark Scheel et al. (SXS Collaboration),
[Binary black-hole simulation SXS:BBH:0305, v1, Lev6](https://doi.org/10.5281/zenodo.1215528),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
GWLab resampled and quantized the apparent-horizon coordinates and fields,
derived finite-radius Weyl-mode traces and projected extrapolated strain modes
for comparison with GW150914. See sources/SOURCES.json for full attribution
and input digests. Calculations and visualizations are adaptations by GWLab.

Additional simulations from the SXS Collaboration are distributed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- Jonathan Blackman, Larry Kidder, Harald Pfeiffer et al., [SXS:BBH:0180 v1, Lev4](https://doi.org/10.5281/zenodo.1214859).
- Larry Kidder, Harald Pfeiffer, Mark Scheel et al., [SXS:BBH:0306 v1, Lev4](https://doi.org/10.5281/zenodo.1214432).

GWLab derived trajectories, horizon surfaces, curvatures and detector projections
for both comparison runs. For all three runs GWLab reconstructed the quadrupolar
radiation field from 14 finite-radius extraction spheres. See sources/SOURCES.json
for author lists and input checksums. The frozen-metric lensing calculation,
synthetic reference sky and near-zone volume are GWLab models.

## Optical instrument reference

Olaf Hartwig, *Instrumental Modelling and Noise Reduction Algorithms for the
Laser Interferometer Space Antenna*, Leibniz Universität Hannover, 2021,
figures 3.5, 3.6 and 5.1. GWLab created original optical schematics.

## Independent Z4c run

GWLab evolved its own binary initial data with [AthenaK](https://github.com/IAS-Astrophysics/athenak/tree/d59a54baf7f35275998458672bd62e8eb62f19d2). Data shown are a reduced short-window experiment. No SXS metric or private attachments are included. Original rights and distribution restrictions for the supplied solar-system component remain in force.

## AthenaK CCE waveforms

Radice, Gamba, Zhu & Rashti, [CQG 42, 185003](https://doi.org/10.1088/1361-6382/adfffa). N128 and N192 resampled strain, [CC0](AthenaK-CCE-CC0.txt). [SpECTRE](https://doi.org/10.5281/zenodo.16906840) and [scri](https://doi.org/10.5281/zenodo.4041972).

## FEW and SXS data

[FEW V2](https://doi.org/10.5281/zenodo.15624459) flux table, [MIT](../emri/FEW-LICENSE.txt). [SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528), Kidder et al., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). GWLab resampled horizons at seven levels and computed coordinate phase and area differences. [Provenance](../sources/).

## NR28

FEW V2 Kerr fluxes follow the FEW terms above. Reference modes were computed with [pybhpt](https://doi.org/10.5281/zenodo.18317623). [Model boundaries](../sources/#emri). English workspace copy includes edited offline drafts from Argos zh-en 1.9, based on [OPUS-MT, Tiedemann and Thottingal (2020)](https://aclanthology.org/2020.eamt-1.61/), original model [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## NR29

[Single-node AthenaK MPI tests](../nr/results.json) report a continuation and restart checks by domain decomposition. [Replication scripts](https://github.com/iphysresearch/gwlab/tree/main/nr/run29) include the cluster preparation steps.

[pybhpt 1.1.1](https://doi.org/10.5281/zenodo.18317623) was used offline to generate the finite-order equatorial Kerr mode tables. [Methods, domains and independent comparisons](../emri/validation.json). [Reproduction](https://github.com/iphysresearch/gwlab/blob/main/tests/emri-grid-report.py). The mode generator requires a separate local installation of pybhpt.

## NR30

[Single-host MPI restart checks](../nr/mpi30.json) and [reproduction scripts](https://github.com/iphysresearch/gwlab/tree/main/nr/run30).
[Inclined Kerr inspirals](../emri/inclined.html) use local [pybhpt](https://doi.org/10.5281/zenodo.18317623) calculations.
See [Drasco and Hughes](https://arxiv.org/abs/gr-qc/0509101) for the generic-orbit frequency-domain formalism and [validation](../emri/inclined-validation.json) for the tested domain.

## NR31

[Convergence archive](../nr/results31.json). The waveform comparison uses public [AthenaK CCE data](https://github.com/dradice/athenak-tutorial-gw150914/tree/1a343eac9ec82aa1e7bad26f80799b7ae32cc38b/data), CC0. The remnant comparison gives common-interval time averages and adjacent-level differences derived from [Kidder et al., SXS:BBH:0305 v1](https://doi.org/10.5281/zenodo.1215528) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The three local Z4c runs used separate initial data.

[Phase checks](../emri/phase31.json) used [KerrGeoPy](https://github.com/BlackHolePerturbationToolkit/KerrGeoPy) and pybhpt offline. The [workspace](../lab/) uses the same released GWOSC data and Triangle Simulator ephemeris as the detector experiments. Details and provenance are on the [sources page](../sources/).

## GWLab v5.0
[差分波前传感 / DWS](../instruments/dws50.md) · [六轴控制 / DFACS](../instruments/dfacs50.md) · [时变光程 / TDI](../tdi/dynamic50.md) · [悬挂与反馈 / DARM](../instruments/servo50.md)

## GWLab v4.9
[Optical bench](../instruments/optical49.md) · [Drag-free control](../instruments/control49.md) · [Measurement chain](../tdi/instrument.html#chain49) · [Ground readout](../instruments/ground49.md)

## GWLab v4.8

[Detector models](../instruments/METHODS.md) · [Kerr amplitudes](../network/flux47.md) · [Adaptive integration](../network/aliases47.md) · [Mission windows](../network/windows47.md) · [Calibration](../events/compare47.md)

## GWLab v4.7

[Observing windows](../network/windows47.md) · [Cycle-count inference](../network/aliases47.md) · [Flux-driven tracks](../network/flux47.md) · [Coherent ranks](../events/compare47.md)

## GWLab v4.6

[Phase-connected A/E waveforms](../network/coherent46.md) · [Amplitude interpolation and phase tests](../network/teuk46.md) · [Local false-alarm rates](../events/coherent41.md#far46)

## GWLab v4.5

[Long-term SNR and localization](../network/mission45.md) · [Viewing angles](../network/teuk45.md) · [Mass and spin](../network/intrinsic45.md) · [Noise drift](../events/coherent41.md#noise45)

## GWLab v4.4

[Instantaneous A/E harmonics](../network/wave44.md) · [Complex amplitudes](../network/teuk44.md) · [Orbit inference](../network/intrinsic44.md) · [Off-source residuals](../events/coherent41.md)

## GWLab v4.3

[Three adiabatic Kerr tracks](../network/emri42.md), [continuous sky and polarization sampling](../network/sky42.md) and [fractional-delay alignment](../events/coherent41.md) provide numerical checks, limitations and original citations.

## GWLab v4.2

[Generic Kerr orbits](../network/emri42.md), [polarization marginalization](../network/sky42.md) and [network null streams](../events/coherent41.md) include references and limitations.

## GWLab v4.1

Follow [evolving sources](network/voyage41.html) and inspect [coherent strain](events/coherent41.html). See [evolution](network/evolution41.md), [sky localization](network/sky41.md) and [coherence](events/coherent41.md) for model assumptions. Global Fit remains frozen.

## GWLab v4.0

Follow one model binary with Taiji, LISA and TianQin in [Mission](network/mission40.html). Compare detector arrivals and waveform residuals with [public strain](events/stations40.html). See [forecast assumptions](network/mission40.md), [3D coordinates](network/orbit40.md) and [delay estimation](events/stations40.md). Global Fit remains at its v3.9 milestone.

## GWLab v3.9

[Continuous Global Fit](../network/fit39.md) models leakage into every selected band. [Paired calibration](../network/validation39.md) includes inconclusive and failed diagnostics. [Long observations](../network/joint39.md) separate two challenges unless the user explicitly adopts a common-source hypothesis. [Evolving populations](../events/evolution39.md) use reduced public LVK posteriors with bootstrap uncertainty in the selection function.

## GWLab v3.8

[Raw TDI data and response](../network/raw38.md) · [Joint search](../network/fit38.md) · [Count calibration](../network/calibration38.md) · [GWTC hierarchical inference](../events/evolution38.md). Original challenge files remain local. The published grid uses reduced LVK products. [MapMyVisitors](https://mapmyvisitors.com/) provides a remote visitor map in an isolated subdocument. It shares the IPhysResearch blog counter and can be disabled locally.

## GWLab v3.7

[Local challenges](../network/challenge37.md) process user-supplied Sangria and TDCII files in the browser. [Multi-band fitting](../network/transband.md) and [simulation calibration](../network/calibration37.md) use different synthetic experiments. [Population inference](../events/hierarchy.md) includes reduced weights based on LVK public event posteriors and search injections. Follow the links for attribution and scope.

## GWLab v3.6

[Four-band fits](../network/global.md) and [mixture MCMC](../network/inference.md) use synthetic observations and the Galactic covariance model documented below. See [Littenberg et al.](https://arxiv.org/abs/2004.08464) and [GLASS](https://arxiv.org/abs/2301.03673). The [challenge reader](../network/challenge.md) ships a synthetic demonstration only. Users provide MLDC, LDC or TDCII files under the corresponding access terms.

[Selection weights](../events/selection.md) are an adaptation of [LVK GWTC-3 population injections](https://doi.org/10.5281/zenodo.5636816), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), filtered and binned for a restricted binary black hole model. [Strain provenance](../events/GWTC3.md) lists the added GWOSC windows and data-quality limits.

## GWLab v3.5

[Blind binary search](../network/blind.md) and [frequency and sky inference](../network/joint.md) use simulations. See [Galactic binary inference](https://arxiv.org/abs/2004.08464), [iterative subtraction](https://arxiv.org/abs/2103.09391), and [injection tests](https://arxiv.org/abs/1409.7215). The [GWTC-3 event explorer](../events/GWTC3.md) identifies the source, data product and processing of each included record.

## GWLab v3.4

[Frequency-dependent weights](../network/evolution34.md) adapt the CC BY 4.0 COSMIC data below. [Iterative subtraction](../network/subtract.md) and [Bayesian sky inference](../network/BAYES34.md) simulate controlled experiments. The [population explorer](../events/populations.html) covers detected events. Its [strain records](../events/GWTC3.md) include CC BY 4.0 [LVK O3a](https://doi.org/10.5281/zenodo.6477076) and [O3b](https://doi.org/10.5281/zenodo.5546680) BayesWave data.

[Galactic binaries](../network/galaxy.html) includes [Delfavero et al.](https://doi.org/10.5281/zenodo.13872540) synthetic binaries and [Kupfer et al.](https://doi.org/10.3847/1538-4357/ad2068) EM measurements under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Sample cuts, coordinate conversion and angular compression](../network/population33.md) · [Time-dependent cross-spectra and localization](../network/COVARIANCE33.md).

[GWTC-3](../events/gwtc3.html) uses public LIGO, Virgo and KAGRA data from [GWOSC](https://gwosc.org/GWTC-3/), [GWTC-2.1](https://doi.org/10.5281/zenodo.6513631) and [GWTC-3](https://doi.org/10.5281/zenodo.5546663) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Projected posteriors, time-series processing and data quality](../events/GWTC3.md) · [File provenance](../events/gwtc3.json).

[All-sky maps](../network/sky.html) show predictions for three source models. [Methods and citations](../network/SCIENCE32.md). The [star table](../network/stars32.mjs) is adapted from [HYG v4.1](https://github.com/astronexus/HYG-Database/tree/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg) by David Nash / Astronexus. The filtered, rotated, quantized table is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

[Event comparisons](../events/) use derived [GWTC-1](https://gwosc.org/GWTC-1/) data from GWOSC, the LIGO Scientific Collaboration and Virgo Collaboration under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Processing and attribution](../events/METHODS.md) · [Originals and checksums](../events/catalog.json).

[Space detector network](../network/) uses analytic trajectories and a simulated monochromatic source. [Moving-arm model](../network/METHODS.md) · [Instrument noise](../network/NOISE.md) · [SNR and Fisher forecasts](../network/FORECAST.md).
