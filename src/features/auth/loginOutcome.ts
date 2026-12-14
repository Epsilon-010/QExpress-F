export type LoginFailure = 'invalid_credentials' | 'too_many_attempts' | 'unavailable'
export type LoginOutcome = 'ok' | LoginFailure

export const LOGIN_ERROR_MESSAGES: Record<LoginFailure, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  too_many_attempts: 'Demasiados intentos. Intenta de nuevo más tarde.',
  unavailable: 'No se pudo conectar con el servidor',
}

/**
 * What a rejected login means. A 422 is an email the server does not accept as an email,
 * which for the person typing is the same as wrong credentials.
 */
export function loginFailure(status: number): LoginFailure {
  if (status === 401 || status === 422) return 'invalid_credentials'
  if (status === 429) return 'too_many_attempts'
  return 'unavailable'
}
