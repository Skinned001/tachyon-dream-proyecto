import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  QrCode,
  X,
} from 'lucide-react';

type PublicTarget = 'PORTAL' | 'BIBLIOTECA';

export function PresentationQrWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [target, setTarget] = useState<PublicTarget>('PORTAL');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const targetUrl =
    target === 'BIBLIOTECA' ? `${origin}/biblioteca` : `${origin}/`;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'q') {
        event.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setIsExpanded(false);
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isOpen || !targetUrl) return;
    let cancelled = false;

    void QRCode.toDataURL(targetUrl, {
      width: 380,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0d2f2c',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, targetUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in non-secure contexts
    }
  };

  const closeAll = () => {
    setIsExpanded(false);
    setIsOpen(false);
  };

  return (
    <div className="hidden md:block">
      {isOpen && isExpanded && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#063b3a]/60 p-6 backdrop-blur-[2px]"
          onClick={() => setIsExpanded(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Código QR de acceso público ampliado"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#cfe4dc] bg-[#fcfefd] shadow-[0_28px_70px_rgba(6,59,58,.32)]"
          >
            <div className="flex items-center justify-between border-b border-[#e1eee8] bg-[#0d2f2c] px-6 py-4 text-white">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#9ce6cb]">
                  Acceso público en vivo
                </p>
                <h3 className="font-editorial mt-0.5 text-xl">
                  Escaneá para ingresar al Portal HIEF
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  aria-label="Reducir a la esquina"
                  title="Reducir a la esquina"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#c2eee0] transition hover:bg-white/10 hover:text-white"
                >
                  <Minimize2 size={16} />
                </button>
                <button
                  type="button"
                  onClick={closeAll}
                  aria-label="Cerrar código QR"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#c2eee0] transition hover:bg-white/10 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center p-6">
              <div className="mb-4 flex rounded-xl border border-[#cfe4dc] bg-[#f4faf7] p-1">
                <button
                  type="button"
                  onClick={() => setTarget('PORTAL')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    target === 'PORTAL'
                      ? 'bg-[#087d70] text-white shadow-sm'
                      : 'text-[#385f56] hover:text-[#07584f]'
                  }`}
                >
                  Portal público
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('BIBLIOTECA')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    target === 'BIBLIOTECA'
                      ? 'bg-[#087d70] text-white shadow-sm'
                      : 'text-[#385f56] hover:text-[#07584f]'
                  }`}
                >
                  Biblioteca directa
                </button>
              </div>

              <div className="rounded-2xl border-2 border-[#cfe4dc] bg-white p-3 shadow-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Código QR para ${targetUrl}`}
                    className="h-72 w-72 object-contain"
                  />
                ) : (
                  <div className="flex h-72 w-72 items-center justify-center text-sm text-[#526e68]">
                    Generando QR...
                  </div>
                )}
              </div>

              <p className="mt-4 max-w-full break-all text-center font-mono text-xs font-medium text-[#385f56]">
                {targetUrl}
              </p>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#cfe4dc] bg-[#f4faf7] px-3.5 py-2 text-xs font-semibold text-[#07584f] transition hover:bg-[#e7f4ee]"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        {isOpen && !isExpanded && (
          <section
            role="dialog"
            aria-label="Código QR de acceso público"
            className="w-[268px] overflow-hidden rounded-2xl border border-[#cfe4dc] bg-[#fcfefd]/95 shadow-[0_18px_45px_rgba(6,59,58,.22)] backdrop-blur-sm"
          >
            <header className="flex items-center justify-between gap-2 border-b border-[#e1eee8] bg-[#0d2f2c] px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-1.5">
                <QrCode size={15} className="text-[#9ce6cb]" />
                <span className="text-xs font-bold tracking-wide">
                  Acceso público QR
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsExpanded(true)}
                  aria-label="Ampliar QR en pantalla"
                  title="Ampliar para el auditorio"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c2eee0] transition hover:bg-white/10 hover:text-white"
                >
                  <Maximize2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={closeAll}
                  aria-label="Ocultar QR"
                  title="Ocultar (Esc)"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c2eee0] transition hover:bg-white/10 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>
            </header>

            <div className="flex flex-col items-center p-3.5">
              <div className="mb-2.5 grid w-full grid-cols-2 rounded-lg border border-[#cfe4dc] bg-[#f4faf7] p-0.5">
                <button
                  type="button"
                  onClick={() => setTarget('PORTAL')}
                  className={`rounded-md py-1 text-[11px] font-semibold transition ${
                    target === 'PORTAL'
                      ? 'bg-[#087d70] text-white'
                      : 'text-[#385f56] hover:text-[#07584f]'
                  }`}
                >
                  Portal
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('BIBLIOTECA')}
                  className={`rounded-md py-1 text-[11px] font-semibold transition ${
                    target === 'BIBLIOTECA'
                      ? 'bg-[#087d70] text-white'
                      : 'text-[#385f56] hover:text-[#07584f]'
                  }`}
                >
                  Biblioteca
                </button>
              </div>

              <div className="rounded-xl border border-[#dcebe4] bg-white p-2">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Código QR para ${targetUrl}`}
                    className="h-44 w-44 object-contain"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-[#526e68]">
                    Generando QR...
                  </div>
                )}
              </div>

              <p className="mt-2.5 max-w-full truncate font-mono text-[10px] text-[#526e68]" title={targetUrl}>
                {targetUrl}
              </p>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#cfe4dc] bg-[#f4faf7] px-3 py-1.5 text-[11px] font-semibold text-[#07584f] transition hover:bg-[#e7f4ee]"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
            </div>
          </section>
        )}

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Ocultar código QR de presentación' : 'Mostrar código QR de presentación'}
          title="QR de acceso público (Alt + Q)"
          className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-md backdrop-blur-sm transition ${
            isOpen
              ? 'border-[#087d70] bg-[#087d70] text-white'
              : 'border-[#cfe4dc] bg-white/85 text-[#173d3b] opacity-75 hover:border-[#087d70] hover:bg-white hover:text-[#07584f] hover:opacity-100'
          }`}
        >
          <QrCode size={16} />
          <span>{isOpen ? 'Ocultar QR' : 'QR'}</span>
        </button>
      </div>
    </div>
  );
}
