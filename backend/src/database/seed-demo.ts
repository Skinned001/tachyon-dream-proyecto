import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { sequelize } from '../config/database.js';
import { uploadsDirectory } from '../config/uploads.js';
import { Articulo } from '../modules/articulos/Articulo.model.js';
import { ArticuloVersion } from '../modules/articulos/ArticuloVersion.model.js';
import { AuditLog } from '../modules/auditoria/AuditLog.model.js';
import { Favorito } from '../modules/biblioteca/Favorito.model.js';
import { RecursoBiblioteca } from '../modules/biblioteca/RecursoBiblioteca.model.js';
import { AsignacionComite } from '../modules/editorial/AsignacionComite.model.js';
import { Convocatoria } from '../modules/editorial/Convocatoria.model.js';
import { Revision } from '../modules/editorial/Revision.model.js';
import { Especialidad } from '../modules/especialidades/Especialidad.model.js';
import { MetricEvent } from '../modules/metricas/MetricEvent.model.js';
import { Notificacion } from '../modules/notificaciones/Notificacion.model.js';
import { PortalNovedad } from '../modules/portal/PortalNovedad.model.js';
import { RevistaEdicion } from '../modules/portal/RevistaEdicion.model.js';
import { Rol } from '../modules/usuarios/Rol.model.js';
import { Usuario } from '../modules/usuarios/Usuario.model.js';
import { setupAssociations } from './associations.js';
import { cleanupDuplicateUserDniIndexes } from './cleanupIndexes.js';
import { synchronizeRoles } from './roles.js';

const toPdfSafeAscii = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/([\\()])/g, '\\$1');

