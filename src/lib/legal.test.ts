import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatUpdatedDate,
  isValidEmail,
  isVerificationMode,
  legalBuildIssues,
  validateLegalTexts,
  validateOwner,
  type LegalIssue,
} from './legal';

describe('isValidEmail (definición de correo válido)', () => {
  it('accepts a local part and a domain with at least two labels', () => {
    expect(isValidEmail('ana@ejemplo.es')).toBe(true);
    expect(isValidEmail('ana.garcia+web@correo.ejemplo.es')).toBe(true);
  });

  it('ignores surrounding whitespace', () => {
    expect(isValidEmail('  ana@ejemplo.es \n')).toBe(true);
  });

  it.each([
    ['sin @', 'anagmail.com'],
    ['dominio con una sola etiqueta', 'ana@gmail'],
    ['con espacio', 'ana @gmail.com'],
    ['con tabulador', 'ana\t@gmail.com'],
    ['dos @', 'a@b@c.es'],
    ['etiqueta vacía al principio', 'ana@.es'],
    ['punto final', 'ana@ejemplo.'],
    ['dos puntos seguidos', 'ana@ejemplo..es'],
    ['punto inicial', 'ana@.ejemplo.es'],
    ['parte local vacía', '@ejemplo.es'],
    ['dominio vacío', 'ana@'],
    ['con ?', 'ana?x@ejemplo.es'],
    ['con &', 'ana&x@ejemplo.es'],
    ['con comillas dobles', '"ana"@ejemplo.es'],
    ['con comilla simple', "an'a@ejemplo.es"],
    ['con < y >', 'ana<x>@ejemplo.es'],
    ['con coma', 'ana,x@ejemplo.es'],
    ['vacío', ''],
    ['solo espacios', '   '],
  ])('rejects %s: %j', (_label, text) => {
    expect(isValidEmail(text)).toBe(false);
  });
});

describe('validateOwner (RF-11, RF-12)', () => {
  const NAME = 'Nombre De Prueba';
  const EMAIL = 'prueba@ejemplo.es';

  it('passes valid data through, trimmed, with no issues', () => {
    const result = validateOwner({ name: `  ${NAME} `, email: ` ${EMAIL} ` });
    expect(result.owner).toEqual({ name: NAME, email: EMAIL });
    expect(result.issues).toEqual([]);
  });

  it.each([
    ['ausentes', {}],
    ['undefined', { name: undefined, email: undefined }],
    ['vacíos', { name: '', email: '' }],
    ['solo espacios', { name: '   ', email: ' \t ' }],
    ['no son texto', { name: 42, email: null }],
  ])('reports both fields as missing when they are %s', (_label, env) => {
    const result = validateOwner(env);
    expect(result.owner).toEqual({});
    expect(result.issues).toEqual([
      { scope: 'titular', label: 'Datos del titular', field: 'nombre', message: 'falta', blocking: 'publish' },
      { scope: 'titular', label: 'Datos del titular', field: 'correo', message: 'falta', blocking: 'publish' },
    ]);
  });

  it('reports an invalid email and keeps only the valid name', () => {
    const result = validateOwner({ name: NAME, email: 'anagmail.com' });
    expect(result.owner).toEqual({ name: NAME });
    expect(result.issues).toEqual([
      {
        scope: 'titular',
        label: 'Datos del titular',
        field: 'correo',
        message: 'no es un correo válido',
        blocking: 'publish',
      },
    ]);
  });

  it('keeps the valid email when only the name is missing', () => {
    const result = validateOwner({ email: EMAIL });
    expect(result.owner).toEqual({ email: EMAIL });
    expect(result.issues.map((issue) => [issue.field, issue.message])).toEqual([['nombre', 'falta']]);
  });

  it('never includes the owner name or email in the issues (RF-15)', () => {
    const secretName = 'Titular Secreto';
    const badEmail = 'secreto@ejemplo';
    const { issues } = validateOwner({ name: secretName, email: badEmail });
    const text = JSON.stringify(issues);
    expect(issues).toHaveLength(1);
    expect(text).not.toContain(secretName);
    expect(text).not.toContain('secreto');
  });
});

