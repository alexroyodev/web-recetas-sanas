/**
 * Pure validations of the legal pages (004: RF-6, RF-11–RF-14, RF-16–RF-18).
 * No DOM, network, file or environment access: the environment values come in as arguments.
 * Issue messages never include the owner's name or email (RF-15).
 */
import { normalizeText } from './text';

/** Only the valid owner data (RF-11, RF-12). */
export type Owner = { name?: string; email?: string };

/** `publish` = blocks only the published build outside verification mode (RF-12, RF-14). */
export type LegalIssue = {
  scope: 'texto' | 'titular' | 'modo';
  label: string;
  field: string;
  message: string;
  blocking: 'always' | 'publish';
};

const OWNER_LABEL = 'Datos del titular';

/** Whitespace, `?`, `&`, `<`, `>`, `,` and quotes are not allowed in an email. */
const FORBIDDEN_EMAIL_CHARS = /[\s?&<>,"']/;

/**
 * Valid email (spec, "Correo válido"): `local@domain`, one `@`, non-empty local part,
 * domain of at least two non-empty dot-separated labels, no whitespace or forbidden characters.
 */
export function isValidEmail(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === '' || FORBIDDEN_EMAIL_CHARS.test(trimmed)) return false;
  const parts = trimmed.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts as [string, string];
  if (local === '') return false;
  const labels = domain.split('.');
  return labels.length >= 2 && labels.every((label) => label !== '');
}

function ownerIssue(field: 'nombre' | 'correo', message: string): LegalIssue {
  return { scope: 'titular', label: OWNER_LABEL, field, message, blocking: 'publish' };
}

/**
 * Owner data from the environment (RF-11, RF-12). Missing or empty / whitespace-only = 'falta';
 * an email that is not valid = 'no es un correo válido'. Only valid data reaches `owner`.
 */
export function validateOwner(env: { name?: unknown; email?: unknown }): {
  owner: Owner;
  issues: LegalIssue[];
} {
  const owner: Owner = {};
  const issues: LegalIssue[] = [];

  const name = normalizeText(env.name);
  if (name === undefined) issues.push(ownerIssue('nombre', 'falta'));
  else owner.name = name;

  const email = normalizeText(env.email);
  if (email === undefined) issues.push(ownerIssue('correo', 'falta'));
  else if (!isValidEmail(email)) issues.push(ownerIssue('correo', 'no es un correo válido'));
  else owner.email = email;

  return { owner, issues };
}

/** Local verification mode (RF-17): active only with the exact value `'1'`. */
export function isVerificationMode(value: unknown): boolean {
  return value === '1';
}

export type LegalId = 'privacidad-y-cookies' | 'aviso-legal';
export type LegalStatus = 'borrador' | 'aprobado';
/** A legal text with a valid status; `updated` (midnight UTC) only when its date is valid. */
export type LegalText = { id: LegalId; status: LegalStatus; updated?: Date };

/** Expected legal texts and their page titles (RF-6), in display order. */
export const LEGAL_TITLES: Readonly<Record<LegalId, string>> = {
  'privacidad-y-cookies': 'Privacidad y cookies',
  'aviso-legal': 'Aviso legal',
};

const LEGAL_IDS = Object.keys(LEGAL_TITLES) as LegalId[];
const LEGAL_KEYS = new Set(['status', 'updated']);
const STATUS_FIELD = 'estado';
const UPDATED_FIELD = 'fecha de actualización';
const DATE_EXAMPLE = 'p. ej. "2026-11-27"';
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isLegalId(id: string): id is LegalId {
  return (LEGAL_IDS as string[]).includes(id);
}

function textIssue(label: string, field: string, message: string, blocking: LegalIssue['blocking'] = 'always'): LegalIssue {
  return { scope: 'texto', label, field, message, blocking };
}

/**
 * A quoted `AAAA-MM-DD` text that is a real date (year ≥ 1, month 1–12, existing day), as a
 * Date at midnight UTC; `undefined` otherwise. Overflowing dates (2026-02-30) are rejected.
 */
function parseUpdatedDate(text: string): Date | undefined {
  const match = ISO_DATE.exec(text);
  if (match === null) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1) return undefined;
  const date = new Date(0);
  // setUTCFullYear avoids the 0–99 → 1900–1999 mapping of Date.UTC.
  date.setUTCFullYear(year, month - 1, day);
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? date : undefined;
}

