import json, math, ezdxf
from ezdxf.render import forms
from ezdxf.math import Matrix44, Vec3
G=json.load(open('kit/geo.json')); MM=5.0
doc=ezdxf.new('R2018', setup=True); doc.units=ezdxf.units.MM
msp=doc.modelspace()
COL={'cab':8,'plate':9,'duct':8,'din':9,'g52':250,'bus':30,'pe':3,'ct':250,'dse':250,'ann':250,'psu':7,'q':7,'k':7,'sw':250,'wire':5,'comm':5,'lamp':3,'es':1,'sel':8,'fus':7,'x1':7,'x2':7,'xt':7,'e2130':7,'e2157':7,'gw':7,'heat':7,'spd':7}
DESC={'cab':'Gabinete +A1','plate':'Placa montaje','duct':'Canaleta','din':'Riel DIN','g52':'52G interruptor 1600A','bus':'Barras Cu L1-L2-L3-N','pe':'Barra PE','ct':'TC T1-T3 1500/5','dse':'A1 DSE8610 MKII','ann':'A2 DSE2548','psu':'G1 fuente 24Vcc','q':'Q1-Q4','k':'K1-K4 reles','sw':'N1 switch ETH','wire':'Cableado control','comm':'Mazo comunicaciones','lamp':'H1-H3 pilotos','es':'S1 paro emergencia','sel':'S2 selector','fus':'F1-F6 fusibles','x1':'X1 bornera control','x2':'X2 bornera medicion','xt':'X3 bornera TC','e2130':'A3 DSE2130','e2157':'A4 DSE2157','gw':'N2 RS485','heat':'E1 calefactor','spd':'F7 supresor'}
def layer(p):
    n=f"{p.upper()}"
    if n not in doc.layers: doc.layers.add(n,color=COL.get(p,7)).description=DESC.get(p,p)
    return n
P=lambda x,y,z:(x*MM,-y*MM,z*MM)
OFF_F=1500; OFF_P=-1200
for L,c in (('VISTA_FRONTAL',7),('VISTA_PLANTA',7),('TEXTO',2)): doc.layers.add(L,color=c)
n=0
for it in G['parts']:
    for s in it['g']:
        part=s.get('sub') or it['part']; lay=layer(part)
        t=s['t']
        if t=='box':
            m=forms.cube(center=False).scale(s['w']*MM,s['d']*MM,s['h']*MM).translate(s['x']*MM,-(s['y']+s['d'])*MM,s['z']*MM)
            m.render_mesh(msp,dxfattribs={'layer':lay}); n+=1
            msp.add_lwpolyline([(OFF_F+s['x']*MM,s['z']*MM),(OFF_F+(s['x']+s['w'])*MM,s['z']*MM),(OFF_F+(s['x']+s['w'])*MM,(s['z']+s['h'])*MM),(OFF_F+s['x']*MM,(s['z']+s['h'])*MM)],close=True,dxfattribs={'layer':'VISTA_FRONTAL'})
            if s['z']<40 or part in('g52','bus','cab'):
                msp.add_lwpolyline([(s['x']*MM,OFF_P-s['y']*MM),((s['x']+s['w'])*MM,OFF_P-s['y']*MM),((s['x']+s['w'])*MM,OFF_P-(s['y']+s['d'])*MM),(s['x']*MM,OFF_P-(s['y']+s['d'])*MM)],close=True,dxfattribs={'layer':'VISTA_PLANTA'})
        elif t=='cyl':
            m=forms.cylinder(24,radius=s['r']*MM,top_center=(0,0,s['h']*MM)).translate(s['cx']*MM,-s['cy']*MM,s['z']*MM); m.render_mesh(msp,dxfattribs={'layer':lay}); n+=1
        elif t=='rod':
            a=Vec3(s['a'][0],-s['a'][1],s['a'][2]).normalize(); L_=(s['len']-s['s0'])*MM
            m=forms.cylinder(24,radius=s['r']*MM,top_center=(0,0,L_))
            ux=a.orthogonal() if abs(a.z)<0.9 else Vec3(1,0,0); uy=a.cross(ux)
            m.transform(Matrix44.ucs(ux,uy,a,Vec3(*P(*s['o']))+a*(s['s0']*MM))); m.render_mesh(msp,dxfattribs={'layer':lay}); n+=1
        elif t=='wire':
            msp.add_polyline3d([P(*q) for q in s['pts']],dxfattribs={'layer':lay}); n+=1
        elif t=='led':
            msp.add_circle(P(*s['pos']),max(0.6,s['r'])*MM,dxfattribs={'layer':lay})
for txt,(x,y) in (('TABLERO DE GRUPO - DSE8610 MKII - VISTA FRONTAL (mm)',(OFF_F-550,2100)),('PLANTA (mm)',(-550,OFF_P+150)),('Modelo 3D en mallas por capa (una capa por TAG). Escala 1:1 mm. Medidas aproximadas (S): confirmar con plano del fabricante.',(-550,-2300))):
    msp.add_text(txt,height=30,dxfattribs={'layer':'TEXTO'}).set_placement((x,y))
doc.saveas('export/tablero-dse8610.dxf'); print('entidades 3D',n,'capas',len(doc.layers))
