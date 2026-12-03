# Specification Document (spec.md) - Portal Científico HIEF
**Proyecto:** Plataforma de Divulgación Científica del Hospital Interdistrital Evita (HIEF)  
**Institución:** Instituto Politécnico Formosa "Dr. Alberto Marcelo Zorrilla" (TSDSM)  
**Asignatura:** Práctica Profesional II / Ingeniería de Software II (2026)  
**Autores del Proyecto:** Lautaro Daniel Short, Fernando Agustín Laprida, Leandro Francisco Franco Sian  
**Versión:** 4.0.0 (Spec-Driven TypeScript Architecture)  

---

## 1. Visión General, Propósito y Alcance Legal
Plataforma web digital institucional diseñada para comunicar conocimiento científico, gestionar el flujo editorial de manuscritos (envío, revisión por pares, dictámenes y análisis asistido de documentos) y proveer un repositorio público con métricas de uso y descarga.

**Restricción Legal Inquebrantable:** El sistema es exclusivamente académico, científico y bibliográfico. Queda estrictamente prohibido el almacenamiento, procesamiento o tratamiento de historias clínicas, turnos médicos o datos sensibles de pacientes (Ley de Protección de Datos Personales).

---

## 2. Stack Tecnológico
*   **Backend (`/backend`):** Node.js + Express.js, TypeScript (`strict: true`), PostgreSQL (o MariaDB) con ORM Sequelize, `jsonwebtoken` (JWT), `bcrypt`, `multer`.
*   **Microservicio IA (`/ai-service`):** Python 3.11+ + FastAPI. El alcance propuesto del primer MVP es una checklist editorial explicable y aprobada por el equipo editorial. El análisis de similitud es una etapa independiente, pendiente de corpus autorizado y protocolo de evaluación; sus resultados no constituyen dictámenes de plagio. Ver la [especificación SDD del módulo de IA](./ai-service/spec.md).
*   **Frontend (`/frontend`):** React 18 + Vite + TypeScript (`.tsx`), Tailwind CSS (estrictamente prohibido estilos en línea), React Router DOM v6, Lucide React, Axios.

---

## 3. Arquitectura de Directorios (Modular / Feature-Based)
*   **Backend:** Organizado por dominios en `backend/src/modules/` (`auth`, `usuarios`, `especialidades`, `articulos`, `editorial`, `biblioteca`, `portal`, `dashboard`, `auditoria`, `metricas`, `notificaciones`, `ai`, `migracion`). Las asociaciones de Sequelize se centralizan en `backend/src/database/associations.ts`.
*   **Frontend:** Organizado en `frontend/src/features/` por dominio, `frontend/src/pages/` para vistas de ruta, `frontend/src/layouts/` (`DashboardLayout`, `Sidebar`, `Navbar`), y `frontend/src/api/` para clientes Axios tipados.

---

## 4. Matriz de Roles, Perfiles y Permisos (RBAC)
El sistema modela **5 roles persistidos en base de datos** (`STAFF`, `DDI`, `COMITE`, `EDITOR`, `ADMIN`) combinados con el atributo `is_author` y el acceso público de invitado:

