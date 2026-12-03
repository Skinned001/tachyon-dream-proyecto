import type { Notificacion } from '../../api/notificaciones.api';
import type { User } from '../../types/user.types';

export interface NotificationTarget {
  path: string;
  label: string;
}

export function resolveNotificationTarget(
  notification: Notificacion,
  user: User | null,
): NotificationTarget | null {
  const role = user?.role;
  const isAuthor = Boolean(user?.is_author) || role === 'ADMIN';
  const isEditorialManager = role === 'ADMIN' || role === 'EDITOR';
  const articleQuery = notification.referenciaId
    ? `?articuloId=${notification.referenciaId}`
    : '';

  switch (notification.tipo) {
    case 'MANUSCRITO_RECIBIDO':
      if (role === 'DDI' || role === 'ADMIN') {
        return {
          path: `/mesa-entrada${articleQuery}`,
          label: 'Ir a Mesa de Entrada',
        };
      }
      return { path: '/dashboard', label: 'Ir al Panel Principal' };

    case 'MANUSCRITO_ASIGNADO':
      if (role === 'COMITE' || role === 'ADMIN') {
        return {
          path: `/revisiones${articleQuery}`,
          label: 'Ir a Revisiones',
        };
      }
      return { path: '/dashboard', label: 'Ir al Panel Principal' };

    case 'MANUSCRITO_CORREGIDO':
      if (role === 'EDITOR') {
        return {
          path: `/editor${articleQuery}`,
          label: 'Ir al Panel Editorial',
        };
      }
      if (role === 'COMITE' || role === 'ADMIN') {
        return {
          path: `/revisiones${articleQuery}`,
          label: 'Ir a Revisiones',
        };
      }
      return {
        path: `/mis-articulos${articleQuery}`,
        label: 'Ir a Mis Artículos',
      };

    case 'MANUSCRITO_APROBADO_PUBLICACION':
      if (isEditorialManager) {
        return {
          path: `/editor${articleQuery}`,
          label: 'Ir al Panel Editorial',
        };
      }
      return {
        path: `/mis-articulos${articleQuery}`,
        label: 'Ir a Mis Artículos',
      };

    case 'ANALISIS_IA_COMPLETADO':
    case 'ANALISIS_IA_FALLIDO':
      if (role === 'COMITE') {
        return {
          path: `/revisiones${articleQuery}`,
          label: 'Ver análisis IA en Revisiones',
        };
      }
      if (role === 'EDITOR') {
        return {
          path: `/editor${articleQuery}`,
          label: 'Ver análisis IA en Panel Editorial',
        };
      }
      if (role === 'DDI' || role === 'ADMIN') {
        return {
          path: `/mesa-entrada${articleQuery}`,
          label: 'Ver análisis IA en Mesa de Entrada',
        };
      }
      return { path: '/dashboard', label: 'Ir al Panel Principal' };

    case 'MANUSCRITO_EN_REVISION':
    case 'MANUSCRITO_RECHAZADO_DDI':
    case 'MANUSCRITO_RESUELTO':
    case 'MANUSCRITO_RETIRADO':
      if (isAuthor) {
        return {
          path: `/mis-articulos${articleQuery}`,
          label: 'Ir a Mis Artículos',
        };
      }
      return { path: '/dashboard', label: 'Ir al Panel Principal' };

    case 'MANUSCRITO_PUBLICADO':
      if (isAuthor) {
        return {
          path: `/mis-articulos${articleQuery}`,
          label: 'Ver en Mis Artículos',
        };
      }
      return { path: '/biblioteca', label: 'Ver en Biblioteca' };

    case 'CONVOCATORIA_ABIERTA':
    case 'RECORDATORIO_CIERRE':
      if (isEditorialManager) {
        return { path: '/convocatorias', label: 'Ir a Convocatorias' };
      }
      if (isAuthor) {
        return { path: '/mis-articulos', label: 'Enviar manuscrito' };
      }
      return { path: '/#convocatorias-abiertas', label: 'Ver convocatorias' };

    case 'CONVOCATORIA_CERRADA':
      if (isEditorialManager) {
        return { path: '/convocatorias', label: 'Ir a Convocatorias' };
      }
      return {
        path: notification.referenciaId
          ? `/biblioteca?convocatoriaId=${notification.referenciaId}`
          : '/biblioteca',
        label: 'Ver publicaciones en Biblioteca',
      };

    case 'SOLICITUD_RESET_PASSWORD':
      if (role === 'ADMIN') {
        return {
          path: '/admin/usuarios',
          label: 'Restablecer contraseña',
        };
      }
      return { path: '/perfil', label: 'Ir a Mi Perfil' };

    default:
      break;
  }

  const content =
    `${notification.title} ${notification.message}`.toLocaleLowerCase();

  if (
    (content.includes('solicitud') || content.includes('registro pendiente')) &&
    role === 'ADMIN'
  ) {
    return {
      path: '/admin/usuarios?tab=solicitudes',
      label: 'Revisar solicitudes',
    };
  }

  if (content.includes('convocatoria')) {
    if (isEditorialManager) {
      return { path: '/convocatorias', label: 'Ir a Convocatorias' };
    }
    if (isAuthor) {
      return { path: '/mis-articulos', label: 'Ir a Mis Artículos' };
    }
    return { path: '/biblioteca', label: 'Ir a Biblioteca' };
  }

  if (content.includes('mesa de entrada') && (role === 'DDI' || role === 'ADMIN')) {
    return {
      path: `/mesa-entrada${articleQuery}`,
      label: 'Ir a Mesa de Entrada',
    };
  }

  if (
    content.includes('dictamen') ||
    content.includes('revisión') ||
    content.includes('revision') ||
    content.includes('asignó el manuscrito')
  ) {
    if (role === 'COMITE' || role === 'ADMIN') {
      return {
        path: `/revisiones${articleQuery}`,
        label: 'Ir a Revisiones',
      };
    }
    if (isAuthor) {
      return {
        path: `/mis-articulos${articleQuery}`,
        label: 'Ir a Mis Artículos',
      };
    }
  }

  if (content.includes('artículo') || content.includes('manuscrito')) {
    if (isAuthor) {
      return {
        path: `/mis-articulos${articleQuery}`,
        label: 'Ir a Mis Artículos',
      };
    }
    if (role === 'DDI') {
      return {
        path: `/mesa-entrada${articleQuery}`,
        label: 'Ir a Mesa de Entrada',
      };
    }
    if (role === 'EDITOR') {
      return { path: '/editor', label: 'Ir al Panel Editorial' };
    }
  }

  if (
    content.includes('cuenta habilitada') ||
    content.includes('cuenta aprobada') ||
    content.includes('cuenta deshabilitada') ||
    content.includes('contraseña')
  ) {
    return { path: '/perfil', label: 'Ir a Mi Perfil' };
  }

  return null;
}