describe('isVerificationMode (RF-17)', () => {
  it('is active only with the exact value "1"', () => {
    expect(isVerificationMode('1')).toBe(true);
  });

  it.each([['true'], ['0'], [''], [' 1'], ['1 '], ['01'], ['yes'], [undefined], [null], [1], [true]])(
    'is inactive with %j',
    (value) => {
      expect(isVerificationMode(value)).toBe(false);
    },
  );
});

const PRIVACY = 'privacidad-y-cookies';
const NOTICE = 'aviso-legal';
const PRIVACY_LABEL = 'Texto legal "Privacidad y cookies"';
const NOTICE_LABEL = 'Texto legal "Aviso legal"';
const DATE_FORMAT_MESSAGE = 'debe ser una fecha real con el formato "AAAA-MM-DD", p. ej. "2026-11-27"';

function legalEntry(id: string, data: Record<string, unknown> = {}): { id: string; data: unknown } {
  return { id, data: { status: 'aprobado', updated: '2026-11-27', ...data } };
}

function bothTexts(privacy: Record<string, unknown> = {}, notice: Record<string, unknown> = {}) {
  return [legalEntry(PRIVACY, privacy), legalEntry(NOTICE, notice)];
}

/** "label | field | message | blocking", handy to compare issues. */
function issueKeys(issues: LegalIssue[]): string[] {
  return issues.map((issue) => `${issue.label} | ${issue.field} | ${issue.message} | ${issue.blocking}`);
}

