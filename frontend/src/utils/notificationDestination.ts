import type { Notificacion } from '../api/notificaciones.api';
import type { UserRole } from '../types/user.types';

interface NotificationUserContext {
  role?: UserRole;
  is_author?: boolean;
}

export const getNotificationDestination = (
  notification: Notificacion,
  user?: NotificationUserContext | null,
): string | null => {
  const articleQuery = notification.referenciaId
    ? `?articuloId=${notification.referenciaId}`
    : '';

  if (notification.tipo === 'MANUSCRITO_RECIBIDO') {
    return `/mesa-entrada${articleQuery}`;
  }
  if (
    notification.tipo === 'MANUSCRITO_ASIGNADO' ||
    notification.tipo === 'MANUSCRITO_CORREGIDO'
  ) {
    return `/revisiones${articleQuery}`;
  }
  if (
    notification.tipo === 'MANUSCRITO_EN_REVISION' ||
    notification.tipo === 'MANUSCRITO_RECHAZADO_DDI' ||
    notification.tipo === 'MANUSCRITO_RESUELTO' ||
    notification.tipo === 'MANUSCRITO_PUBLICADO' ||
    notification.tipo === 'MANUSCRITO_RETIRADO'
  ) {
    return `/mis-articulos${articleQuery}`;
  }
  if (
    notification.tipo === 'ANALISIS_IA_COMPLETADO' ||
    notification.tipo === 'ANALISIS_IA_FALLIDO'
  ) {
    if (user?.role === 'COMITE') return `/revisiones${articleQuery}`;
    if (user?.role === 'EDITOR') return `/editor${articleQuery}`;
    return `/mesa-entrada${articleQuery}`;
  }
  if (notification.tipo === 'MANUSCRITO_APROBADO_PUBLICACION') {
    return `/editor${articleQuery}`;
  }
  if (
    notification.tipo === 'CONVOCATORIA_ABIERTA' ||
    notification.tipo === 'RECORDATORIO_CIERRE'
  ) {
    if (user?.is_author) return '/articulos';
    if (user?.role === 'ADMIN' || user?.role === 'EDITOR') {
      return '/convocatorias';
    }
    return null;
  }

  const content =
    `${notification.title} ${notification.message}`.toLocaleLowerCase();

  if (content.includes('solicitud') || content.includes('registro pendiente')) {
    return '/admin/usuarios?tab=solicitudes';
  }
  if (content.includes('mesa de entrada')) {
    return `/mesa-entrada${articleQuery}`;
  }
  if (content.includes('dictamen') || content.includes('asignó el manuscrito')) {
    return `/revisiones${articleQuery}`;
  }
  if (content.includes('artículo') || content.includes('manuscrito')) {
    return '/mis-articulos';
  }
  if (
    content.includes('cuenta habilitada') ||
    content.includes('cuenta aprobada')
  ) {
    return '/perfil';
  }
  return null;
};
