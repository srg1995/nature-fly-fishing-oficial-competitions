# Usuarios de prueba (solo desarrollo)

Se crean con `bun db:seed:roles` (después de `bun db:migrate`). Usar siempre contra la base de datos de desarrollo, nunca contra producción.

| Rol                     | Usuario              | Contraseña | Notas                                 |
| ----------------------- | -------------------- | ---------- | ------------------------------------- |
| Superadmin              | superadmin@prueba.es | super1234  | Ve y gestiona todas las competiciones |
| Admin                   | admin@prueba.es      | admin1234  | Solo gestiona "Competición de prueba" |
| Admin sin competiciones | admin2@prueba.es     | admin1234  | No debe entrar en ninguna             |
| Pescador                | ana-1001             | trucha1    | Lote 1 (AC), pareja de Luis |
| Pescador                | luis-1002            | trucha2    | Lote 2, pareja de Ana |
| Pescador                | eva-1003             | trucha3    | Lote 3 (AC), pareja de Pablo |
| Pescador                | pablo-1004           | trucha4    | Lote 4, pareja de Eva |
| Pescador                | marta-1005           | trucha5    | Lote 5, pareja de Jorge |
| Pescador                | jorge-1006           | trucha6    | Lote 6, pareja de Marta |

## Lotes y mangas de prueba

El script deja la "Competición de prueba" en curso, con las mangas 1 y 2 publicadas. Los seis pescadores van por parejas que comparten tramo: Ana-Luis, Eva-Pablo y Marta-Jorge. En las mangas impares pesca el primero y le controla el segundo; en las pares, al revés. Ana y Eva son de alta competición (AC).

Las mangas 1 y 2 quedan rellenas como si todo hubiera ido bien: cada controlador apuntó las capturas, finalizó la plica y el pescador la aceptó. Así se ve ya la clasificación y el admin puede cerrar esas mangas y publicar la 3, donde se prueba la plica desde el móvil (pesca Ana y la controla Luis). Cada vez que se ejecuta el script, las plicas de esa competición se vuelven a crear desde cero.

El script también crea "Otra competición de prueba" sin admin, para comprobar que <admin@prueba.es> no la ve.

Usuario inicial del repo (scripts/setup-db.mjs): <admin@campeonato.es> / admin1234 (super_admin). Cambiar en producción.

Los usuarios de pescador que genera la app son el nombre y 4 cifras al azar (por ejemplo `ana-4821`). Los de prueba usan cifras fijas para poder documentarlos.
