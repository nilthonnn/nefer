"""Puntaje ponderado y economía unitaria para ideas de negocio (skill analisis-mercado)."""
import json
import sys

PESOS = {"modelo_probado": .15, "demanda_local": .20, "recurrente": .15, "margen": .15,
         "ventaja_fundador": .15, "competencia": .10, "riesgo_bajo": .10}


def puntaje(p):
    return round(sum(p[k] * w for k, w in PESOS.items()), 2)


def pasa(p):
    return puntaje(p) >= 3.5 and p["demanda_local"] >= 2 and p["ventaja_fundador"] >= 2


def mensual(e, ventas, clientes, factor=1.0):
    v = round(ventas * factor)
    c = round(clientes * factor)
    return v * e["utilidad_venta"] + c * e["utilidad_cliente_mes"] - e["captacion_mes"]


def evaluar(idea, costo_vida):
    e = idea["economia"]
    filas = {}
    for nombre, f in (("base", 1.0), ("pesimista", 0.5)):
        meses = [mensual(e, v, c, f) for v, c in zip(e["ventas_mes"], e["clientes_acum"])]
        cubre = next((m for m, u in zip((1, 3, 6), meses) if u >= costo_vida), None)
        acum, pay = -e["inversion"], None
        for mes in range(1, 13):  # interpola linealmente entre los meses 1, 3 y 6
            u = meses[0] if mes == 1 else meses[1] if mes <= 3 else meses[2]
            acum += u
            if pay is None and acum >= 0:
                pay = mes
        filas[nombre] = {"mes1": meses[0], "mes3": meses[1], "mes6": meses[2],
                         "cubre_desde_mes": cubre, "recupera_inversion_mes": pay}
    return filas


if __name__ == "__main__":
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    cv = data["costo_vida"]
    for idea in data["ideas"]:
        p = idea["puntaje"]
        print(f"\n{idea['nombre']}: puntaje {puntaje(p)} -> {'PASA' if pasa(p) else 'NO PASA'}")
        for esc, r in evaluar(idea, cv).items():
            print(f"  {esc:9} mes1 {r['mes1']:>6} | mes3 {r['mes3']:>6} | mes6 {r['mes6']:>6} | "
                  f"cubre S/ {cv} desde mes {r['cubre_desde_mes']} | recupera inversión mes {r['recupera_inversion_mes']}")
