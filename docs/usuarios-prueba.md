# Usuarios de prueba (solo desarrollo)

Se crean con `bun db:seed:roles` (después de `bun db:migrate`). Usar siempre contra la base de datos de desarrollo, nunca contra producción.

| Rol                     | Usuario              | Contraseña | Notas                                 |
| ----------------------- | -------------------- | ---------- | ------------------------------------- |
| Superadmin              | superadmin@prueba.es | super1234  | Ve y gestiona todas las competiciones |
| Admin                   | admin@prueba.es      | admin1234  | Solo gestiona "Competición de prueba" |
| Admin sin competiciones | admin2@prueba.es     | admin1234  | No debe entrar en ninguna             |
| Pescador                | ana-1001             | trucha1    | Lote 1: pesca en impares, controla en pares |
| Pescador                | luis-1002            | trucha2    | Lote 2: pesca en pares, controla en impares |
| Pescador                | eva-1003             | trucha3    | Competición de prueba                 |
| Pescador                | pablo-1004           | trucha4    | Competición de prueba                 |
| Pescador                | marta-1005           | trucha5    | Competición de prueba                 |
| Pescador                | jorge-1006           | trucha6    | Competición de prueba                 |

## Probar la plica entre dos pescadores

El script deja la "Competición de prueba" en curso, con las mangas 1 y 2 publicadas y las plicas vacías (cada vez que se ejecuta borra las capturas, finalizaciones y aceptaciones de esa competición). Ana y Luis comparten tramo en cada manga:

- **Manga 1:** pesca Ana (`ana-1001`), la controla Luis (`luis-1002`).
- **Manga 2:** pesca Luis, le controla Ana.

Entra como Luis en un navegador y como Ana en otro (o en una ventana privada). En `/pescador`, Luis ve «Hacer la plica» en la manga 1: apunta las medidas en cm enteros y pulsa «Finalizar plica». Ana ve entonces su plica de la manga 1 y el botón «Aceptar plica».

El script también crea "Otra competición de prueba" sin admin, para comprobar que <admin@prueba.es> no la ve.

Usuario inicial del repo (scripts/setup-db.mjs): <admin@campeonato.es> / admin1234 (super_admin). Cambiar en producción.

Los usuarios de pescador que genera la app son el nombre y 4 cifras al azar (por ejemplo `ana-4821`). Los de prueba usan cifras fijas para poder documentarlos.
