# Usuarios de prueba (solo desarrollo)

Se crean con `bun db:seed:roles` (después de `bun db:migrate`). Usar siempre contra la base de datos de desarrollo, nunca contra producción.

| Rol | Usuario | Contraseña | Notas |
|---|---|---|---|
| Superadmin | superadmin@prueba.es | super1234 | Ve y gestiona todas las competiciones |
| Admin | admin@prueba.es | admin1234 | Solo gestiona "Competición de prueba" |
| Admin sin competiciones | admin2@prueba.es | admin1234 | No debe entrar en ninguna |
| Pescador | prue-001 | trucha1 | Competición de prueba |
| Pescador | prue-002 | trucha2 | Competición de prueba |
| Pescador | prue-003 | trucha3 | Competición de prueba |
| Pescador | prue-004 | trucha4 | Competición de prueba |
| Pescador | prue-005 | trucha5 | Competición de prueba |
| Pescador | prue-006 | trucha6 | Competición de prueba |

El script también crea "Otra competición de prueba" sin admin, para comprobar que admin@prueba.es no la ve.

Usuario inicial del repo (scripts/setup-db.mjs): admin@campeonato.es / admin1234 (super_admin). Cambiar en producción.