const wrapLines = (text: string, maxChars = 78): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current ? `${current} ${word}` : word).length <= maxChars) {
      current = current ? `${current} ${word}` : word;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

const createValidPdfFile = (
  targetPath: string,
  title: string,
  subtitle: string,
  paragraphs: string[],
): number => {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const streamOps: string[] = [
    '0.03 0.23 0.23 rg',
    '40 755 515 50 re f',
    'BT',
    '/F2 12 Tf',
    '1 1 1 rg',
    '56 783 Td',
    `(HOSPITAL INTERDISTRITAL EVITA - REVISTA CIENTIFICA HIEF) Tj`,
    '/F1 9 Tf',
    '0 -16 Td',
    `(Formosa, Argentina | Instituto Politecnico Formosa | Documento Academico) Tj`,
    'ET',
    'BT',
    '0.06 0.18 0.18 rg',
    '/F2 15 Tf',
    '50 715 Td',
  ];

  const titleLines = wrapLines(toPdfSafeAscii(title), 54);
  titleLines.forEach((line, idx) => {
    if (idx > 0) streamOps.push('0 -20 Td');
    streamOps.push(`(${line}) Tj`);
  });

  streamOps.push('/F1 10 Tf', '0.18 0.36 0.33 rg', '0 -22 Td');
  streamOps.push(`(${toPdfSafeAscii(subtitle)}) Tj`);

  streamOps.push('0.12 0.22 0.21 rg', '/F1 10.5 Tf', '0 -26 Td');

  for (const paragraph of paragraphs) {
    const lines = wrapLines(toPdfSafeAscii(paragraph), 78);
    lines.forEach((line) => {
      streamOps.push(`(${line}) Tj`, '0 -15 Td');
    });
    streamOps.push('0 -8 Td');
  }

  streamOps.push(
    '/F1 8.5 Tf',
    '0.35 0.48 0.45 rg',
    '0 -18 Td',
    '(Material estrictamente academico y bibliografico. Sin datos clinicos ni de pacientes.) Tj',
    'ET',
  );

  const streamContent = `${streamOps.join('\n')}\n`;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const buffer = Buffer.from(pdf, 'utf8');
  fs.writeFileSync(targetPath, buffer);
  return buffer.length;
};

const daysAgo = (days: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
};

const daysFromNow = (days: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

const formatFileSize = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const runDemoSeed = async (): Promise<void> => {
  setupAssociations();
  await sequelize.authenticate();
  await cleanupDuplicateUserDniIndexes();
  await sequelize.sync({ alter: true });
  await synchronizeRoles();

  const passwordHash = await bcrypt.hash('Hief2026*', 10);

  // 1. Especialidades médicas reales
  const specialtyCatalog = [
    { name: 'Clínica Médica', description: 'Medicina interna y seguimiento integral hospitalario.' },
    { name: 'Cirugía General', description: 'Procedimientos quirúrgicos y recuperación postoperatoria.' },
    { name: 'Pediatría', description: 'Salud infantil, neonatal y adolescencia.' },
    { name: 'Terapia Intensiva', description: 'Cuidados críticos y soporte vital avanzado.' },
    { name: 'Cardiología', description: 'Prevención, diagnóstico y protocolos cardiovasculares.' },
    { name: 'Infectología', description: 'Control de infecciones asociadas al cuidado de la salud.' },
    { name: 'Emergentología', description: 'Atención inicial, triage y respuesta en guardia.' },
    { name: 'Enfermería y Cuidados Críticos', description: 'Prácticas basadas en evidencia en enfermería hospitalaria.' },
  ];

  const specialtyMap = new Map<string, Especialidad>();
  for (const spec of specialtyCatalog) {
    const [row] = await Especialidad.findOrCreate({
      where: { name: spec.name },
      defaults: { ...spec, active: true },
    });
    specialtyMap.set(spec.name, row);
  }

  // 2. Roles
  const roles = await Rol.findAll();
  const roleMap = new Map(roles.map((r) => [r.name, r]));
  const getRoleId = (name: string): number => {
    const found = roleMap.get(name);
    if (!found) throw new Error(`Rol no encontrado: ${name}`);
    return found.id;
  };

  // 3. Usuarios realistas + cuentas base
  const demoUsers = [
    { username: 'admin', email: 'admin@hief.gob.ar', first_name: 'Administrador', last_name: 'HIEF', dni: 'SEED-ADMIN', role: 'ADMIN', is_author: false, is_guest: false, active: true, specialty: null },
    { username: 'docencia', email: 'docencia@hief.gob.ar', first_name: 'Valeria', last_name: 'Morales', dni: 'SEED-DDI', role: 'DDI', is_author: false, is_guest: false, active: true, specialty: 'Clínica Médica' },
    { username: 'comite', email: 'comite@hief.gob.ar', first_name: 'Javier', last_name: 'Rodríguez', dni: 'SEED-COMITE', role: 'COMITE', is_author: false, is_guest: false, active: true, specialty: 'Cardiología' },
    { username: 'editor', email: 'editor@hief.gob.ar', first_name: 'Diego', last_name: 'Silva', dni: 'SEED-EDITOR', role: 'EDITOR', is_author: false, is_guest: false, active: true, specialty: null },
    { username: 'autor', email: 'autor@hief.gob.ar', first_name: 'Lucía', last_name: 'Martínez', dni: 'SEED-STAFF-AUTHOR', role: 'STAFF', is_author: true, is_guest: false, active: true, specialty: 'Pediatría' },
    { username: 'dr.benitez', email: 'dr.benitez@hief.gob.ar', first_name: 'Carlos', last_name: 'Benítez', dni: '31458290', role: 'STAFF', is_author: true, is_guest: false, active: true, specialty: 'Infectología' },
    { username: 'lic.gomez', email: 'lic.gomez@hief.gob.ar', first_name: 'Sofía', last_name: 'Gómez', dni: '35819402', role: 'STAFF', is_author: true, is_guest: false, active: true, specialty: 'Enfermería y Cuidados Críticos' },
    { username: 'dra.fernandez', email: 'dra.fernandez@hief.gob.ar', first_name: 'Mariana', last_name: 'Fernández', dni: '29841205', role: 'COMITE', is_author: false, is_guest: false, active: true, specialty: 'Terapia Intensiva' },
    { username: 'dr.acosta', email: 'dr.acosta@hief.gob.ar', first_name: 'Martín', last_name: 'Acosta', dni: '30912487', role: 'COMITE', is_author: false, is_guest: false, active: true, specialty: 'Infectología' },
    { username: 'dra.romero.pendiente', email: 'romero.solicitud@hief.gob.ar', first_name: 'Camila', last_name: 'Romero', dni: '37291044', role: 'STAFF', is_author: true, is_guest: true, active: false, specialty: 'Emergentología', comments: 'Médica residente de Emergentología — Solicitud de alta para envío de revisión bibliográfica.' },
  ];

  const userMap = new Map<string, Usuario>();
  for (const item of demoUsers) {
    const specId = item.specialty ? specialtyMap.get(item.specialty)?.id ?? null : null;
    const [row] = await Usuario.findOrCreate({
      where: { email: item.email },
      defaults: {
        username: item.username,
        email: item.email,
        password: passwordHash,
        first_name: item.first_name,
        last_name: item.last_name,
        dni: item.dni,
        roleId: getRoleId(item.role),
        specialtyId: specId,
        is_author: item.is_author,
        is_guest: item.is_guest,
        active: item.active,
        must_change_password: false,
        approvedAt: item.active ? daysAgo(90) : null,
        registration_comments: 'comments' in item ? (item.comments ?? null) : null,
      },
    });
    userMap.set(item.email, row);
  }

  const admin = userMap.get('admin@hief.gob.ar')!;
  const ddi = userMap.get('docencia@hief.gob.ar')!;
  const editor = userMap.get('editor@hief.gob.ar')!;
  const autor1 = userMap.get('autor@hief.gob.ar')!;
  const autor2 = userMap.get('dr.benitez@hief.gob.ar')!;
  const autor3 = userMap.get('lic.gomez@hief.gob.ar')!;
  const comite1 = userMap.get('comite@hief.gob.ar')!;
  const comite2 = userMap.get('dra.fernandez@hief.gob.ar')!;
  const comite3 = userMap.get('dr.acosta@hief.gob.ar')!;

  // 4. Convocatorias v2 (Abierta, Programada, Cerrada reciente)
  const [convAbierta] = await Convocatoria.findOrCreate({
    where: { title: 'Convocatoria Científica Anual HIEF — Edición 2026' },
    defaults: {
      title: 'Convocatoria Científica Anual HIEF — Edición 2026',
      fechaInicio: daysAgo(20),
      fechaFin: daysFromNow(45),
      estado: 'ABIERTA',
      visibleEnLanding: true,
    },
  });

  const [convProgramada] = await Convocatoria.findOrCreate({
    where: { title: 'Jornadas Interhospitalarias de Investigación Aplicada 2027' },
    defaults: {
      title: 'Jornadas Interhospitalarias de Investigación Aplicada 2027',
      fechaInicio: daysFromNow(28),
      fechaFin: daysFromNow(95),
      estado: 'PROGRAMADA',
      visibleEnLanding: true,
    },
  });

  const [convCerrada] = await Convocatoria.findOrCreate({
    where: { title: 'Convocatoria Especial de Revisiones y Protocolos Clínicos 2026' },
    defaults: {
      title: 'Convocatoria Especial de Revisiones y Protocolos Clínicos 2026',
      fechaInicio: daysAgo(110),
      fechaFin: daysAgo(12),
      estado: 'CERRADA',
      visibleEnLanding: true,
    },
  });

  // 5. Manuscritos en todos los estados con PDFs válidos
  const articlesDir = path.join(uploadsDirectory, 'articles');
  fs.mkdirSync(articlesDir, { recursive: true });

  const demoArticles = [
    {
      title: 'Revisión narrativa sobre protocolos de triage estructurado en servicios de emergencias hospitalarias',
      summary: 'Análisis comparativo de sistemas de clasificación de prioridad en guardias de alta complejidad, destacando indicadores de calidad organizativa y capacitación continua del equipo.',
      state: 'PUBLICADO' as const,
      author: autor1,
      coauthors: ['Dr. Carlos Benítez', 'Lic. Sofía Gómez'],
      specialty: 'Emergentología',
      convocatoria: convCerrada,
      keywords: ['Triage', 'Emergentología', 'Calidad asistencial', 'Protocolos'],
      editionNumber: 'Vol. 4 · N.º 2',
      doi: '10.5555/hief.2026.0402.01',
      createdAt: daysAgo(105),
      publishedAt: daysAgo(88),
      fileName: 'Protocolo_Triage_Emergencias_HIEF_2026.pdf',
      storedName: 'demo-triage-emergencias-2026.pdf',
      reviewers: [comite1, comite2, comite3],
      verdicts: ['APROBAR', 'APROBAR', 'APROBAR'] as const,
    },
    {
      title: 'Estrategias de prevención de infecciones asociadas al cuidado de la salud en unidades de cuidados intensivos',
      summary: 'Síntesis de recomendaciones basadas en evidencia sobre higiene de manos, paquetes de medidas preventivas y vigilancia epidemiológica académica en terapia intensiva.',
      state: 'PUBLICADO' as const,
      author: autor2,
      coauthors: ['Dra. Lucía Martínez'],
      specialty: 'Infectología',
      convocatoria: convCerrada,
      keywords: ['Infectología', 'Bioseguridad', 'Terapia Intensiva', 'Prevención'],
      editionNumber: 'Vol. 4 · N.º 2',
      doi: '10.5555/hief.2026.0402.02',
      createdAt: daysAgo(82),
      publishedAt: daysAgo(62),
      fileName: 'Prevencion_IACS_UCI_HIEF_2026.pdf',
      storedName: 'demo-prevencion-iacs-uci-2026.pdf',
      reviewers: [comite1, comite2, comite3],
      verdicts: ['APROBAR', 'APROBAR', 'APROBAR'] as const,
    },
    {
      title: 'Actualización bibliográfica sobre adherencia terapéutica en hipertensión arterial en atención hospitalaria',
      summary: 'Revisión de la literatura reciente sobre barreras educativas, seguimiento interdisciplinario y estrategias comunicacionales para fortalecer la adherencia a tratamientos crónicos.',
      state: 'PUBLICADO' as const,
      author: autor1,
      coauthors: ['Dr. Martín Acosta'],
      specialty: 'Cardiología',
      convocatoria: convCerrada,
      keywords: ['Cardiología', 'Hipertensión', 'Educación en salud', 'Revisión'],
      editionNumber: 'Vol. 4 · N.º 3',
      doi: '10.5555/hief.2026.0403.01',
      createdAt: daysAgo(58),
      publishedAt: daysAgo(35),
      fileName: 'Revision_Hipertension_Cardiologia_2026.pdf',
      storedName: 'demo-revision-hipertension-2026.pdf',
      reviewers: [comite1],
      verdicts: ['APROBAR'] as const,
    },
    {
      title: 'Rol de la simulación clínica interdisciplinaria en la formación continua de residentes y enfermería',
      summary: 'Estudio descriptivo sobre el impacto pedagógico de escenarios simulados en el fortalecimiento del trabajo en equipo, la comunicación cerrada y la seguridad institucional.',
      state: 'PUBLICADO' as const,
      author: autor3,
      coauthors: ['Dra. Valeria Morales'],
      specialty: 'Enfermería y Cuidados Críticos',
      convocatoria: convCerrada,
      keywords: ['Simulación clínica', 'Docencia', 'Enfermería', 'Residencias'],
      editionNumber: 'Vol. 4 · N.º 4',
      doi: '10.5555/hief.2026.0404.01',
      createdAt: daysAgo(36),
      publishedAt: daysAgo(14),
      fileName: 'Simulacion_Clinica_Formacion_HIEF.pdf',
      storedName: 'demo-simulacion-clinica-2026.pdf',
      reviewers: [comite2],
      verdicts: ['APROBAR'] as const,
    },
    {
      title: 'Estándares de seguridad del medicamento y doble chequeo en áreas críticas hospitalarias',
      summary: 'Propuesta de marco operativo y lista de verificación educativa orientada a reducir errores de medicación en áreas de alta demanda asistencial.',
      state: 'APROBADO' as const,
      author: autor3,
      coauthors: ['Dr. Carlos Benítez'],
      specialty: 'Terapia Intensiva',
      convocatoria: convAbierta,
      keywords: ['Seguridad', 'Farmacología', 'Cuidados Críticos'],
      createdAt: daysAgo(24),
      publishedAt: null,
      fileName: 'Seguridad_Medicamento_Areas_Criticas.pdf',
      storedName: 'demo-seguridad-medicamento-2026.pdf',
      reviewers: [comite1, comite2, comite3],
      verdicts: ['APROBAR', 'APROBAR', 'APROBAR'] as const,
    },
    {
      title: 'Análisis metodológico de guías de práctica clínica en neumonía adquirida en la comunidad',
      summary: 'Comparación de criterios de actualización bibliográfica y niveles de evidencia adoptados en guías nacionales e internacionales recientes.',
      state: 'REVISION_MENOR' as const,
      author: autor1,
      coauthors: [],
      specialty: 'Clínica Médica',
      convocatoria: convAbierta,
      keywords: ['Guías clínicas', 'Metodología', 'Clínica Médica'],
      createdAt: daysAgo(18),
      publishedAt: null,
      fileName: 'Guias_Practica_Clinica_NAC_v1.pdf',
      storedName: 'demo-guias-nac-v1.pdf',
      reviewers: [comite1, comite2, comite3],
      verdicts: ['APROBAR', 'APROBAR_CON_CORRECCIONES', 'APROBAR'] as const,
    },
    {
      title: 'Evaluación de herramientas digitales de apoyo a la comunicación interprofesional en pases de guardia',
      summary: 'Estudio sobre listas estructuradas tipo SBAR para mejorar la claridad y continuidad de la información académica y operativa entre equipos de guardia.',
      state: 'EN_REVISION' as const,
      author: autor2,
      coauthors: ['Lic. Sofía Gómez'],
      specialty: 'Clínica Médica',
      convocatoria: convAbierta,
      keywords: ['Comunicación', 'SBAR', 'Gestión hospitalaria'],
      createdAt: daysAgo(10),
      publishedAt: null,
      fileName: 'Comunicacion_Pases_Guardia_HIEF.pdf',
      storedName: 'demo-pases-guardia-2026.pdf',
      reviewers: [comite1, comite2, comite3],
      verdicts: ['APROBAR'] as const, // Solo 1 voto emitido; 2 pendientes
    },
    {
      title: 'Marco institucional para la elaboración de revisiones sistemáticas en residencias médicas de Formosa',
      summary: 'Guía práctica paso a paso para residentes y docentes sobre formulación de pregunta PICO, búsqueda bibliográfica y síntesis crítica de evidencia.',
      state: 'PENDIENTE' as const,
      author: autor1,
      coauthors: ['Dr. Carlos Benítez'],
      specialty: 'Pediatría',
      convocatoria: convAbierta,
      keywords: ['Revisiones sistemáticas', 'Docencia', 'Residencias'],
      createdAt: daysAgo(3),
      publishedAt: null,
      fileName: 'Marco_Revisiones_Sistematicas_DDI.pdf',
      storedName: 'demo-revisiones-sistematicas-2026.pdf',
      reviewers: [],
      verdicts: [] as const,
    },
    {
      title: 'Nota preliminar sobre organización logística de insumos generales',
      summary: 'Borrador breve sin sección de metodología ni referencias bibliográficas verificables.',
      state: 'RECHAZADO' as const,
      author: autor2,
      coauthors: [],
      specialty: 'Cirugía General',
      convocatoria: convCerrada,
      keywords: [],
      rejectionReason: 'El manuscrito no incluye metodología científica ni referencias bibliográficas conforme a las normas de la Revista HIEF.',
      createdAt: daysAgo(45),
      publishedAt: null,
      fileName: 'Nota_Logistica_Preliminar.pdf',
      storedName: 'demo-nota-rechazada-2026.pdf',
      reviewers: [],
      verdicts: [] as const,
    },
  ];

  const publishedArticleRows: Articulo[] = [];

  for (const spec of demoArticles) {
    const existing = await Articulo.findOne({ where: { title: spec.title } });
    if (existing) {
      if (existing.state === 'PUBLICADO') publishedArticleRows.push(existing);
      continue;
    }

    const pdfFullPath = path.join(articlesDir, spec.storedName);
    createValidPdfFile(
      pdfFullPath,
      spec.title,
      `Autor: ${spec.author.first_name} ${spec.author.last_name} | Especialidad: ${spec.specialty}`,
      [
        spec.summary,
        'Introduccion: El presente documento academico forma parte de la produccion cientifica y formativa del Hospital Interdistrital Evita (HIEF) en articulacion con el Instituto Politecnico Formosa.',
        'Metodologia: Revision bibliografica estructurada y analisis de guias institucionales vigentes, aplicando estandares editoriales de revision por pares.',
        'Conclusiones: La sistematizacion del conocimiento cientifico hospitalario promueve la mejora continua de las practicas profesionales y la formacion de residentes.',
      ],
    );

    const specialtyRow = specialtyMap.get(spec.specialty)!;
    const article = await Articulo.create({
      title: spec.title,
      summary: spec.summary,
      keywords: spec.keywords.length > 0 ? spec.keywords : null,
      coauthors: spec.coauthors.length > 0 ? spec.coauthors : null,
      rejection_reason: 'rejectionReason' in spec ? (spec.rejectionReason ?? null) : null,
      state: spec.state,
      responsibleId: spec.author.id,
      specialtyId: specialtyRow.id,
      convocationId: spec.convocatoria.id,
      convocatoriaId: spec.convocatoria.id,
      publishedAt: spec.publishedAt,
      editionNumber: 'editionNumber' in spec ? (spec.editionNumber ?? null) : null,
      doi: 'doi' in spec ? (spec.doi ?? null) : null,
      createdAt: spec.createdAt,
    });

    const version = await ArticuloVersion.create({
      articleId: article.id,
      version_number: 1,
      body_text: spec.summary,
      pdf_path: path.join('uploads', 'articles', spec.storedName),
      original_filename: spec.fileName,
      ai_report: null,
      createdAt: spec.createdAt,
    });

    for (let i = 0; i < spec.reviewers.length; i += 1) {
      const reviewer = spec.reviewers[i];
      const verdict = spec.verdicts[i];
      const assignment = await AsignacionComite.create({
        articleId: article.id,
        reviewerId: reviewer.id,
        read_status: Boolean(verdict),
      });

      if (verdict) {
        await Revision.create({
          assignmentId: assignment.id,
          versionId: version.id,
          verdict,
          comments:
            verdict === 'APROBAR_CON_CORRECCIONES'
              ? 'Trabajo pertinente y bien fundamentado. Se sugiere ampliar la tabla comparativa de guías y revisar el formato de las citas Vancouver.'
              : 'Manuscrito claro, metodológicamente consistente y de alto valor formativo para la comunidad hospitalaria.',
          observations:
            verdict === 'APROBAR_CON_CORRECCIONES'
              ? [
                  'Ajustar referencias bibliográficas al estilo Vancouver.',
                  'Incorporar un cuadro resumen de criterios comparados.',
                ]
              : ['Redacción clara y estructura acorde a las normas HIEF.'],
          createdAt: new Date(spec.createdAt.getTime() + 4 * 24 * 60 * 60 * 1000),
        });
      }
    }

    if (article.state === 'PUBLICADO') {
      publishedArticleRows.push(article);
    }
  }

  // 6. Documentos Institucionales de Biblioteca (4 PDFs reales)
  const libraryDir = path.join(uploadsDirectory, 'library');
  fs.mkdirSync(libraryDir, { recursive: true });

  const demoResources = [
    {
      title: 'Manual para Autores y Normas de Publicación — Revista HIEF',
      description: 'Estructura requerida para artículos originales, revisiones narrativas, casos educativos y límites de extensión.',
      category: 'MANUAL',
      specialty: 'Clínica Médica',
      fileName: 'Manual_Autores_Normas_Publicacion_HIEF.pdf',
      storedName: 'demo-manual-autores-hief.pdf',
    },
    {
      title: 'Protocolo de Evaluación por Pares del Comité Científico',
      description: 'Criterios de evaluación anónima, escala de dictámenes y plazos de devolución para revisores del HIEF.',
      category: 'PROTOCOLO',
      specialty: 'Terapia Intensiva',
      fileName: 'Protocolo_Evaluacion_Pares_Comite_Cientifico.pdf',
      storedName: 'demo-protocolo-pares-hief.pdf',
    },
    {
      title: 'Guía Rápida de Citación y Referencias Estilo Vancouver',
      description: 'Ejemplos prácticos para citar revistas científicas, libros, guías ministeriales y documentos electrónicos.',
      category: 'GUIA',
      specialty: 'Pediatría',
      fileName: 'Guia_Estilo_Vancouver_Referencias_HIEF.pdf',
      storedName: 'demo-guia-vancouver-hief.pdf',
    },
    {
      title: 'Normativa de Ética, Integridad Científica y Privacidad Bibliográfica',
      description: 'Lineamientos institucionales de buenas prácticas académicas y prohibición de datos personales de pacientes.',
      category: 'NORMATIVA',
      specialty: 'Infectología',
      fileName: 'Normativa_Etica_Integridad_Cientifica_HIEF.pdf',
      storedName: 'demo-normativa-etica-hief.pdf',
    },
  ];

  const resourceRows: RecursoBiblioteca[] = [];
  for (const res of demoResources) {
    const existing = await RecursoBiblioteca.findOne({ where: { title: res.title } });
    if (existing) {
      resourceRows.push(existing);
      continue;
    }

    const fullPath = path.join(libraryDir, res.storedName);
    const size = createValidPdfFile(
      fullPath,
      res.title,
      `Categoria: ${res.category} | Biblioteca Virtual HIEF`,
      [
        res.description,
        'Documento oficial de consulta abierta elaborado por el Departamento de Docencia e Investigacion del Hospital Interdistrital Evita.',
        'Este material sirve de referencia para autores, residentes, comite cientifico y personal de salud.',
      ],
    );

    const created = await RecursoBiblioteca.create({
      title: res.title,
      description: res.description,
      category: res.category,
      file_path: path.join('uploads', 'library', res.storedName),
      file_size: formatFileSize(size),
      fileUrl: `/uploads/library/${res.storedName}`,
      fileName: res.fileName,
      visibility: 'PUBLICO',
      uploadedBy: editor.id,
      specialtyId: specialtyMap.get(res.specialty)?.id ?? null,
    });
    resourceRows.push(created);
  }

  // 7. Revista Oficial HIEF (2 ediciones) + Novedades de Portada (3)
  const portalDir = path.join(uploadsDirectory, 'portal');
  fs.mkdirSync(portalDir, { recursive: true });

  const demoEditions = [
    {
      title: 'Revista Científica HIEF — Salud Pública, Docencia e Innovación',
      editionLabel: 'Edición N.º 4 · Nov 2026',
      summary: 'Número especial dedicado a protocolos de emergencias, prevención de infecciones asociadas al cuidado de la salud, actualización cardiovascular y formación por simulación clínica.',
      pdfFileName: 'Revista_Cientifica_HIEF_Edicion_4_2026.pdf',
      storedPdf: 'demo-revista-hief-ed4-2026.pdf',
      publishedDate: daysAgo(8),
      isFeatured: true,
    },
    {
      title: 'Revista Científica HIEF — Investigación Interdisciplinaria',
      editionLabel: 'Edición N.º 3 · Jul 2026',
      summary: 'Compilación semestral de revisiones bibliográficas, guías clínicas y experiencias formativas de las residencias médicas y de enfermería del hospital.',
      pdfFileName: 'Revista_Cientifica_HIEF_Edicion_3_2026.pdf',
      storedPdf: 'demo-revista-hief-ed3-2026.pdf',
      publishedDate: daysAgo(120),
      isFeatured: false,
    },
  ];

  for (const ed of demoEditions) {
    const exists = await RevistaEdicion.findOne({ where: { editionLabel: ed.editionLabel } });
    if (exists) continue;

    const fullPdf = path.join(portalDir, ed.storedPdf);
    createValidPdfFile(
      fullPdf,
      `${ed.title} (${ed.editionLabel})`,
      'Publicacion Institucional Oficial · Hospital Interdistrital Evita',
      [
        ed.summary,
        'Indice de contenidos: Editorial del Departamento de Docencia e Investigacion, Revisiones Narrativas, Protocolos Institucionales y Novedades Academicas.',
        'Acceso abierto y gratuito para profesionales de la salud, estudiantes y comunidad academica de la provincia de Formosa.',
      ],
    );

    await RevistaEdicion.create({
      title: ed.title,
      editionLabel: ed.editionLabel,
      summary: ed.summary,
      coverImageUrl: null,
      pdfUrl: `/uploads/portal/${ed.storedPdf}`,
      pdfFileName: ed.pdfFileName,
      publishedDate: ed.publishedDate,
      isFeatured: ed.isFeatured,
      isPublished: true,
      createdBy: editor.id,
    });
  }

  const demoNews = [
    {
      title: 'Apertura de recepción de manuscritos para la Edición Anual 2026',
      category: 'DESTACADO' as const,
      summary: 'El Comité Editorial del Hospital Interdistrital Evita invita a profesionales, residentes e investigadores a postular trabajos originales y revisiones bibliográficas hasta el cierre de convocatoria.',
      isPinned: true,
    },
    {
      title: 'Jornadas Científicas y de Residencias HIEF 2026',
      category: 'JORNADA' as const,
      summary: 'Encuentro anual de presentación de trabajos académicos, talleres de lectura crítica y actualización metodológica organizados por el Departamento de Docencia e Investigación.',
      isPinned: false,
    },
    {
      title: 'Articulación tecnológica HIEF e Instituto Politécnico Formosa',
      category: 'COMUNICADO' as const,
      summary: 'Se consolidó la nueva plataforma digital de acceso abierto con revisión por pares anónima, biblioteca unificada, auditoría y estadísticas de divulgación científica.',
      isPinned: false,
    },
  ];

  for (const item of demoNews) {
    const exists = await PortalNovedad.findOne({ where: { title: item.title } });
    if (exists) continue;
    await PortalNovedad.create({
      title: item.title,
      category: item.category,
      summary: item.summary,
      imageUrl: null,
      attachmentUrl: null,
      attachmentFileName: null,
      externalLink: null,
      isPublished: true,
      isPinned: item.isPinned,
      createdBy: editor.id,
    });
  }

  // 8. Métricas realistas para gráficos de /admin/metricas (solo si hay pocas)
  const existingMetricCount = await MetricEvent.count();
  if (existingMetricCount < 40) {
    const eventsToCreate: Array<{
      eventType: 'VISIT' | 'DOWNLOAD';
      entityType: 'PORTAL' | 'ARTICULO' | 'RECURSO_BIBLIOTECA';
      entityId: number | null;
      specialtyId: number | null;
      visitorHash: string;
      createdAt: Date;
    }> = [];

    // 70 visitas al portal en los últimos 28 días
    for (let i = 0; i < 70; i += 1) {
      eventsToCreate.push({
        eventType: 'VISIT',
        entityType: 'PORTAL',
        entityId: null,
        specialtyId: null,
        visitorHash: `demo-visitor-${(i % 42) + 1}`,
        createdAt: daysAgo(i % 28),
      });
    }

    // Vistas y descargas por artículo publicado (variadas por popularidad)
    const popularityWeights = [28, 22, 16, 12];
    publishedArticleRows.forEach((article, idx) => {
      const downloads = popularityWeights[idx % popularityWeights.length] ?? 10;
      const visits = Math.round(downloads * 1.6);
      for (let v = 0; v < visits; v += 1) {
        eventsToCreate.push({
          eventType: 'VISIT',
          entityType: 'ARTICULO',
          entityId: article.id,
          specialtyId: article.specialtyId,
          visitorHash: `demo-art-v-${article.id}-${v}`,
          createdAt: daysAgo((v * 3 + idx) % 29),
        });
      }
      for (let d = 0; d < downloads; d += 1) {
        eventsToCreate.push({
          eventType: 'DOWNLOAD',
          entityType: 'ARTICULO',
          entityId: article.id,
          specialtyId: article.specialtyId,
          visitorHash: `demo-art-d-${article.id}-${d}`,
          createdAt: daysAgo((d * 2 + idx) % 29),
        });
      }
    });

    // Vistas y descargas de manuales de biblioteca
    const resourceWeights = [19, 14, 11, 8];
    resourceRows.forEach((res, idx) => {
      const downloads = resourceWeights[idx % resourceWeights.length] ?? 8;
      for (let v = 0; v < downloads + 4; v += 1) {
        eventsToCreate.push({
          eventType: 'VISIT',
          entityType: 'RECURSO_BIBLIOTECA',
          entityId: res.id,
          specialtyId: res.specialtyId,
          visitorHash: `demo-res-v-${res.id}-${v}`,
          createdAt: daysAgo((v * 2 + idx) % 27),
        });
      }
      for (let d = 0; d < downloads; d += 1) {
        eventsToCreate.push({
          eventType: 'DOWNLOAD',
          entityType: 'RECURSO_BIBLIOTECA',
          entityId: res.id,
          specialtyId: res.specialtyId,
          visitorHash: `demo-res-d-${res.id}-${d}`,
          createdAt: daysAgo((d * 3 + idx) % 27),
        });
      }
    });

    await MetricEvent.bulkCreate(eventsToCreate);
  }

  // 9. Favoritos de ejemplo para Admin y Autor
  if (publishedArticleRows[0]) {
    await Favorito.findOrCreate({
      where: {
        userId: admin.id,
        targetType: 'ARTICULO',
        targetId: publishedArticleRows[0].id,
      },
      defaults: {
        userId: admin.id,
        targetType: 'ARTICULO',
        targetId: publishedArticleRows[0].id,
      },
    });
    await Favorito.findOrCreate({
      where: {
        userId: autor1.id,
        targetType: 'ARTICULO',
        targetId: publishedArticleRows[0].id,
      },
      defaults: {
        userId: autor1.id,
        targetType: 'ARTICULO',
        targetId: publishedArticleRows[0].id,
      },
    });
  }
  if (resourceRows[0]) {
    await Favorito.findOrCreate({
      where: {
        userId: admin.id,
        targetType: 'RECURSO',
        targetId: resourceRows[0].id,
      },
      defaults: {
        userId: admin.id,
        targetType: 'RECURSO',
        targetId: resourceRows[0].id,
      },
    });
  }

  // 10. Auditoría realista (solo si está vacía o tiene pocos registros)
  const existingAuditCount = await AuditLog.count();
  if (existingAuditCount < 5) {
    await AuditLog.bulkCreate([
      {
        userId: editor.id,
        actorName: `${editor.first_name} ${editor.last_name} (${editor.email})`,
        actorRole: 'EDITOR',
        action: 'CONVOCATORIA_CREADA',
        entityType: 'CONVOCATORIA',
        entityId: convAbierta.id,
        summary: `Creó la convocatoria "${convAbierta.title}" (ABIERTA).`,
        details: { estado: 'ABIERTA', visibleEnLanding: true },
        createdAt: daysAgo(20),
      },
      {
        userId: editor.id,
        actorName: `${editor.first_name} ${editor.last_name} (${editor.email})`,
        actorRole: 'EDITOR',
        action: 'REVISTA_CREADA',
        entityType: 'REVISTA',
        entityId: 1,
        summary: 'Publicó la edición "Revista Científica HIEF — Salud Pública, Docencia e Innovación" (Edición N.º 4 · Nov 2026).',
        details: { editionLabel: 'Edición N.º 4 · Nov 2026', isFeatured: true },
        createdAt: daysAgo(8),
      },
      {
        userId: ddi.id,
        actorName: `${ddi.first_name} ${ddi.last_name} (${ddi.email})`,
        actorRole: 'DDI',
        action: 'MANUSCRITO_ASIGNADO',
        entityType: 'ARTICULO',
        entityId: publishedArticleRows[0]?.id ?? null,
        summary: 'Asignó 3 revisores del Comité Científico para evaluación por pares.',
        details: { reviewerCount: 3 },
        createdAt: daysAgo(15),
      },
      {
        userId: comite1.id,
        actorName: `${comite1.first_name} ${comite1.last_name} (${comite1.email})`,
        actorRole: 'COMITE',
        action: 'MANUSCRITO_DICTAMEN',
        entityType: 'ARTICULO',
        entityId: publishedArticleRows[0]?.id ?? null,
        summary: 'Emitió dictamen APROBAR tras evaluación metodológica.',
        details: { verdict: 'APROBAR', resultingState: 'APROBADO' },
        createdAt: daysAgo(12),
      },
      {
        userId: editor.id,
        actorName: `${editor.first_name} ${editor.last_name} (${editor.email})`,
        actorRole: 'EDITOR',
        action: 'MANUSCRITO_PUBLICADO',
        entityType: 'ARTICULO',
        entityId: publishedArticleRows[0]?.id ?? null,
        summary: 'Publicó en el Portal Público el manuscrito aprobado con DOI asignado.',
        details: { editionNumber: 'Vol. 4 · N.º 4' },
        createdAt: daysAgo(10),
      },
      {
        userId: editor.id,
        actorName: `${editor.first_name} ${editor.last_name} (${editor.email})`,
        actorRole: 'EDITOR',
        action: 'RECURSO_BIBLIOTECA_CREADO',
        entityType: 'RECURSO_BIBLIOTECA',
        entityId: resourceRows[0]?.id ?? null,
        summary: 'Cargó el documento institucional "Manual para Autores y Normas de Publicación — Revista HIEF" (MANUAL).',
        details: { category: 'MANUAL' },
        createdAt: daysAgo(7),
      },
      {
        userId: admin.id,
        actorName: `${admin.first_name} ${admin.last_name} (${admin.email})`,
        actorRole: 'ADMIN',
        action: 'ESPECIALIDAD_CREADA',
        entityType: 'ESPECIALIDAD',
        entityId: specialtyMap.get('Cardiología')?.id ?? null,
        summary: 'Creó la especialidad médica "Cardiología".',
        details: { active: true },
        createdAt: daysAgo(6),
      },
      {
        userId: editor.id,
        actorName: `${editor.first_name} ${editor.last_name} (${editor.email})`,
        actorRole: 'EDITOR',
        action: 'NOVEDAD_PORTAL_CREADA',
        entityType: 'PORTAL_NOVEDAD',
        entityId: 1,
        summary: 'Creó la publicación de portada "Apertura de recepción de manuscritos para la Edición Anual 2026".',
        details: { category: 'DESTACADO', isPinned: true },
        createdAt: daysAgo(4),
      },
    ]);
  }

  // 11. Notificaciones de ejemplo para mostrar la campana activa
  const notifCount = await Notificacion.count({ where: { userId: admin.id } });
  if (notifCount === 0) {
    await Notificacion.bulkCreate([
      {
        userId: admin.id,
        title: 'Solicitud de registro pendiente',
        message: 'Camila Romero solicitó habilitar su cuenta como autora (Emergentología).',
        tipo: 'GENERAL',
        read: false,
      },
      {
        userId: ddi.id,
        title: 'Nuevo manuscrito recibido',
        message: 'Lucía Martínez envió "Marco institucional para la elaboración de revisiones sistemáticas" a Mesa de Entrada.',
        tipo: 'MANUSCRITO_RECIBIDO',
        read: false,
      },
      {
        userId: editor.id,
        title: 'Manuscrito aprobado listo para publicar',
        message: '"Estándares de seguridad del medicamento y doble chequeo en áreas críticas" está listo en Panel del Editor.',
        tipo: 'MANUSCRITO_APROBADO_PUBLICACION',
        read: false,
      },
      {
        userId: autor1.id,
        title: 'Manuscrito aprobado con correcciones',
        message: 'El Comité dejó observaciones en "Análisis metodológico de guías de práctica clínica en neumonía". Podés subir v2.',
        tipo: 'MANUSCRITO_RESUELTO',
        read: false,
      },
    ]);
  }

  console.info('Demo seed completado con éxito:');
  console.info(`- Especialidades: ${specialtyMap.size}`);
  console.info(`- Usuarios: ${userMap.size} (incluye 1 solicitud pendiente)`);
  console.info(`- Convocatorias: 3 (ABIERTA, PROGRAMADA, CERRADA)`);
  console.info(`- Artículos publicados activos: ${publishedArticleRows.length} (total demo: ${demoArticles.length} en todos los estados)`);
  console.info(`- Manuales Biblioteca: ${resourceRows.length}`);
  console.info(`- Revistas Oficiales: 2 | Novedades de portada: 3`);
};

try {
  await runDemoSeed();
} catch (error: unknown) {
  console.error('Error ejecutando seed-demo:', error);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
