# Informe de calidad · Sincro DMC 8000 1.0.0

## Verificaciones automáticas

| Verificación | Resultado |
|---|---|
| Tipado estricto (`npm run typecheck`) | Sin errores |
| Pruebas (`npm test`) | 104 de 104 en 12 archivos |
| Compilación (`npm run build`) | Correcta; 7 archivos precargados, 387 KiB |
| CLI por subproceso (`npm run test:cli`) | 5 de 5 escenarios |
| Dependencias de producción (`npm audit --omit=dev`) | 0 vulnerabilidades (solo `idb`, `react`, `react-dom`) |
| Lighthouse en teléfono, pestaña Cableado | Accesibilidad 100, buenas prácticas 100, SEO 100 |
| Consola del navegador | Sin errores ni avisos |
| Sin conexión desde un servidor estático | Abre y funciona con la red cortada |

## Revisión de código (nivel alto): 6 hallazgos, los 6 corregidos

| # | Severidad | Hallazgo | Corrección |
|---|---|---|---|
| 1 | Importante | 3 grupos de 1137 kVA contra un transformador supuesto de 2000 kVA, sin aviso | El unifilar avisa: «… quedaría al 171 %» |
| 2 | Importante | «Volver a la ficha» recargaba la misma placa EG088 | «Restablecer valores iniciales», solo si algo cambió |
| 3 | Ya existía | Una prueba anulada mientras se subía salía de la cola y la anulación no llegaba a la nube | La cola conserva lo que cambió durante el envío; prueba nueva |
| 4 | Ya existía | La descarga paginada por fecha perdía filas con la misma marca en el borde de 500 | Cursor (fecha, id); prueba nueva con 503 filas empatadas |
| 5 | Menor | El gráfico de la simulación daba NaN si el cierre ocurría en t = 0 | Dominio mínimo de 1 s |
| 6 | Menor | Los códigos de conductor MSC no llevaban el grupo | `G3-MSC-H`, `G3-MSC-L`, `G3-MSC-SH` |

Lighthouse marcó además dos rótulos de dos líneas que el lector de pantalla leía sin espacio. Corregido.

## Validación de ingeniería

- Placa EG088: kW, In y rpm cuadran entre sí; X″d = 0.029 Ω, igual que la placa.
- Cortocircuito en barra: pandapower (IEC 60909) da 76.3 kA; la app da 77.6 kA con c = 1.1, del lado
  seguro. Interruptor de 85 kA: alcanza (pico de 174 kA contra 187 kA de cierre en falla).
- Simulación del cierre por J1939: con TSC1 cierra a −2.8° al tocar contactos; sin TSC1 no cierra.

## Pendiente y fuera de esta entrega

- Bornes exactos del EMCP 4.4, y el orden de cada borne dentro de los bloques del DSE8610.
- Placa de los transformadores elevadores y derrateo por altura del C32.
- Nube (Supabase) y publicación (Vercel): falta conectar las cuentas; la app funciona sin ellas.
- Las auditorías de «navegación por agentes» de Lighthouse (llms.txt, ARD) no aplican a esta app.
