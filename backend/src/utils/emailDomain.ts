import { Resolver } from 'node:dns/promises';

const DNS_TIMEOUT_MS = 2500;

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'hotmal.com': 'hotmail.com',
  'hotamil.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'icloud.con': 'icloud.com',
  'icoud.com': 'icloud.com',
};

const EXEMPT_DOMAINS = new Set([
  'hief.gob.ar',
  'chiefjournal.local',
  'localhost',
]);

export class EmailDomainValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailDomainValidationError';
  }
}

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error('DNS lookup timed out'), { code: 'ETIMEOUT' }));
    }, ms);
    timer.unref();

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

const getDnsErrorCode = (error: unknown): string | undefined =>
  error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined;

const hasAddressRecord = async (resolver: Resolver, domain: string): Promise<boolean> => {
  const [v4, v6] = await Promise.allSettled([
    withTimeout(resolver.resolve4(domain), DNS_TIMEOUT_MS),
    withTimeout(resolver.resolve6(domain), DNS_TIMEOUT_MS),
  ]);
  const hasV4 = v4.status === 'fulfilled' && v4.value.length > 0;
  const hasV6 = v6.status === 'fulfilled' && v6.value.length > 0;
  return hasV4 || hasV6;
};

/**
 * Verifies that an email domain is plausibly able to receive mail using typo
 * checks and DNS MX lookup, while failing open on transient DNS outages.
 */
export const assertEmailDomainCanReceiveMail = async (
  email: string,
): Promise<void> => {
  const atIndex = email.lastIndexOf('@');
  const domain = atIndex >= 0 ? email.slice(atIndex + 1).trim().toLowerCase() : '';
  if (!domain || !domain.includes('.')) {
    if (!EXEMPT_DOMAINS.has(domain)) {
      throw new EmailDomainValidationError(
        'El dominio del correo electrónico no es válido.',
      );
    }
    return;
  }

  const typoSuggestion = COMMON_DOMAIN_TYPOS[domain];
  if (typoSuggestion) {
    throw new EmailDomainValidationError(
      `El dominio "@${domain}" parece tener un error de escritura. ¿Quisiste decir "@${typoSuggestion}"?`,
    );
  }

  if (EXEMPT_DOMAINS.has(domain) || domain.endsWith('.local')) {
    return;
  }

  const resolver = new Resolver();
  try {
    const mxRecords = await withTimeout(resolver.resolveMx(domain), DNS_TIMEOUT_MS);
    const hasAcceptingMx = mxRecords.some(
      (record) => Boolean(record.exchange && record.exchange.trim() !== '.'),
    );
    if (!hasAcceptingMx) {
      throw new EmailDomainValidationError(
        `El dominio "@${domain}" no acepta correos electrónicos.`,
      );
    }
  } catch (error: unknown) {
    if (error instanceof EmailDomainValidationError) {
      throw error;
    }

    const code = getDnsErrorCode(error);
    if (code === 'ENOTFOUND') {
      throw new EmailDomainValidationError(
        `El dominio de correo "@${domain}" no existe. Verifica que esté bien escrito.`,
      );
    }
    if (code === 'ENODATA') {
      const hasFallbackAddress = await hasAddressRecord(resolver, domain);
      if (!hasFallbackAddress) {
        throw new EmailDomainValidationError(
          `El dominio "@${domain}" no está configurado para recibir correos electrónicos.`,
        );
      }
      return;
    }

    console.warn(
      `No se pudo verificar MX para "${domain}" (${code ?? 'desconocido'}); se permite continuar:`,
      error instanceof Error ? error.message : String(error),
    );
  }
};
