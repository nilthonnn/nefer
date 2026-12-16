---
name: checklist-baterias
description: Llenar o revisar el check-list de baterías de grupos electrógenos (ítems 1–19, PM1–PM4, OK/NO/NA) con la lectura del probador, según el formato en papel que usa la app de actas de campo.
---

# Check-list de baterías

Textos del formato: `MANT.modelo.FORMATO.baterias` (copiados tal cual del
papel, erratas incluidas). Modelo: `MANT.modelo.checklist()`.

1. **Tipo**: plomo-ácido (ítems 1–10) o libre mantenimiento (11–19). El otro
   bloque va en NA.
2. **Frecuencia**: la de la orden (PM1 250 h, PM2 500 h, PM3 1000 h,
   PM4 2000 h). Leyenda: OK realizado · NO no se hizo · NA no aplica.
3. **Cabecera**: N° de OT, TAG del grupo, fecha y hora, marca, modelo y
   número de baterías, características (de la etiqueta: V, Ah, CCA).
4. **Probador** (SOH, SOC, V, CCA medido, mΩ):
   - SOH ≥ 85 % OK · 70–85 % seguimiento · < 70 % evaluar reemplazo (ítem 10/19).
   - SOC < 75 % → cargar.
   - El papel no tiene casilla para el probador: va en observaciones y la
     foto del probador al anexo.
5. **Ítem 14** (libre mantenimiento): indicador verde operativo, negro
   requiere carga, blanco reemplazo.
6. **Reemplazar baterías** (10/19) = NA salvo que se haya cambiado.
7. Observaciones cortas; personal (hasta tres) y supervisor a cargo.
8. **Banco de varias baterías**: una lectura del probador por batería
   (`otrasBaterias`, con su posición y su foto c21 propia). Si el SOH del banco
   difiere más de 20 puntos → aviso «evalúe cambiarlas juntas» (en serie la
   débil arrastra a la buena). Si se cambian todas, el aviso no sale.
9. **Cambio de batería** (`cambioBaterias`): posición, motivo, sale (marca,
   modelo, serie, fecha), entra (lo mismo + CCA), voltaje de la nueva
   instalada y destino de la retirada. Ítem 10/19 en OK sin cambio registrado
   → aviso; cambio sin batería nueva → aviso. Una batería cambiada ya no pide
   «evaluar reemplazo»: su SOH queda como dato «antes del cambio».
10. **Pantalla del probador que no se lee** (LCD de bajo contraste): la app
    ofrece los campos vacíos junto a la foto; lo escrito queda marcado como
    escrito (`escrito: true` en la lectura), nunca como leído.

Pendiente de confirmar con el usuario: qué significan las dos subcolumnas
(gris/blanca) de cada PM en el papel.
