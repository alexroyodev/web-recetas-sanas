/**
 * Pure validation, email normalization, and safe CSV formatting for newsletter
 * subscriptions (spec 012: RF-1, RF-2, RF-3, RNF-2).
 *
 * 100% pure: zero DOM, zero network, zero file/environment I/O.
 */
import { isValidEmail } from './legal';
import { normalizeText } from './text';

export type NewsletterField = 'email' | 'consent';

export type NewsletterError = {
  field: NewsletterField;
  message: string;
};

export type NewsletterSubscriberRecord = {
  id: string;
  email: string;
  consentedAt: string;
  createdAt: string;
};

export type ValidatedNewsletterInput = {
  email: string;
  emailNormalized: string;
  consent: true;
};

export type ValidateNewsletterResult =
  | { ok: true; value: ValidatedNewsletterInput }
  | { ok: false; errors: NewsletterError[] };

const CONSENT_ERROR_MESSAGE = 'Debes aceptar la política de privacidad para suscribirte.';
const FORMULA_INJECTION_START = /^[=+\-@\t\r]/;
const CSV_NEEDS_QUOTES = /[",\r\n]/;

/**
 * Normalizes a subscriber email for case-insensitive deduplication.
 */
export function normalizeSubscriberEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Validates raw newsletter subscription input in a single pass.
 * Returns all field errors together in Spanish without echoing private values.
 */
export function validateNewsletterInput(raw: unknown): ValidateNewsletterResult {
  const fields =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const errors: NewsletterError[] = [];

  const trimmedEmail = normalizeText(fields.email);
  if (trimmedEmail === undefined) {
    errors.push({ field: 'email', message: 'El correo electrónico es obligatorio.' });
  } else if (!isValidEmail(trimmedEmail)) {
    errors.push({ field: 'email', message: 'El correo electrónico no es válido.' });
  }

  if (fields.consent !== true) {
    errors.push({ field: 'consent', message: CONSENT_ERROR_MESSAGE });
  }

  if (errors.length > 0 || trimmedEmail === undefined) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      email: trimmedEmail,
      emailNormalized: normalizeSubscriberEmail(trimmedEmail),
      consent: true,
    },
  };
}

function escapeCsvCell(value: string): string {
  const safe = FORMULA_INJECTION_START.test(value) ? `'${value}` : value;
  if (CSV_NEEDS_QUOTES.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

/**
 * Formats subscriber records as RFC 4180 CSV with spreadsheet formula injection neutralization.
 */
export function formatSubscribersCsv(records: readonly NewsletterSubscriberRecord[]): string {
  const lines = ['email,consented_at,created_at'];
  for (const record of records) {
    lines.push(
      [
        escapeCsvCell(record.email),
        escapeCsvCell(record.consentedAt),
        escapeCsvCell(record.createdAt),
      ].join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}