1. **INVITADO (Sin Autenticación):** Consulta pública de la Revista Oficial HIEF, novedades institucionales, convocatorias, biblioteca pública y artículos con estado `PUBLICADO` (lectura online y descarga gratuita de PDFs).
2. **PERSONAL / AUTOR (`STAFF` con `is_author = true`):** Profesionales que inician sesión (dados de alta por `ADMIN` o mediante solicitud de registro en `/registro` con credencial adjunta aprobada por `ADMIN`) para enviar manuscritos (`Article`), consultar dictámenes anónimos y subir versiones corregidas (`ArticleVersion`).
3. **DEPARTAMENTO DE DOCENCIA E INVESTIGACIÓN (`DDI`):** Recibe envíos en Mesa de Entrada, valida pertinencia, realiza rechazos en escritorio fundamentados y asigna manuscritos a **1 o 3 revisores** activos del Comité Científico.
4. **MIEMBRO DEL COMITÉ CIENTÍFICO (`COMITE`):** Evalúa los expedientes asignados, consulta análisis asistidos preliminares como apoyo (sin reemplazar el criterio humano) y emite dictámenes formales (`APROBAR`, `APROBAR_CON_CORRECCIONES`, `RECHAZAR`) con observaciones.
5. **EDITOR (`EDITOR`):** Gestiona Convocatorias v2, valida correcciones editoriales, ejecuta la publicación o el retiro protegido por contraseña de manuscritos aprobados, administra documentos institucionales de Biblioteca, gestiona ediciones de la Revista Oficial HIEF / novedades de portada y consulta métricas analíticas. (También tendrá a cargo la Carga Masiva de Históricos cuando se habilite `/api/migracion`).
6. **ADMINISTRADOR (`ADMIN`):** Control total del sistema. Gestiona el CRUD de usuarios y solicitudes de registro, catálogo de especialidades médicas (`specialties`), auditoría inmutable (`audit_logs`), métricas y todos los flujos operativos.

## 4.1 Portal público y acceso institucional

La ruta inicial (`/`) presenta dos accesos claramente diferenciados:

- **Portal público:** no requiere autenticación. Presenta la identidad conjunta HIEF + Instituto Politécnico Formosa, la **Revista Oficial HIEF** (edición destacada y números anteriores), **Novedades y Comunicados**, convocatorias vigentes/próximas/recientes y el archivo público de manuscritos con búsqueda, filtro por año, lectura online y descarga de PDF respetando el nombre original del archivo.
- **Acceso institucional:** dirige al inicio de sesión (`/login`) de autores y personal hospitalario, e incluye solicitud de alta para autores (`/registro`) con carga de credencial profesional sujeta a aprobación expresa de un `ADMIN` antes de habilitar el ingreso.

La API pública solo devuelve artículos con estado `PUBLICADO`. No expone
borradores, manuscritos en revisión, dictámenes, reportes de IA, identificadores
de responsables ni rutas internas de archivos. La descarga también verifica
que el artículo siga publicado y que exista un PDF asociado. Un artículo sin
PDF no ofrece una descarga.

La ficha pública muestra título, resumen si está disponible, palabras clave,
especialidad, coautores si fueron declarados y año de publicación (derivado de
la fecha disponible del artículo hasta que exista una fecha editorial
específica). El estilo visual reutiliza la paleta institucional definida en el
frontend.

**Criterios de aceptación**

1. Una persona sin sesión puede abrir `/`, ver publicaciones actuales e
   históricas, buscar y filtrar por año.
2. Desde una publicación con PDF disponible, una persona puede descargarlo sin
   iniciar sesión.
3. Las rutas públicas nunca devuelven artículos no publicados ni sus archivos.
4. El acceso institucional lleva al login; después de autenticarse, la ruta
   inicial del área privada es `/dashboard`.
5. Si falla la carga del archivo público, la interfaz informa el problema y
   permite reintentar; no presenta resultados de ejemplo como si fueran datos
   reales.

---

