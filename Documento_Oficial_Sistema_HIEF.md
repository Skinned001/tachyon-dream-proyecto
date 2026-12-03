# Documento Oficial de Desarrollo del Sistema
## Plataforma de Gestión Editorial y Biblioteca Científica — Portal Científico HIEF

**Instituciones:** Hospital Interdistrital Evita (HIEF) · Instituto Politécnico Formosa (IPF)  
**Proyecto:** Sistema Web de Revista Científica, Revisión por Pares Doble Ciego y Biblioteca Virtual de Libre Acceso  
**Versión de referencia:** 1.0 (Rama principal `main` — Integración Final)  
**Fecha de emisión:** Diciembre de 2026  

---

## 1. Propósito y Resumen Ejecutivo

El **Portal Científico HIEF** es una plataforma web institucional diseñada para centralizar, estandarizar y transparentar el ciclo completo de producción, evaluación por pares y publicación científica del **Hospital Interdistrital Evita**, desarrollado en articulación con el **Instituto Politécnico Formosa**.

El sistema resuelve dos necesidades complementarias dentro de una misma arquitectura:
1. **Difusión científica y documental de acceso abierto:** ofrece a profesionales de la salud, estudiantes y comunidad general acceso público, gratuito y sin barreras de registro a artículos científicos publicados, ediciones completas de la Revista Oficial HIEF, novedades institucionales y manuales/protocolos hospitalarios.
2. **Gestión editorial interna trazable y anónima:** provee a autores, Docencia e Investigación (DDI), Comité Científico, Editores y Administradores un flujo estructurado de envío, revisión por pares doble ciego, versionado inmutable de manuscritos, dictámenes justificados, publicación controlada, métricas de uso y auditoría completa.

---

## 2. Proceso y Metodología de Desarrollo

El desarrollo se ejecutó bajo un enfoque de **Desarrollo Guiado por Especificaciones (*Spec-Driven Development*, SDD)** con los siguientes lineamientos de ingeniería:

- **Fuentes de verdad documentales:** todas las reglas de negocio, contratos REST y estructura modular están formalizados en `spec.md`, `Contrato.md`, `Estructura.md` y `Seguridad_OWASP.md`.
- **Tipado estricto y mantenibilidad:** backend (Node.js + Express + Sequelize) y frontend (React 18 + Vite + Tailwind CSS) implementados en **TypeScript en modo estricto** (`strict: true`), sin tipos dinámicos `any` ni estilos inline.
- **Arquitectura modular y contenedorizada:** separación en cuatro servicios orquestados mediante Docker Compose (`MySQL 8.0`, `Backend API`, `Frontend SPA + Proxy Nginx` y `AI Service` en Python/FastAPI).
- **Validación integral:** el sistema atravesó pruebas funcionales con usuarios remotos reales (publicado temporalmente mediante túnel seguro) y una **auditoría defensiva OWASP Top 10** con resultado **28 / 28 controles aprobados (0 fallos)**.

---

## 3. Funciones del Sistema

### 3.1 Portal Público y Biblioteca de Libre Acceso (sin inicio de sesión)
- **Portada Institucional (`/`):** presentación de la Revista Oficial HIEF (edición vigente y archivo histórico paginado/controlado con lectura y descarga PDF), sección de Novedades institucionales con vista compacta y modal lector responsivo para textos extensos, y grilla dinámica de Convocatorias (*Abiertas*, *Próximas programadas* y *Cerradas recientes de los últimos 60 días*).
- **Biblioteca Virtual (`/biblioteca`):** búsqueda por texto, filtrado por especialidad médica, convocatoria, categoría documental y tipo de recurso, con **paginación integrada** (`PaginationBar`), vista previa embebida de PDF (`?inline=1`) y descarga con nombre de archivo original restaurado.
- **Biblioteca Personal (*Mis guardados*):** los usuarios autenticados pueden marcar artículos y manuales como favoritos para acceso rápido desde el panel principal.

### 3.2 Autenticación, Cuentas, Perfiles y Restablecimiento de Contraseña
- **Registro con validación administrativa y trazabilidad de convocatoria (`/registro`):** los profesionales solicitan alta con **doble confirmación de contraseña**, **validación de dominios de correo electrónico** (`emailDomain.ts`), credencial profesional adjunta (PDF/imagen) y selección de la **convocatoria abierta** por la cual se postulan. La cuenta nace inactiva hasta su aprobación o rechazo justificado por un Administrador, quien puede gestionar usuarios en tabla paginada, confirmar la convocatoria de aceptación e inspeccionar la ficha completa (*Ver detalles*, badge **Autor Invitado**, fechas, comentarios y credencial).
- **Inicio de sesión seguro (`/login`) y cambio forzado de clave temporal:** autenticación con cookies `HttpOnly` + `SameSite`, bloqueo automático por 30 minutos tras 10 intentos fallidos, cierre forzado en tiempo real si un Administrador deshabilita la cuenta y **modal obligatorio de cambio de contraseña** (`ForcePasswordChangeModal`) cuando el usuario ingresa con una clave temporal reseteada por Administración.
- **Solicitud y restablecimiento asistido de contraseña (*"¿Olvidaste tu contraseña?"*):** desde la pantalla de ingreso, cualquier usuario puede enviar una solicitud al equipo Administrador con respuesta anti-enumeración; el Administrador recibe una notificación directa para generar una contraseña temporal desde Gestión de Usuarios, disparando aviso por correo (SMTP) y notificación interna al usuario.
- **Mi Perfil (`/perfil`):** edición de nombre, apellido, nombre de usuario y fotografía de perfil, visualización de rol/estado y cambio voluntario de contraseña.

