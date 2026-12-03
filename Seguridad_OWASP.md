# Pruebas de Ciberseguridad y Hardening OWASP Top 10

Este documento registra la auditoría defensiva basada en **OWASP Top 10** realizada sobre la plataforma **HIEF Journal** (backend Express/Sequelize, frontend React/Vite y proxy Docker Nginx), así como las medidas de endurecimiento aplicadas y verificadas.

---

## 1. Alcance y metodología

- **Entorno evaluado:**
  - Backend API Express + Sequelize (`http://localhost:3000` y contenedor `chief-journal-backend`).
  - Frontend SPA servido mediante Nginx en Docker (`http://localhost:8080`, contenedor `chief-journal-frontend`).
  - Dependencias de producción (`npm audit --omit=dev` en `backend/` y `frontend/`).
- **Criterios evaluados:** OWASP Top 10 (A01 Broken Access Control / IDOR, A02 Cryptographic Failures, A03 Injection & Path Traversal, A04 Insecure Design & Uploads, A05 Security Misconfiguration, A06 Vulnerable & Outdated Components, A07 Identification & Authentication Failures).

---

## 2. Resultados de la suite automatizada (28 / 28 PASS)

Tras aplicar las medidas de hardening y reconstruir las imágenes Docker, las **28 verificaciones automatizadas** finalizaron con **28 PASS / 0 FAIL**:

| Categoría OWASP | Verificaciones | Resultado | Detalle comprobado |
|---|---:|---|---|
| **A01 — Broken Access Control / IDOR** | 12 | **12 / 12 PASS** | Endpoints protegidos devuelven `401` sin sesión (`/usuarios`, `/auditoria`, `/metricas/overview`, `/articulos`). El rol `STAFF` recibe `403` en rutas administrativas/editoriales (`GET /usuarios`, `GET /auditoria`, `GET /metricas/overview`, `PUT /articulos/:id/asignar`, `PATCH /articulos/:id/publicar`). Ruta legacy `PUT /api/articulos/:id/status` confirmada eliminada (`404`). Acceso IDOR a PDF privado de otro autor bloqueado (`403`) y endpoint público `/api/articulos/publicados/:id/pdf` rechaza artículos no publicados (`404`). |
| **A02 — Cryptographic Failures** | 3 | **3 / 3 PASS** | Cookie de sesión JWT emitida con flags `HttpOnly` y `SameSite`. El endpoint `GET /api/usuarios` no expone hashes de contraseñas (`passwordHash`). |
| **A03 — Injection & Path Traversal** | 3 | **3 / 3 PASS** | Payloads SQLi en `/api/auth/login` rechazados por validación (`400`). Búsquedas con cadenas SQLi en `/api/auditoria?search=` parametrizadas de forma segura por Sequelize (`200`, sin errores `500`). Intentos de path traversal en `/uploads/library/..%2F..%2F.env` bloqueados (`404`). |
| **A04 — Insecure Design & Uploads** | 3 | **3 / 3 PASS** | Publicación fuera de estado válido (`PENDIENTE`) rechazada (`409`). Retiro de artículo `PUBLICADO` con contraseña inválida rechazado (`401`). Subida de archivo `.html` disfrazado en `/api/library-resources` rechazada (`400`). |
| **A05 — Security Misconfiguration** | 6 | **6 / 6 PASS** | `X-Powered-By` oculto en Express; `server_tokens off` en Nginx. Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Content-Security-Policy` activas y sin duplicados. CORS rechaza orígenes no autorizados. |
| **A07 — Auth & Session Management** | 1 | **1 / 1 PASS** | Tokens JWT con firma adulterada rechazados (`401`). Adicionalmente verificado bloqueo temporal por 10 intentos fallidos (30 min), revocación inmediata de cuentas deshabilitadas (`403` + cierre forzado en cliente) y rate-limiting por IP. |

---

## 3. Medidas de hardening implementadas

### 3.1 Backend Express (`backend/src/`)
- **[`backend/src/middlewares/security.middleware.ts`](./backend/src/middlewares/security.middleware.ts)** y **[`backend/src/app.ts`](./backend/src/app.ts)**:
  - `app.disable("x-powered-by")` para ocultar la firma del servidor Express.
  - `app.set("trust proxy", 1)` para preservar la IP real del cliente detrás de Nginx / Cloudflare Tunnel.
  - Cabeceras defensivas globales: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` y `Cross-Origin-Opener-Policy: same-origin`.
  - Límite explícito de cuerpo JSON y `urlencoded` a `2mb` (`express.json({ limit: "2mb" })`).
- **[`backend/src/middlewares/rate-limit.middleware.ts`](./backend/src/middlewares/rate-limit.middleware.ts)**:
  - Limitador de tasa por IP en memoria con limpieza automática de ventanas expiradas y cabeceras estándar `X-RateLimit-Limit`, `X-RateLimit-Remaining` y `Retry-After` (`429 Too Many Requests`):
    - `POST /api/auth/login` (`backend/src/modules/auth/auth.routes.ts`): máximo **25 solicitudes / 15 min** por IP (complementa el bloqueo de 10 intentos fallidos por cuenta).
    - `POST /api/auth/register`: máximo **10 solicitudes / 15 min** por IP.
    - `POST /api/metricas/track` (`backend/src/modules/metricas/metricas.routes.ts`): máximo **300 eventos / min** por IP.

### 3.2 Proxy inverso Docker Nginx (`frontend/nginx.conf`)
- `server_tokens off;` para ocultar la versión exacta de Nginx.
- Cabeceras HTTP defensivas con `always`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Content-Security-Policy`: política estricta (`default-src 'self'; script-src 'self'; ...; frame-src 'self' blob:; object-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self';`) compatible con la vista previa embebida de PDFs.
- `proxy_hide_header` sobre las cabeceras repetidas en rutas proxiadas (`/api/`, `/uploads/`, `/health`) para emitir respuestas HTTP limpias sin duplicados.

### 3.3 Dependencias — A06 (`npm audit --omit=dev`)
- **Parcheadas sin breaking changes (`npm audit fix`):**
  - `backend`: `body-parser` (*High* — DoS).
  - `frontend`: `follow-redirects` (*High*). El frontend de producción quedó con **0 vulnerabilidades High**.
- **Pendientes de evaluación (requieren upgrade mayor con breaking changes, riesgo bajo en el uso actual):**
  - `backend`: `zod` v3 → v4 (*High* en colecciones sobredimensionadas; mitigado parcialmente por límite JSON de `2mb`) y `uuid` transitivo en `sequelize` (*Moderate*).
  - `frontend`: `react-router-dom` v6 → v7 (*Moderate*; el open redirect con `\` ya está mitigado en `frontend/src/pages/Login.tsx` mediante `getSafeInternalRedirect`, y el aviso de hidratación SSR no aplica por tratarse de una SPA cliente).