/**
 * Legal texts of the content collection (RF-6, RF-13, RF-14). Content errors (missing or
 * unexpected text, frontmatter that is not a set of fields, unknown key, missing or invalid
 * status, missing or invalid `updated`) are `always`; a draft is `publish`. `updated` must be a
 * quoted text: a Date (date written without quotes) is rejected. Only texts with a valid
 * status reach `texts`. Never throws.
 */
export function validateLegalTexts(entries: readonly { id: string; data: unknown }[]): {
  texts: Map<LegalId, LegalText>;
  issues: LegalIssue[];
} {
  const texts = new Map<LegalId, LegalText>();
  const issues: LegalIssue[] = [];
  const present = new Set(entries.map((entry) => entry.id));

  for (const id of LEGAL_IDS) {
    if (!present.has(id)) issues.push(textIssue(`Texto legal "${LEGAL_TITLES[id]}"`, '', `falta el archivo ${id}.md`));
  }

  for (const { id, data } of entries) {
    if (!isLegalId(id)) {
      issues.push(
        textIssue(
          `Texto legal ${id}.md`,
          '',
          `no es un texto legal previsto (solo ${LEGAL_IDS.map((known) => `${known}.md`).join(' y ')})`,
        ),
      );
      continue;
    }
    const label = `Texto legal "${LEGAL_TITLES[id]}"`;
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      issues.push(textIssue(label, '', 'debe tener los campos status y updated'));
      continue;
    }
    const fields = data as Record<string, unknown>;

    for (const key of Object.keys(fields)) {
      if (!LEGAL_KEYS.has(key)) issues.push(textIssue(label, key, 'clave desconocida'));
    }

    const { status, updated } = fields;
    const validStatus = status === 'borrador' || status === 'aprobado';
    if (status === undefined) issues.push(textIssue(label, STATUS_FIELD, 'falta; debe ser borrador o aprobado'));
    else if (!validStatus) issues.push(textIssue(label, STATUS_FIELD, 'debe ser borrador o aprobado'));

    let updatedDate: Date | undefined;
    if (updated === undefined) {
      issues.push(textIssue(label, UPDATED_FIELD, `falta; escríbela entre comillas, ${DATE_EXAMPLE}`));
    } else if (updated instanceof Date) {
      issues.push(textIssue(label, UPDATED_FIELD, `escribe la fecha entre comillas, ${DATE_EXAMPLE}`));
    } else {
      updatedDate = typeof updated === 'string' ? parseUpdatedDate(updated) : undefined;
      if (updatedDate === undefined) {
        issues.push(textIssue(label, UPDATED_FIELD, `debe ser una fecha real con el formato "AAAA-MM-DD", ${DATE_EXAMPLE}`));
      }
    }

    if (status === 'borrador') issues.push(textIssue(label, STATUS_FIELD, 'está en borrador', 'publish'));
    if (validStatus) texts.set(id, { id, status, ...(updatedDate ? { updated: updatedDate } : {}) });
  }

  return { texts, issues };
}

/**
 * The legal issues that stop the site (RF-12, RF-14, RF-16–RF-18). Content errors (`always`)
 * stop it always, also in dev. Verification mode on Vercel is an error (RF-18). Drafts and
 * owner data (`publish`) stop only the published build outside verification mode. Order:
 * content errors, mode error, publish blocks. `texts` is part of the planned signature and
 * is not needed by the current rules (the draft issues already carry the status).
 */
export function legalBuildIssues(input: {
  issues: readonly LegalIssue[];
  texts: ReadonlyMap<LegalId, LegalText>;
  isDev: boolean;
  verificationMode: boolean;
  onVercel: boolean;
}): LegalIssue[] {
  const { issues, isDev, verificationMode, onVercel } = input;
  const out = issues.filter((issue) => issue.blocking === 'always');
  if (verificationMode && onVercel) {
    out.push({
      scope: 'modo',
      label: 'Modo de verificación local',
      field: 'ALLOW_DRAFT_LEGAL',
      message: 'no puede usarse en Vercel; quítalo de las variables de entorno del proyecto en Vercel',
      blocking: 'always',
    });
  }
  if (!isDev && !verificationMode) out.push(...issues.filter((issue) => issue.blocking === 'publish'));
  return out;
}

const updatedDateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' });

/** "27 de noviembre de 2026". In UTC, so the day never shifts in negative time zones. */
export function formatUpdatedDate(date: Date): string {
  return updatedDateFormat.format(date);
}