## 5. Modelo de Datos Esencial (Sequelize TS)
*   `roles`: id, name (`STAFF`, `DDI`, `COMITE`, `EDITOR`, `ADMIN`), description.
*   `specialties`: id, name, description, active (baja lógica).
*   `users`: id, username, email, password, first_name, last_name, dni, active, is_author, is_guest, must_change_password, recibirNotificaciones, approvedAt, credential_filename, roleId (FK), specialtyId (FK).
*   `convocations`: id, title, fechaInicio (`DATETIME`), fechaFin (`DATETIME`), estado (`BORRADOR`, `PROGRAMADA`, `ABIERTA`, `CERRADA`), visibleEnLanding (`BOOLEAN`, default `false`).
*   `articles`: id, title, summary, keywords (JSON), coauthors (JSON), rejection_reason, state (`BORRADOR`, `PENDIENTE`, `EN_REVISION`, `REVISION_MENOR`, `APROBADO`, `RECHAZADO`, `PUBLICADO`), publishedAt, editionNumber, doi, responsibleId (FK), specialtyId (FK), convocatoriaId (FK).
*   `article_versions`: id, version_number, body_text, pdf_path, original_filename, ai_report (JSON), articleId (FK).
*   `committee_assignments`: id, read_status, reviewerId (FK), articleId (FK).
*   `reviews`: id, verdict (`APROBAR`, `APROBAR_CON_CORRECCIONES`, `RECHAZAR`), comments, observations (JSON), assignmentId (FK), versionId (FK).
*   `library_resources`: id, title, description, category, file_path, file_size, fileUrl, fileName, visibility (`PUBLICO`, `INTERNO`, `CONFIDENCIAL`), uploadedBy (FK opcional), specialtyId (FK opcional), createdAt, updatedAt.
*   `user_favorites`: id, userId (FK), targetType (`ARTICULO`, `RECURSO`), targetId, createdAt.
*   `revista_ediciones`: id, title, editionLabel, summary, coverImageUrl, pdfUrl, pdfFileName, publishedDate, isFeatured, isPublished, createdBy (FK), createdAt, updatedAt.
*   `portal_novedades`: id, title, category (`NOVEDAD`, `JORNADA`, `COMUNICADO`, `DESTACADO`), summary, imageUrl, attachmentUrl, attachmentFileName, externalLink, isPublished, isPinned, createdBy (FK), createdAt, updatedAt.
*   `notificaciones`: id, userId (FK), title, message, read, tipo, referenciaId, createdAt.
*   `audit_logs`: id, userId (FK opcional), actorName, actorRole, action, entityType, entityId, summary, details (JSON), createdAt.
*   `metric_events`: id, eventType (`VISIT`, `DOWNLOAD`), entityType (`PORTAL`, `ARTICULO`, `RECURSO_BIBLIOTECA`), entityId, specialtyId (FK opcional), visitorHash, createdAt.

---

## 5.1 Reglas de Negocio - Convocatorias v2

El sistema admite **múltiples convocatorias abiertas simultáneamente**; no existe la restricción de una sola convocatoria activa.

Una convocatoria tiene exactamente uno de estos estados de ciclo de vida:

*   `BORRADOR`: solo visible dentro de la gestión institucional y no disponible para envíos ni para `PortalHome`.
*   `PROGRAMADA`: configuración futura que puede mostrarse públicamente solo según `visibleEnLanding`.
*   `ABIERTA`: convocatoria vigente en la que los autores pueden enviar manuscritos.
*   `CERRADA`: convocatoria finalizada y retirada de los envíos y de las grillas activas.

`fechaInicio` y `fechaFin` tienen precisión exacta `DATETIME` (fecha y hora). Las fechas se almacenan y muestran con precisión de hora completa.

El campo booleano `visibleEnLanding` tiene valor por defecto `false`. Una convocatoria `PROGRAMADA` solo se muestra en `PortalHome` si `visibleEnLanding = true`, con la etiqueta "A abrir el [fecha y hora]". Las convocatorias `BORRADOR` nunca se muestran públicamente.

Una tarea programada con `node-cron` automatiza las transiciones:

*   `PROGRAMADA` -> `ABIERTA` cuando se alcanza `fechaInicio`.
*   `ABIERTA` -> `CERRADA` cuando se cumple `fechaFin`.

### Gestión y edición

Los roles `ADMIN` y `EDITOR` pueden editar el título, la descripción, `visibleEnLanding` y `fechaFin` (prórroga). Si la convocatoria está en estado `ABIERTA`, `fechaInicio` queda bloqueada y no puede modificarse.

La acción "Guardar cambios" y el botón independiente "Finalizar ahora" requieren re-autenticación con la contraseña actual del usuario. La contraseña debe validarse con `bcrypt`.

*   "Guardar cambios" aplica las modificaciones permitidas por el estado de la convocatoria.
*   "Finalizar ahora" solo está disponible si el estado es `ABIERTA`; cambia el estado a `CERRADA` y fija `fechaFin` al instante actual.

