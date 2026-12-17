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
  ['That page no longer exists', 'Esa página ya no existe. Vuelve a abrir la lista.'],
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
  ['Work item not found', 'Trabajo no encontrado'],
  ['That worker is inactive', 'Ese trabajador está inactivo'],
  ['This order already has the most work items allowed', 'Esta orden ya tiene el máximo de trabajos'],
  [
    'A finished or cancelled work item cannot be edited',
    'Un trabajo terminado o cancelado no se puede editar',
  ],
  ['That status change is not allowed', 'Ese cambio de estado no está permitido'],
  ['A reason is needed to cancel', 'Se necesita un motivo para cancelar'],
  ['A reason is only for cancelling', 'El motivo solo se usa al cancelar'],
  [
    'The customer is notified once the work is finished',
    'El aviso al cliente se registra cuando el trabajo está terminado',
  ],
  [
    'The notice date is outside the stay of the vehicle',
    'La fecha del aviso debe estar entre el ingreso del vehículo y este momento',
  ],
  ['This order already has the most notices allowed', 'Esta orden ya tiene el máximo de avisos'],
  ['A cancelled order takes no payments', 'Una orden cancelada no recibe pagos'],
  ['The payment date cannot be in the future', 'La fecha del pago no puede ser futura'],
  ['This order already has the most payments allowed', 'Esta orden ya tiene el máximo de pagos'],
  ['Payment not found', 'Pago no encontrado'],
  ['That payment is already cancelled', 'Ese pago ya está cancelado'],
  [
    'An order with unfinished work cannot be delivered',
    'No se puede entregar una orden con trabajos sin terminar',
  ],
  [
    'There is no phone to notify',
    'Ni la orden ni el cliente tienen teléfono. Escribe el teléfono al que se avisó.',
  ],
  ['Notice not found', 'Aviso no encontrado'],
  ['That notice is already cancelled', 'Ese aviso ya está cancelado'],
  [
    'That payment request was already used with other data',
    'Ese pago ya se envió con otros datos. Revisa los pagos de la orden antes de registrarlo de nuevo.',
  ],
  [
    'That reception was already stored with other data',
    'Esta orden ya se guardó con los datos anteriores. Búscala en Órdenes para corregirla.',
  ],
  ['The payment is more than what is owed', 'El pago es mayor a lo que se debe'],
  [
    'The payment date cannot be more than 30 days before the reception',
    'La fecha de un pago no puede ser más de 30 días anterior al ingreso',
  ],
  ['That vehicle already has an open order', 'Ese vehículo ya tiene una orden abierta'],
  [
    'The owner of a vehicle with an open order cannot change',
    'No se puede cambiar el dueño de un vehículo con una orden abierta',
  ],
  ['The reception date cannot be in the future', 'La fecha de ingreso no puede ser futura'],
  [
    'The reception date cannot be after the first change of status',
    'La fecha de ingreso no puede ser posterior al primer cambio de estado',
  ],
  [
    'The reception date cannot be after the first notice to the customer',
    'La fecha de ingreso no puede ser posterior al primer aviso al cliente',
  ],
  ['The system is busy; try again in a moment', 'El sistema está ocupado. Intenta de nuevo en un momento.'],
  ['The request is too large', 'La información enviada es demasiado grande'],
  ['This link is not valid', 'Este enlace no es válido. Pide uno nuevo al taller.'],
  ['Too many attempts; try again later', 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'],
])

/** The message for an RFC 9457 problem answer; anything else gets the generic message. */
export function problemMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('detail' in error)) return GENERIC_ERROR_MESSAGE
  const { detail } = error
  if (typeof detail !== 'string') return GENERIC_ERROR_MESSAGE
  return KNOWN_DETAILS.get(detail) ?? GENERIC_ERROR_MESSAGE
}