### 3.3 Ciclo Editorial Doble Ciego en Cuatro Etapas
1. **Envío, Autoguardado, Coautores y Versionado Inmutable (`/mis-articulos`):** los autores habilitados cargan manuscritos PDF (hasta 10 MB) asociados obligatoriamente a una convocatoria en estado `ABIERTA`, con autoguardado automático del formulario y mención/búsqueda de coautores registrados. Ante observaciones, suben nuevas versiones (`v2`, `v3`, ...) preservando el historial completo de archivos.
2. **Mesa de Entrada DDI (`/mesa-entrada`):** Docencia e Investigación evalúa la pertinencia inicial del trabajo, pudiendo rechazarlo en admisión con justificación o derivarlo al Comité Científico asignando **1 o 3 evaluadores**.
3. **Revisión por Pares Doble Ciego (`/revisiones`):** cada miembro del Comité accede únicamente a los manuscritos asignados sin conocer la identidad del autor y emite su dictamen (*Aprobado*, *Revisión menor*, *Revisión mayor* o *Rechazado*) con comentarios obligatorios para el autor (mostrados de forma anónima) y notas internas. Cuando se asignan 3 jueces, el sistema consolida la decisión colegiada.
4. **Publicación, Visibilidad y Retiro Controlado (`/editor`):** el Editor valida correcciones finales, publica trabajos aprobados con impacto inmediato en la Biblioteca pública y puede retirar (despublicar a privado) un artículo publicado exigiendo re-autenticación con contraseña y motivo auditable.

### 3.4 Gestión de Convocatorias Automatizadas (`/convocatorias`)
- Creación y edición de convocatorias con estados `BORRADOR`, `PROGRAMADA`, `ABIERTA` y `CERRADA`.
- **Automatización por tareas programadas (`node-cron`):** apertura automática al llegar la fecha de inicio, recordatorio automático 48 horas antes del cierre y cierre automático al vencimiento.
- Acciones críticas ("Publicar ahora" y "Finalizar ahora") protegidas mediante confirmación de contraseña.

### 3.5 Gestión de Contenidos, Notificaciones, Métricas, Auditoría e IA
- **Documentos Institucionales (`/recursos-biblioteca`):** carga y baja de manuales, protocolos, guías clínicas y normativas en PDF (hasta 20 MB) con control de visibilidad.
- **Gestión del Portal (`/gestion-portal`):** administración y edición de ediciones completas de la Revista Oficial HIEF (PDF hasta 100 MB + portada) y publicación de novedades institucionales.
- **Notificaciones Responsivas (`/notificaciones` y campana global):** avisos en tiempo real por cambios editoriales, resultados de análisis IA, convocatorias, registros pendientes y pedidos de restablecimiento de contraseña, con redirección directa al artículo o sección pertinente según rol y preferencia de silenciamiento de convocatorias.
- **Métricas Analíticas (`/admin/metricas`):** tablero visual con registros de vistas y descargas (incluyendo accesos anónimos desde la biblioteca pública), distribución de artículos por estado, actividad por especialidad y tiempos promedio de revisión.
- **Auditoría Inmutable (`/admin/auditoria`):** registro cronológico filtrable y paginado de todas las acciones administrativas, de seguridad y editoriales.
- **Manual de Usuario Integrado (`/ayuda`):** guía interactiva dentro del sistema filtrada según el rol del usuario, incluyendo sección dedicada a la revisión y asistencia por IA.
- **Análisis Automatizado de Similitud IA (integrado en el flujo editorial):** microservicio FastAPI integrado al circuito editorial que ejecuta análisis automático de similitud textual al subir `v1` o `v2+` (con botón *Re-analizar* directo en el expediente y tipografía ampliada de fácil lectura) contra el Corpus HIEF y bases abiertas (`OpenAlex`, `Crossref`, `Europe PMC` usando solo frases breves sanitizadas, sin subir PDFs completos), notificando automáticamente a DDI, Comité y Editor como herramienta de apoyo técnico no vinculante.

---

## 4. Matriz de Roles y Permisos

