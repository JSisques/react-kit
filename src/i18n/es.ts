import type { en } from './en.js';

/** The texts in Spanish. */
export const es: Record<keyof typeof en, string> = {
  // Any request
  CIRCUIT_OPEN: 'El servicio no está disponible en este momento. Inténtalo de nuevo en unos minutos.',
  FORBIDDEN: 'No tienes permiso para hacer esto.',
  IDEMPOTENCY_KEY_REUSED: 'Esta operación ya se envió con otros datos. Recarga la página e inténtalo de nuevo.',
  INTERNAL_ERROR: 'Ha habido un problema en el servidor. Inténtalo de nuevo más tarde.',
  INVALID_REQUEST: 'Hay datos no válidos. Revísalos e inténtalo de nuevo.',
  MESSAGE_IN_PROGRESS: 'Esta operación todavía está en curso. Espera un momento.',
  NETWORK_ERROR: 'No se ha podido conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
  TIMEOUT: 'El servidor ha tardado demasiado en responder. Inténtalo de nuevo más tarde.',
  UNAUTHENTICATED: 'Tienes que iniciar sesión para continuar.',
  UNKNOWN_ERROR: 'No se ha podido completar la operación.',
  VERSION_CONFLICT: 'Alguien ha cambiado estos datos antes que tú. Recárgalos e inténtalo de nuevo.',

  // A value that a person writes
  FIELD_IS_REQUIRED: 'Este campo es obligatorio.',
  INVALID_COLOR: 'El color no es válido.',
  INVALID_DATE: 'La fecha no es válida.',
  INVALID_DIMENSIONS: 'Las dimensiones no son válidas.',
  INVALID_EMAIL: 'El correo electrónico no es válido.',
  INVALID_ENUM: 'La opción no es válida.',
  INVALID_FILENAME: 'El nombre del archivo no es válido.',
  INVALID_HEX: 'El valor hexadecimal no es válido.',
  INVALID_IP: 'La dirección IP no es válida.',
  INVALID_LENGTH_UNIT: 'La unidad de longitud no es válida.',
  INVALID_LOCALE: 'El idioma no es válido.',
  INVALID_MIME_TYPE: 'El tipo de archivo no es válido.',
  INVALID_NUMBER: 'El número no es válido.',
  INVALID_PHONE: 'El número de teléfono no es válido.',
  INVALID_PHONE_CODE: 'El prefijo telefónico del país no es válido.',
  INVALID_SLUG: 'El valor no es válido. Tiene que ser corto y llevar solo minúsculas, números y guiones entre ellos.',
  INVALID_STRING: 'El texto no es válido.',
  INVALID_TIMEZONE: 'La zona horaria no es válida.',
  INVALID_URL: 'La dirección web no es válida.',
};
