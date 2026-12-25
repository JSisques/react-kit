import { createInstance } from 'i18next';
import { expect, it } from 'vitest';
import { toNetworkError } from '../../src/http/network-error.js';
import { en, es, translateError } from '../../src/i18n/index.js';

it('translates an error', async () => {
  const i18next = createInstance();
  await i18next.init({ lng: 'es', fallbackLng: 'en', resources: { en: { errors: en }, es: { errors: es } } });
  expect(translateError(i18next.t, toNetworkError(new TypeError('Failed')))).toBe(es.NETWORK_ERROR);
});
