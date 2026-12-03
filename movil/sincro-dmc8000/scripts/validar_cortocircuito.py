"""Valida con pandapower (IEC 60909) el cortocircuito en barra que la app calcula simplificado.

Barra 480 V con 3 grupos CAT C32 (placa EG088: 1137.5 kVA, x"d 0.1432) y un transformador
de 2000 kVA 22.9/0.48 kV con z 5.75 % (S) contra red infinita. No es dependencia de la app:
    python3 -m venv .venv && .venv/bin/pip install pandapower==3.4.0
    .venv/bin/python scripts/validar_cortocircuito.py
"""
import math
import json
import pandapower as pp
import pandapower.shortcircuit as sc

V_LV, V_MV = 0.48, 22.9
S_GEN, XDSS, COS = 1.1375, 0.1432, 0.8  # MVA, pu, fp de placa
S_TR, VK, VKR = 2.0, 5.75, 1.0          # MVA, %, % (vkr supuesto)
ICU_KA = [25, 36, 42, 50, 65, 85, 100, 150]


def red(grupos: int, con_trafo: bool):
    net = pp.create_empty_network(f_hz=60)
    bt = pp.create_bus(net, vn_kv=V_LV, name="Barra 480 V")
    if con_trafo:
        mt = pp.create_bus(net, vn_kv=V_MV, name="22.9 kV")
        pp.create_ext_grid(net, mt, s_sc_max_mva=1e6, rx_max=0.1)
        pp.create_transformer_from_parameters(net, mt, bt, sn_mva=S_TR, vn_hv_kv=V_MV, vn_lv_kv=V_LV,
                                              vk_percent=VK, vkr_percent=VKR, pfe_kw=0, i0_percent=0)
    x_ohm = XDSS * V_LV ** 2 / S_GEN
    for i in range(grupos):
        pp.create_gen(net, bt, p_mw=S_GEN * COS, vm_pu=1.0, sn_mva=S_GEN, vn_kv=V_LV, xdss_pu=XDSS,
                      rdss_ohm=0.15 * x_ohm, cos_phi=COS, name=f"G{i + 3}")  # IEC 60909: R = 0.15 X"d (≤ 1 kV)
    if not con_trafo:
        pp.create_ext_grid(net, bt, s_sc_max_mva=1e-6, rx_max=0.1)  # sin red: aporte despreciable
    sc.calc_sc(net, case="max", ip=True, fault="3ph", branch_results=False)
    return net.res_bus_sc.loc[bt]


def main():
    in_g = S_GEN * 1000 / (math.sqrt(3) * V_LV)
    in_t = S_TR * 1000 / (math.sqrt(3) * V_LV)
    app = in_t / (VK / 100) / 1000 + 3 * in_g / XDSS / 1000  # lo que hace la app: In/z + Σ In/x"d
    total = red(3, True)
    solo_trafo = red(0, True)
    solo_grupos = red(3, False)
    ik = float(total.ikss_ka)
    icu = next(x for x in ICU_KA if x >= ik)
    out = {
        "x_ohm_placa": round(XDSS * V_LV ** 2 / S_GEN, 4),
        "app_simplificado_kA": round(app, 1),
        "iec60909_ikss_kA": round(ik, 1),
        "iec60909_ip_kA": round(float(total.ip_ka), 1),
        "aporte_trafo_kA": round(float(solo_trafo.ikss_ka), 1),
        "aporte_3_grupos_kA": round(float(solo_grupos.ikss_ka), 1),
        "diferencia_pct": round((ik - app) / app * 100, 1),
        "icu_kA": icu,
        "icm_kA_min_iec60947_2": round(2.2 * icu, 1),
    }
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
