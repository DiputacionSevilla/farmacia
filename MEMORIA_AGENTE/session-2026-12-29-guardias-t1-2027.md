---
name: session-2026-12-29-guardias-t1-2027
description: Carga del calendario T1-2027 y publicación de trimestres por adelantado, desplegado el 29-dic-2026
metadata:
  node_type: memory
  type: project
---

**Hecho y desplegado** en `10.158.0.3` (rama `master`):
- Publicado el T1-2027 (28-dic-2026 a 04-abr-2027), 196 turnos contrastados
  con el PDF oficial.
- `665980b`: el PDF venía íntegramente en imagen y el OCR sacaba 0 guardias;
  ahora se binariza la página antes de reconocerla.
- `623522a`: se puede publicar un trimestre por adelantado (cada fecha usa la
  versión publicada más tarde que la cubre; solo se archivan las cubiertas
  por completo) y reintentar un PDF rechazado.

**Próxima actualización:** T2, antes del 05-abr-2027, desde `/admin/calendar`.
Revisar la candidata antes de publicar, sobre todo teléfonos y direcciones de
El Viso (van por OCR). El origen es
`.../images/farmaciasguardia/T<n>/mairenadelalcor.pdf`.

**Pruebas con base de datos:** definir `TEST_DATABASE_URL` hacia un Postgres
desechable con las migraciones aplicadas (se vacía). Sin ella se omiten.

**Pendiente / sin verificar:**
- Botones del panel no probados en pantalla tras estos cambios.
- `DUTY_PDF_URL` del `.env` del servidor sigue en T4 (afecta solo a la
  comprobación rápida del origen).
- `next build` en local avisó de vulnerabilidades en dependencias; no se ha
  actualizado nada.
- Diciembre 1-27 se puede recuperar restaurando la versión archivada T4-2026.
- Copia de la base de datos previa a la carga:
  `/home/fjcarrion/farmacia-db-antes-T1-2027.sql` (en el servidor).