describe('validateLegalTexts (RF-6, RF-13, RF-14; fecha de última actualización)', () => {
  it('accepts both texts approved with a real quoted date, with no issues', () => {
    const { texts, issues } = validateLegalTexts(bothTexts({}, { updated: '2028-02-29' }));
    expect(issues).toEqual([]);
    expect(texts.get(PRIVACY)).toEqual({ id: PRIVACY, status: 'aprobado', updated: new Date(Date.UTC(2026, 10, 27)) });
    expect(texts.get(NOTICE)).toEqual({ id: NOTICE, status: 'aprobado', updated: new Date(Date.UTC(2028, 1, 29)) });
  });

  it('reports each expected text that is missing, as a content error (always)', () => {
    expect(issueKeys(validateLegalTexts([]).issues)).toEqual([
      `${PRIVACY_LABEL} |  | falta el archivo privacidad-y-cookies.md | always`,
      `${NOTICE_LABEL} |  | falta el archivo aviso-legal.md | always`,
    ]);
    expect(issueKeys(validateLegalTexts([legalEntry(NOTICE)]).issues)).toEqual([
      `${PRIVACY_LABEL} |  | falta el archivo privacidad-y-cookies.md | always`,
    ]);
  });

  it('reports a text that is not expected and leaves it out of the texts', () => {
    const { texts, issues } = validateLegalTexts([...bothTexts(), legalEntry('cookies')]);
    expect(issueKeys(issues)).toEqual([
      'Texto legal cookies.md |  | no es un texto legal previsto (solo privacidad-y-cookies.md y aviso-legal.md) | always',
    ]);
    expect([...texts.keys()]).toEqual([PRIVACY, NOTICE]);
  });

  it.each([
    ['vacío', undefined],
    ['un texto', 'borrador'],
    ['una lista', ['borrador']],
    ['null', null],
  ])('reports a frontmatter that is %s', (_label, data) => {
    const { texts, issues } = validateLegalTexts([{ id: PRIVACY, data }, legalEntry(NOTICE)]);
    expect(issueKeys(issues)).toEqual([`${PRIVACY_LABEL} |  | debe tener los campos status y updated | always`]);
    expect(texts.has(PRIVACY)).toBe(false);
  });

  it('reports every unknown key (always)', () => {
    const { issues } = validateLegalTexts(bothTexts({}, { autor: 'X', title: 'Aviso' }));
    expect(issueKeys(issues)).toEqual([
      `${NOTICE_LABEL} | autor | clave desconocida | always`,
      `${NOTICE_LABEL} | title | clave desconocida | always`,
    ]);
  });

  it('reports a missing status and leaves the text out', () => {
    const { texts, issues } = validateLegalTexts([{ id: PRIVACY, data: { updated: '2026-11-27' } }, legalEntry(NOTICE)]);
    expect(issueKeys(issues)).toEqual([`${PRIVACY_LABEL} | estado | falta; debe ser borrador o aprobado | always`]);
    expect(texts.has(PRIVACY)).toBe(false);
  });

  it.each([['Borrador'], ['aprobada'], ['publicado'], [''], [true], [1]])('reports the invalid status %j', (status) => {
    const { texts, issues } = validateLegalTexts(bothTexts({ status }));
    expect(issueKeys(issues)).toEqual([`${PRIVACY_LABEL} | estado | debe ser borrador o aprobado | always`]);
    expect(texts.has(PRIVACY)).toBe(false);
  });

  it('reports a draft as a publish issue (RF-14) and keeps the text with its status (RF-13)', () => {
    const { texts, issues } = validateLegalTexts(bothTexts({ status: 'borrador' }, { status: 'borrador' }));
    expect(issueKeys(issues)).toEqual([
      `${PRIVACY_LABEL} | estado | está en borrador | publish`,
      `${NOTICE_LABEL} | estado | está en borrador | publish`,
    ]);
    expect(texts.get(PRIVACY)?.status).toBe('borrador');
    expect(texts.get(NOTICE)?.status).toBe('borrador');
  });

  it('reports a missing date (always) and keeps the text without it', () => {
    const { texts, issues } = validateLegalTexts([{ id: PRIVACY, data: { status: 'aprobado' } }, legalEntry(NOTICE)]);
    expect(issueKeys(issues)).toEqual([
      `${PRIVACY_LABEL} | fecha de actualización | falta; escríbela entre comillas, p. ej. "2026-11-27" | always`,
    ]);
    expect(texts.get(PRIVACY)).toEqual({ id: PRIVACY, status: 'aprobado' });
  });

  it('rejects a date written without quotes (it arrives as a Date)', () => {
    const { texts, issues } = validateLegalTexts(bothTexts({ updated: new Date(Date.UTC(2026, 10, 27)) }));
    expect(issueKeys(issues)).toEqual([
      `${PRIVACY_LABEL} | fecha de actualización | escribe la fecha entre comillas, p. ej. "2026-11-27" | always`,
    ]);
    expect(texts.get(PRIVACY)?.updated).toBeUndefined();
  });

  it.each([
    ['2026-02-30'],
    ['2026-13-01'],
    ['2026-00-10'],
    ['2026-04-31'],
    ['2027-02-29'],
    ['27/11/2026'],
    ['2026-11-27 '],
    ['2026-1-27'],
    ['0000-01-01'],
    [''],
    [20261127],
    [null],
  ])('rejects the date %j', (updated) => {
    const { issues } = validateLegalTexts(bothTexts({ updated }));
    expect(issueKeys(issues)).toEqual([`${PRIVACY_LABEL} | fecha de actualización | ${DATE_FORMAT_MESSAGE} | always`]);
  });

  it('reports every problem of a text at once', () => {
    const { issues } = validateLegalTexts([{ id: PRIVACY, data: { status: 'borrador', otra: 1 } }, legalEntry(NOTICE)]);
    expect(issueKeys(issues)).toEqual([
      `${PRIVACY_LABEL} | otra | clave desconocida | always`,
      `${PRIVACY_LABEL} | fecha de actualización | falta; escríbela entre comillas, p. ej. "2026-11-27" | always`,
      `${PRIVACY_LABEL} | estado | está en borrador | publish`,
    ]);
  });
});