| Rol | Alcance funcional principal |
|---|---|
| **Público (sin sesión)** | Consulta y descarga de artículos `PUBLICADO`, manuales públicos, Revista Oficial, novedades y convocatorias. |
| **STAFF / Autor** | Envío de manuscritos en convocatorias abiertas, seguimiento de dictámenes anónimos, carga de versiones corregidas (`v2+`), favoritos y gestión de perfil. |
| **DDI (Docencia e Investigación)** | Revisión de Mesa de Entrada, admisión/rechazo inicial, asignación de 1 o 3 evaluadores del Comité Científico y consulta de análisis de similitud. |
| **COMITE (Comité Científico)** | Evaluación doble ciego de manuscritos asignados, emisión de dictámenes con justificación y revisión de versiones corregidas. |
| **EDITOR (Editor de Revista)** | Publicación y retiro de artículos, gestión de convocatorias, carga de manuales/documentos institucionales, Revista Oficial, novedades y tablero de métricas. |
| **ADMIN (Administrador)** | Control total de usuarios, aprobación de solicitudes de registro, restablecimiento de contraseñas, gestión de especialidades, auditoría completa y acceso integral al resto de módulos. |

---

## 5. Alcances del Sistema

El sistema entrega de forma operativa y verificada:
- **Cobertura completa del ciclo editorial científico hospitalario**, desde la convocatoria hasta la publicación pública y eventual retiro.
- **Seguridad defensiva verificada (OWASP Top 10 — 28/28 PASS):** control de acceso por rol e IDOR, cookies `HttpOnly`/`SameSite`, consultas SQL parametrizadas, prevención de path traversal, validación estricta de MIME/tamaño de archivos, cabeceras HTTP defensivas (`CSP`, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`), rate-limiting por IP en login/registro/restablecimiento/métricas y bloqueo por intentos fallidos.
- **Diseño institucional responsivo y accesible:** interfaz adaptada a escritorio, tablets y dispositivos móviles con contraste verificado y tipografía legible.
- **Despliegue reproducible:** empaquetado completo en Docker Compose con separación de base de datos, API, proxy inverso Nginx y microservicio IA, más almacenamiento local estructurado en `backend/uploads/`.

---

## 6. Límites, Restricciones y Exclusiones Explícitas

Para delimitar con precisión el alcance formal del proyecto, se establecen los siguientes límites:

1. **Prohibición estricta de datos clínicos o de pacientes:** el sistema es exclusivamente **académico, editorial y bibliográfico**. No almacena historias clínicas, datos identificatorios de pacientes ni reemplaza un sistema HIS/HCE. Los manuscritos cargados deben respetar anonimización ética previa.
2. **Restablecimiento de contraseña mediado por Administrador:** el sistema no envía enlaces de auto-recuperación automática por correo electrónico; las solicitudes de *"¿Olvidaste tu contraseña?"* notifican internamente al Administrador, quien valida la identidad y genera la clave temporal.
3. **Dependencia de infraestructura SMTP institucional:** las notificaciones por correo electrónico externo (aprobación, habilitación o baja de cuentas) requieren configurar credenciales SMTP válidas en las variables de entorno del servidor; ante ausencia de SMTP, el sistema continúa operando normalmente mediante notificaciones internas.
4. **Módulo de IA como apoyo preliminar no vinculante:** el microservicio de análisis de similitud (`ai-service`) es un prototipo de asistencia técnica; no reemplaza bases comerciales de detección de plagio externas (como Turnitin/iThenticate) ni emite decisiones editoriales automáticas.
5. **Almacenamiento en sistema de archivos local:** los documentos PDF e imágenes se persisten en volúmenes locales (`backend/uploads/`) y no en almacenamiento de objetos en la nube (S3/GCS), por lo que requieren respaldo periódico del volumen junto con la base de datos.
6. **Límites de formato y tamaño de archivos:**
   - Manuscritos científicos: solo PDF, máximo **10 MB**.
   - Manuales y documentos de biblioteca: solo PDF, máximo **20 MB**.
   - Ediciones completas de la Revista Oficial HIEF: solo PDF, máximo **100 MB**.
   - Credenciales de registro y fotografías de perfil: formatos de imagen/PDF autorizados hasta **5 MB**.
7. **Funcionalidades fuera del alcance de esta versión (v1.0):**
   - Asignación automática de identificadores **DOI** (Crossref/DataCite) o cosechado OAI-PMH.
   - Pasarelas de pago o suscripciones (la plataforma adopta modelo de acceso abierto institucional gratuito).
   - Módulo de carga masiva histórica automatizada (`migracion`), dejado planificado para una etapa posterior.
   - Autenticación federada externa (SSO/OAuth/Active Directory).
   - Actualizaciones mayores con *breaking changes* de librerías de terceros (`zod` v4, `react-router-dom` v7), documentadas en `Seguridad_OWASP.md` para evaluación futura.

---

## 7. Requisitos para Puesta en Producción Institucional

1. **Dominio propio y certificado HTTPS (TLS):** reemplazar el entorno local/túnel temporal por un dominio institucional (`https://...`) con `COOKIE_SECURE=true` y `FRONTEND_ORIGIN` apuntando al dominio oficial.
2. **Respaldos programados (Backup):** automatizar copias diarias de la base de datos MySQL y del directorio/volumen `backend/uploads/`.
3. **Credenciales seguras de producción:** rotar `JWT_SECRET`, contraseñas de base de datos y credenciales de las cuentas iniciales de demostración antes de abrir acceso al público.
4. **Configuración SMTP institucional:** cargar las variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASS` para habilitar avisos por correo.