Si la contraseña proporcionada es incorrecta, ambas acciones devuelven `401`.

### Portal público y Biblioteca

`PortalHome` debe mostrar:

*   Una grilla con todas las convocatorias en estado `ABIERTA`.
*   Las convocatorias próximas en estado `PROGRAMADA` que tengan `visibleEnLanding = true`.
*   El historial de convocatorias `CERRADA` cuya antigüedad sea menor o igual a 60 días.

Cada convocatoria cerrada del historial debe mostrar la cantidad de artículos asociados con estado `PUBLICADO` y un enlace directo a la Biblioteca filtrada por esa convocatoria.

La Biblioteca pública permite filtrar el listado mediante `convocatoriaId`.

## 5.2 Recursos de Biblioteca: manuales y documentos institucionales

Los manuales, protocolos, guías clínicas, normativas y otros documentos institucionales son recursos PDF independientes de los artículos (`articles`) y de las convocatorias (`convocations`). No son papers y no participan del flujo editorial ni de envíos por convocatoria.

Solo los roles `ADMIN` y `EDITOR` pueden cargar o eliminar estos recursos. La consulta y descarga de recursos con visibilidad `PUBLICO` son públicas. Los archivos se guardan bajo `backend/uploads/library/`, con límite de 20 MB, y se sirven mediante `/uploads/library/<archivo>.pdf`.

La tabla existente `library_resources` conserva sus columnas históricas (`file_path`, `file_size`, `visibility` y `specialtyId`) y agrega `description`, `fileUrl` y `fileName`. `category` sigue siendo texto (`STRING`); se pueden usar categorías como `MANUAL`, `PROTOCOLO`, `GUIA`, `NORMATIVA` y `OTRO`. `uploadedBy` es una FK opcional a `users.id`; los timestamps `createdAt` y `updatedAt` se conservan.

La API de gestión es `GET /api/library-resources` (pública, con filtros opcionales `category` y `search`), `POST /api/library-resources` (protegida; `multipart/form-data` con `file`, `title`, `category` y `description` opcional) y `DELETE /api/library-resources/:id` (protegida). La subida acepta únicamente archivos `application/pdf`; formato o tamaño inválido devuelve `400`.

### Envío de manuscritos

Cuando un `AUTOR` sube un manuscrito, es obligatorio seleccionar una convocatoria en estado `ABIERTA` mediante `convocatoriaId`. No se aceptan envíos asociados a convocatorias `BORRADOR`, `PROGRAMADA` o `CERRADA`.

---

## 6. Contratos y Estándares API
*   **Documento de Contratos (Fuente de la Verdad de Endpoints y DTOs):** Todos los endpoints por módulo, métodos HTTP, roles requeridos y estructuras de payloads/responses están definidos obligatoriamente en el archivo [`Contrato.md`](./Contrato.md) ubicado en la raíz del proyecto. El contrato de IA sigue pendiente de aprobación; la propuesta está en la [especificación del módulo](./ai-service/spec.md).
*   **Formato JSON estándar:** 
    *   Éxito: `{ "success": true, "data": <payload> }`
    *   Error: `{ "success": false, "error": "Mensaje legible" }`
*   **Seguridad:** Autenticación mediante cookie `HttpOnly` `token` (con soporte de Bearer Token JWT en cabecera `Authorization`). Contraseñas protegidas con `bcrypt`. Límite de 10 intentos fallidos con bloqueo temporal de 30 minutos, rate limiting por IP en endpoints sensibles y cabeceras HTTP defensivas en Express y Nginx (ver [`Seguridad_OWASP.md`](./Seguridad_OWASP.md)).
*   **Manejo de Archivos:** Middleware `multer` para validación estricta de formato y tamaño (manuscritos PDF hasta 10 MB en almacenamiento privado, manuales de biblioteca PDF hasta 20 MB y ediciones completas de la Revista Oficial hasta 100 MB).
