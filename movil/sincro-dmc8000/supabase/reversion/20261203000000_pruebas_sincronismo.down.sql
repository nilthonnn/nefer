-- REVERSIÓN DESTRUCTIVA: borra la tabla y todas las pruebas sincronizadas.
-- No se ejecuta sin aprobación explícita y respaldo previo.
drop table if exists public.pruebas_sincronismo;
drop function if exists public.pruebas_sincronismo_antes_de_actualizar();
