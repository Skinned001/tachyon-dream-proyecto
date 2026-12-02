import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  getNotificaciones,
  markAllAsRead,
  markAsRead,
  type Notificacion,
} from '../api/notificaciones.api';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { resolveNotificationTarget } from '../features/notificaciones/notificationNavigation';
import { formatDateTime } from '../utils/formatDate';

type FilterMode = 'ALL' | 'UNREAD';

export const Notificaciones = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState<Notificacion[]>([]);
  const [noLeidasCount, setNoLeidasCount] = useState(0);
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState('');

  const fetchNotifs = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const result = await getNotificaciones();
      setNotifs(result.notificaciones);
      setNoLeidasCount(result.noLeidasCount);
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Error al cargar las notificaciones.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifs();
  }, [fetchNotifs]);

  const filteredNotifs = useMemo(
    () => (filter === 'UNREAD' ? notifs.filter((item) => !item.read) : notifs),
    [filter, notifs],
  );

  const handleReadAndRedirect = async (notification: Notificacion) => {
    try {
      if (!notification.read) {
        await markAsRead(notification.id);
        setNotifs((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, read: true } : item,
          ),
        );
        setNoLeidasCount((current) => Math.max(0, current - 1));
        window.dispatchEvent(new Event('notifications-updated'));
      }

      const target = resolveNotificationTarget(notification, user);
      if (target) {
        navigate(target.path);
      }
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Error al marcar la notificación como leída.',
      );
    }
  };

  const handleMarkAll = async () => {
    setError('');
    setIsMarkingAll(true);
    try {
      await markAllAsRead();
      setNotifs((current) => current.map((item) => ({ ...item, read: true })));
      setNoLeidasCount(0);
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Error al marcar todas las notificaciones como leídas.',
      );
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#52766d]">
            Centro de avisos
          </p>
          <h2 className="font-editorial mt-1.5 text-[30px] leading-tight tracking-[-.03em] text-[#173d3b] sm:text-[34px]">
            Notificaciones
          </h2>
          <p className="mt-1 text-sm text-[#526e68]">
            Novedades editoriales, dictámenes, convocatorias y avisos de tu cuenta.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={() => void handleMarkAll()}
          disabled={noLeidasCount === 0 || isMarkingAll}
          isLoading={isMarkingAll}
          className={`w-full gap-2 text-sm sm:w-auto ${
            noLeidasCount === 0 ? 'cursor-not-allowed opacity-50' : ''
          }`}
        >
          <CheckCheck className="h-4 w-4" />
          Marcar todas como leídas
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            filter === 'ALL'
              ? 'border-[#087d70] bg-[#087d70] text-white'
              : 'border-[#cfe4dc] bg-[#fcfefd] text-[#385f56] hover:bg-[#e7f4ee]'
          }`}
        >
          Todas
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              filter === 'ALL'
                ? 'bg-white/20 text-white'
                : 'bg-[#e7f4ee] text-[#07584f]'
            }`}
          >
            {notifs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('UNREAD')}
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            filter === 'UNREAD'
              ? 'border-[#087d70] bg-[#087d70] text-white'
              : 'border-[#cfe4dc] bg-[#fcfefd] text-[#385f56] hover:bg-[#e7f4ee]'
          }`}
        >
          Sin leer
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              filter === 'UNREAD'
                ? 'bg-white/20 text-white'
                : 'bg-[#e7f4ee] text-[#07584f]'
            }`}
          >
            {noLeidasCount}
          </span>
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_8px_30px_rgba(23,61,59,.06)]">
        {isLoading ? (
          <div
            className="flex justify-center p-12"
            role="status"
            aria-label="Cargando notificaciones"
          >
            <Loader2 className="h-8 w-8 animate-spin text-[#087d70]" />
          </div>
        ) : error && notifs.length === 0 ? (
          <div
            className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        ) : filteredNotifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center text-[#526e68]">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf8f3] text-[#087d70]">
              <Bell className="h-6 w-6" />
            </span>
            <p className="text-sm font-semibold text-[#173d3b]">
              {filter === 'UNREAD'
                ? 'No tenés notificaciones sin leer.'
                : 'No tenés notificaciones por el momento.'}
            </p>
            <p className="mt-1 text-xs text-[#668079]">
              Cuando haya movimientos en tus manuscritos o convocatorias, aparecerán aquí.
            </p>
          </div>
        ) : (
          <>
            {error && (
              <p
                className="m-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </p>
            )}
            <div className="divide-y divide-[#e6f0ec]">
              {filteredNotifs.map((notification) => {
                const target = resolveNotificationTarget(notification, user);
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void handleReadAndRedirect(notification)}
                    aria-label={`${notification.read ? 'Abrir' : 'Marcar como leída y abrir'}: ${notification.title}`}
                    className={`group flex w-full cursor-pointer items-start gap-3.5 px-4 py-4 text-left transition-colors sm:gap-4 sm:px-6 ${
                      notification.read
                        ? 'bg-[#fcfefd] hover:bg-[#f4faf7]'
                        : 'bg-[#edf8f3]/80 hover:bg-[#e3f3ec]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        notification.read
                          ? 'bg-[#eef4f1] text-[#668079]'
                          : 'bg-[#d7efe5] text-[#087d70]'
                      }`}
                    >
                      {notification.read ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Bell className="h-4 w-4" />
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`break-words text-sm leading-snug ${
                            notification.read
                              ? 'font-semibold text-[#385f56]'
                              : 'font-bold text-[#173d3b]'
                          }`}
                        >
                          {notification.title}
                        </span>
                        {!notification.read && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#087d70] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            Nueva
                          </span>
                        )}
                      </span>

                      <span className="mt-1.5 block break-words text-sm leading-relaxed text-[#526e68]">
                        {notification.message}
                      </span>

                      <span className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[#78918a]">
                          {formatDateTime(notification.createdAt)}
                        </span>
                        {target && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#bfe2d5] bg-[#e7f4ee] px-2.5 py-0.5 text-xs font-semibold text-[#07584f] transition-colors group-hover:bg-[#087d70] group-hover:text-white">
                            {target.label}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
