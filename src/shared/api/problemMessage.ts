export const GENERIC_ERROR_MESSAGE = 'Ocurrió un error. Intenta de nuevo.'

/** Backend `detail` texts the user can act on, with the message shown for each. */
const KNOWN_DETAILS: ReadonlyMap<string, string> = new Map([
  ['That email is already in use', 'Ese correo ya está en uso'],
  ['There must be at least one active admin', 'Debe existir al menos un administrador activo'],
  [
    'This user has recorded activity; deactivate it instead',
    'Este usuario tiene actividad registrada; desactívalo en su lugar',
  ],
  ['You do not have permission to do this', 'No tienes permiso para hacer esto'],
  ['User not found', 'Usuario no encontrado'],
  ['You cannot delete your own account', 'No puedes eliminar tu propia cuenta'],
  ['Worker not found', 'Trabajador no encontrado'],
  ['Customer not found', 'Cliente no encontrado'],
  ['Vehicle not found', 'Vehículo no encontrado'],
  ['That serial number is already registered', 'Ese número de serie ya está registrado'],
  ['Order not found', 'Orden no encontrada'],
  ['The vehicle does not belong to that customer', 'El vehículo no pertenece a ese cliente'],
  [
    'The promised date cannot be before the reception',
    'La entrega prometida no puede ser anterior al ingreso',
  ],
  ['That folio number was just taken; try again', 'Ese folio se acaba de ocupar; intenta de nuevo'],
  ['A cancelled or delivered order cannot be edited', 'Una orden cancelada o entregada no se puede editar'],
  ['Damage mark not found', 'Marca de daño no encontrada'],
  ['This order already has the most damage marks allowed', 'Esta orden ya tiene el máximo de marcas de daño'],
])

/** The message for an RFC 9457 problem answer; anything else gets the generic message. */
export function problemMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('detail' in error)) return GENERIC_ERROR_MESSAGE
  const { detail } = error
  if (typeof detail !== 'string') return GENERIC_ERROR_MESSAGE
  return KNOWN_DETAILS.get(detail) ?? GENERIC_ERROR_MESSAGE
}
