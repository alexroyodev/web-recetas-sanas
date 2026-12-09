import { describe, expect, it } from 'vitest';
import {
  formatSubscribersCsv,
  normalizeSubscriberEmail,
  validateNewsletterInput,
  type NewsletterSubscriberRecord,
} from './newsletter';

describe('normalizeSubscriberEmail', () => {
  it('trims surrounding whitespace and lowercases the email', () => {
    expect(normalizeSubscriberEmail('  Ana.Lopez@Ejemplo.COM \n')).toBe('ana.lopez@ejemplo.com');
  });

  it('handles already normalized emails', () => {
    expect(normalizeSubscriberEmail('hola@pecasano.es')).toBe('hola@pecasano.es');
  });
});

describe('validateNewsletterInput', () => {
  it('accepts a valid email and explicit boolean consent', () => {
    const result = validateNewsletterInput({
      email: '  Ana@Ejemplo.COM  ',
      consent: true,
    });

    expect(result).toEqual({
      ok: true,
      value: {
        email: 'Ana@Ejemplo.COM',
        emailNormalized: 'ana@ejemplo.com',
        consent: true,
      },
    });
  });

  it('rejects missing or blank email', () => {
    for (const email of [undefined, null, '', '   ', 123]) {
      const result = validateNewsletterInput({ email, consent: true });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toEqual([
          { field: 'email', message: 'El correo electrónico es obligatorio.' },
        ]);
      }
    }
  });

  it('rejects invalid email formats without echoing the email', () => {
    for (const email of ['no-es-correo', 'usuario@localhost', 'a b@ejemplo.com', 'a@b@c.com']) {
      const result = validateNewsletterInput({ email, consent: true });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0]?.field).toBe('email');
        expect(result.errors[0]?.message).not.toContain(email);
      }
    }
  });

  it('requires explicit consent === true with the exact Spanish error message', () => {
    for (const consent of [false, undefined, null, 'true', 'on', 1]) {
      const result = validateNewsletterInput({ email: 'ana@ejemplo.com', consent });
      expect(result).toEqual({
        ok: false,
        errors: [
          {
            field: 'consent',
            message: 'Debes aceptar la política de privacidad para suscribirte.',
          },
        ],
      });
    }
  });

  it('returns both errors together when both email and consent fail', () => {
    const result = validateNewsletterInput({ email: 'invalido', consent: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.field)).toEqual(['email', 'consent']);
      expect(result.errors[1]?.message).toBe(
        'Debes aceptar la política de privacidad para suscribirte.',
      );
    }
  });

  it('handles non-object payloads without throwing', () => {
    for (const raw of [null, undefined, 'texto', 42, []]) {
      const result = validateNewsletterInput(raw);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.map((e) => e.field)).toEqual(['email', 'consent']);
      }
    }
  });
});

describe('formatSubscribersCsv', () => {
  it('outputs only the header line when there are no subscribers', () => {
    expect(formatSubscribersCsv([])).toBe('email,consented_at,created_at\n');
  });

  it('formats standard subscriber rows under the expected header', () => {
    const records: NewsletterSubscriberRecord[] = [
      {
        id: '1',
        email: 'ana@ejemplo.com',
        consentedAt: '2026-12-09T09:00:00.000Z',
        createdAt: '2026-12-09T09:00:00.000Z',
      },
      {
        id: '2',
        email: 'luis@ejemplo.es',
        consentedAt: '2026-12-08T18:30:00.000Z',
        createdAt: '2026-12-08T18:30:00.000Z',
      },
    ];

    expect(formatSubscribersCsv(records)).toBe(
      [
        'email,consented_at,created_at',
        'ana@ejemplo.com,2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z',
        'luis@ejemplo.es,2026-12-08T18:30:00.000Z,2026-12-08T18:30:00.000Z',
      ].join('\n') + '\n',
    );
  });

  it('applies RFC 4180 quoting for commas, quotes, and newlines', () => {
    const records: NewsletterSubscriberRecord[] = [
      {
        id: '1',
        email: 'a,b"c@ejemplo.com',
        consentedAt: '2026-12-09\n09:00',
        createdAt: '2026-12-09T09:00:00.000Z',
      },
    ];

    expect(formatSubscribersCsv(records)).toBe(
      [
        'email,consented_at,created_at',
        '"a,b""c@ejemplo.com","2026-12-09\n09:00",2026-12-09T09:00:00.000Z',
      ].join('\n') + '\n',
    );
  });

  it('neutralizes spreadsheet formula injection triggers (=, +, -, @, \\t, \\r)', () => {
    const triggers = [
      '=cmd|calc',
      '+1+1@ejemplo.com',
      '-2+3@ejemplo.com',
      '@SUM(A1)',
      '\tmalicious@ejemplo.com',
      '\rmalicious@ejemplo.com',
    ];

    const records: NewsletterSubscriberRecord[] = triggers.map((email, idx) => ({
      id: String(idx),
      email,
      consentedAt: '2026-12-09T09:00:00.000Z',
      createdAt: '2026-12-09T09:00:00.000Z',
    }));

    const lines = formatSubscribersCsv(records).trimEnd().split('\n');
    expect(lines[1]).toBe("'=cmd|calc,2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z");
    expect(lines[2]).toBe("'+1+1@ejemplo.com,2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z");
    expect(lines[3]).toBe("'-2+3@ejemplo.com,2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z");
    expect(lines[4]).toBe("'@SUM(A1),2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z");
    expect(lines[5]).toBe("'\tmalicious@ejemplo.com,2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z");
    expect(lines[6]).toBe('"\'\rmalicious@ejemplo.com",2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z');
  });

  it('neutralizes formula injection and still quotes when commas or quotes are present', () => {
    const records: NewsletterSubscriberRecord[] = [
      {
        id: '1',
        email: '=HYPERLINK("https://evil.example","click")',
        consentedAt: '2026-12-09T09:00:00.000Z',
        createdAt: '2026-12-09T09:00:00.000Z',
      },
    ];

    expect(formatSubscribersCsv(records)).toBe(
      [
        'email,consented_at,created_at',
        '"\'=HYPERLINK(""https://evil.example"",""click"")",2026-12-09T09:00:00.000Z,2026-12-09T09:00:00.000Z',
      ].join('\n') + '\n',
    );
  });
});
