import json, sys, ezdxf
src, dst = sys.argv[1], sys.argv[2]
T = json.load(open(src))
doc = ezdxf.new('R2018', setup=True); doc.units = ezdxf.units.MM; msp = doc.modelspace()
COL = {'BARRAS_Y_CABLE_CU': 30, 'MSC': 5, 'ETHERNET': 3, 'J1939': 40, 'CABLE_FUERZA': 250, 'T01_TRANSFORMADOR': 94, 'SCADA': 8, 'DSE8660_52R': 7, 'OBRA_CIVIL_Y_EQUIPOS': 9}
DESC = {'BARRAS_Y_CABLE_CU': 'Barra comun 480 V y enlaces de cobre', 'MSC': 'MSC en cadena G1-G2-G3-G4-DSE8660', 'ETHERNET': 'Modbus TCP en estrella al switch N1 y SCADA', 'J1939': 'CAN J1939 ECU-DSE8610 por grupo', 'CABLE_FUERZA': 'Cables de fuerza alternador-52G-barra (S)', 'T01_TRANSFORMADOR': 'T-01 10/0.48 kV (S)', 'SCADA': 'Puesto SCADA', 'DSE8660_52R': 'Celda DSE8660 MKII con 52R', 'OBRA_CIVIL_Y_EQUIPOS': 'Celda de barra comun y carga'}
for lay, a in T.items():
    if lay not in doc.layers:
        L = doc.layers.add(lay, color=COL.get(lay, 2 if 'TABLERO' in lay else 42)); L.description = DESC.get(lay, lay.replace('_', ' '))
    mesh = msp.add_mesh(dxfattribs={'layer': lay})
    with mesh.edit_data() as md:
        for i in range(0, len(a), 9):
            base = len(md.vertices)
            md.vertices += [tuple(a[i:i+3]), tuple(a[i+3:i+6]), tuple(a[i+6:i+9])]
            md.faces.append([base, base + 1, base + 2])
doc.layers.add('TEXTO', color=2)
for t, y in (('PLANTA 4 GRUPOS 1137 kVA - BARRA COMUN 480 V - DSE8610 MKII / DSE8660 MKII', 9000), ('Doc. ANAT-DSE-001 Rev. B - Escala 1:1 mm - Disposicion tipica (S): confirmar con plano de planta', 8400)):
    msp.add_text(t, height=300, dxfattribs={'layer': 'TEXTO'}).set_placement((-14000, y))
doc.saveas(dst); print('capas', len(T), 'triangulos', sum(len(a)//9 for a in T.values()))