describe('legalBuildIssues (RF-12, RF-14, RF-16–RF-18)', () => {
  const drafts = validateLegalTexts(bothTexts({ status: 'borrador' }, { status: 'borrador' }));
  const approved = validateLegalTexts(bothTexts());
  const noOwner = validateOwner({});
  const owner = validateOwner({ name: 'Nombre De Prueba', email: 'prueba@ejemplo.es' });
  const publishIssues = [...drafts.issues, ...noOwner.issues];
  const contentError = validateLegalTexts([legalEntry(PRIVACY, { status: 'publicado' }), legalEntry(NOTICE)]);
  const MODE_ERROR =
    'Modo de verificación local | ALLOW_DRAFT_LEGAL | no puede usarse en Vercel; quítalo de las variables de entorno del proyecto en Vercel | always';

  const base = { texts: drafts.texts, onVercel: false };

  it('does not block the local development view for drafts or missing owner data', () => {
    expect(legalBuildIssues({ ...base, issues: publishIssues, isDev: true, verificationMode: false })).toEqual([]);
  });

  it('blocks the published build without the verification mode (RF-12, RF-14)', () => {
    expect(publishIssues).toHaveLength(4);
    expect(legalBuildIssues({ ...base, issues: publishIssues, isDev: false, verificationMode: false })).toEqual(
      publishIssues,
    );
  });

  it('does not block the published build with the verification mode (RF-16)', () => {
    expect(legalBuildIssues({ ...base, issues: publishIssues, isDev: false, verificationMode: true })).toEqual([]);
  });

  it('fails on Vercel with the verification mode, also with approved texts and owner data (RF-18)', () => {
    expect([...approved.issues, ...owner.issues]).toEqual([]);
    for (const isDev of [false, true]) {
      const out = legalBuildIssues({ issues: [], texts: approved.texts, isDev, verificationMode: true, onVercel: true });
      expect(issueKeys(out)).toEqual([MODE_ERROR]);
      expect(out[0]?.scope).toBe('modo');
    }
  });

  it('on Vercel without the mode applies the normal blocks and no mode error', () => {
    expect(
      legalBuildIssues({ ...base, issues: publishIssues, isDev: false, verificationMode: false, onVercel: true }),
    ).toEqual(publishIssues);
  });

  it('always reports content errors: dev and build, with and without the mode', () => {
    const issues = [...contentError.issues, ...noOwner.issues];
    for (const isDev of [true, false]) {
      for (const verificationMode of [true, false]) {
        const out = legalBuildIssues({ issues, texts: contentError.texts, isDev, verificationMode, onVercel: false });
        const expected = !isDev && !verificationMode ? issues : contentError.issues;
        expect(out).toEqual(expected);
      }
    }
  });

  it('puts the content errors first, then the mode error, then the publish blocks', () => {
    const issues = [...noOwner.issues, ...contentError.issues];
    const withMode = legalBuildIssues({
      issues,
      texts: contentError.texts,
      isDev: false,
      verificationMode: true,
      onVercel: true,
    });
    expect(issueKeys(withMode)).toEqual([...issueKeys(contentError.issues), MODE_ERROR]);
    const withoutMode = legalBuildIssues({
      issues,
      texts: contentError.texts,
      isDev: false,
      verificationMode: false,
      onVercel: false,
    });
    expect(withoutMode).toEqual([...contentError.issues, ...noOwner.issues]);
  });
});

describe('formatUpdatedDate (RF-8, RF-9)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('formats the date in Spanish', () => {
    expect(formatUpdatedDate(new Date(Date.UTC(2026, 10, 27)))).toBe('27 de noviembre de 2026');
    expect(formatUpdatedDate(new Date(Date.UTC(2028, 1, 29)))).toBe('29 de febrero de 2028');
  });

  it('keeps the day of a validated date in a negative time zone', () => {
    // stubEnv writes process.env.TZ, which Node applies at once (no @types/node needed).
    vi.stubEnv('TZ', 'America/New_York');
    const updated = validateLegalTexts(bothTexts()).texts.get(PRIVACY)?.updated;
    expect(updated).toBeInstanceOf(Date);
    // In New York the local day is the 26th: the test only means something if the zone took effect.
    expect(updated!.getDate()).toBe(26);
    expect(formatUpdatedDate(updated!)).toBe('27 de noviembre de 2026');
  });
});
