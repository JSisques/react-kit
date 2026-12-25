import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { createInstance, type i18n, type InitOptions } from 'i18next';
import { describe, expect, it } from 'vitest';
import { en, es, translateError, translateIssues } from './index.js';

const resources = {
  en: {
    errors: { ...en, INVALID_EMAIL: 'Write your work email.', ORDER_SHIPPED: 'The order was already shipped.' },
    translation: { checkout: { title: 'Checkout' } },
  },
  es: { errors: { ...es, FORBIDDEN: 'Pide acceso a tu responsable.', TOO_LATE: 'El plazo ha terminado.' } },
  fr: { errors: { FORBIDDEN: 'Accès refusé.' } },
};

declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the name that i18next declares
  interface CustomTypeOptions {
    resources: (typeof resources)['en'];
  }
}

function start(lng: string, options?: InitOptions): i18n {
  const instance = createInstance();
  void instance.init({ lng, fallbackLng: 'en', resources, initAsync: false, ...options });
  return instance;
}

const problem = (code: string, issues: { detail: string; code?: string; pointer?: string }[] = []) =>
  new ProblemDetailsError({
    type: 'urn:test',
    title: 'Title',
    status: 400,
    detail: 'Text of the server',
    instance: '/orders/1',
    code,
    issues,
  });

describe('translateError', () => {
  it('gives the text of the code in the current language', async () => {
    const i18next = start('es');
    expect(translateError(i18next.t, problem('NETWORK_ERROR'))).toBe(es.NETWORK_ERROR);
    await i18next.changeLanguage('en');
    expect(translateError(i18next.t, problem('NETWORK_ERROR'))).toBe(en.NETWORK_ERROR);
  });

  it('looks in the application, then in the kit, and then in the fallback language', () => {
    const { t } = start('es');
    expect(translateError(t, problem('FORBIDDEN'))).toBe('Pide acceso a tu responsable.');
    // The application replaces this one only in the fallback language.
    expect(translateError(t, problem('INVALID_EMAIL'))).toBe(es.INVALID_EMAIL);
    expect(translateError(t, problem('ORDER_SHIPPED'))).toBe('The order was already shipped.');
  });

  it('gives the texts and languages that the application adds', () => {
    expect(translateError(start('es').t, problem('TOO_LATE'))).toBe('El plazo ha terminado.');
    expect(translateError(start('fr').t, problem('FORBIDDEN'))).toBe('Accès refusé.');
    expect(translateError(start('fr').t, problem('TIMEOUT'))).toBe(en.TIMEOUT);
  });

  it.each(['CART_LOCKED', 'orders.locked', 'orders:locked', 'toString', ''])('gives a generic text for the unknown code "%s"', (code) => {
    expect(translateError(start('es').t, problem(code))).toBe(es.UNKNOWN_ERROR);
  });

  it.each([new TypeError('Failed'), 'failed', undefined])('gives a generic text for %s', (error) => {
    expect(translateError(start('es').t, error)).toBe(es.UNKNOWN_ERROR);
  });

  it('works with a `t` of another namespace and with a prefix', () => {
    const i18next = start('es');
    expect(translateError(i18next.getFixedT(null, 'translation', 'checkout'), problem('TIMEOUT'))).toBe(es.TIMEOUT);
    expect(translateError(i18next.getFixedT(null, 'errors'), problem('TIMEOUT'))).toBe(es.TIMEOUT);
  });
});

it('gives an empty text before i18next starts, as `t` does', () => {
  expect(translateError(createInstance().t, problem('TIMEOUT'))).toBe('');
});

describe('translateIssues', () => {
  const translate = (...issues: { detail: string; code?: string; pointer?: string }[]) =>
    translateIssues(start('es').t, problem('INVALID_REQUEST', issues)) as ProblemDetailsError;

  it('translates each issue and keeps the rest of the error', () => {
    const error = translate({ code: 'INVALID_URL', detail: 'Invalid URL', pointer: '#/site' }, { code: 'TOO_LATE', detail: 'Too late' });
    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error.fieldErrors).toEqual({ site: [es.INVALID_URL] });
    expect(error.formErrors).toEqual(['El plazo ha terminado.']);
    expect(error).toMatchObject({
      type: 'urn:test',
      title: 'Title',
      status: 400,
      detail: 'Text of the server',
      instance: '/orders/1',
      code: 'INVALID_REQUEST',
    });
  });

  it('keeps the text of the server when the code has no text or is missing', () => {
    const detail = 'Must match {{pattern}} or $t(errors:FORBIDDEN)';
    expect(translate({ code: 'too_small', detail }, { detail }, { code: '', detail }).formErrors).toEqual([detail, detail, detail]);
  });

  it.each<InitOptions>([{ returnEmptyString: false }, { parseMissingKeyHandler: () => 'Missing' }, { returnDetails: true }])(
    'keeps the text of the server with the options %o of the application',
    (options) => {
      const issues = [{ code: 'too_small', detail: 'Too short' }, { code: 'INVALID_URL', detail: 'Invalid URL' }];
      const error = translateIssues(start('es', options).t, problem('INVALID_REQUEST', issues));
      expect(error).toMatchObject({ formErrors: ['Too short', es.INVALID_URL] });
    },
  );

  it('returns any other error as it is', () => {
    const error = new TypeError('Failed');
    expect(translateIssues(start('es').t, error)).toBe(error);
  });
});

it('types the keys of the kit and of the application', () => {
  const { t } = start('en');
  expect(t('FORBIDDEN', { ns: 'errors' })).toBe(en.FORBIDDEN);
  expect(t('ORDER_SHIPPED', { ns: 'errors' })).toBe('The order was already shipped.');
  // @ts-expect-error: neither the kit nor the application has this key
  t('NOT_A_KEY', { ns: 'errors' });
});
