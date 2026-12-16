import { Phone } from 'lucide-react'
import type { Notice, NoticeCreate, OrderStorage } from '../../shared/api/types.ts'
import { onlyErrors, phoneError } from '../../shared/ui/fieldRules.ts'
import type { TextFormField } from '../../shared/ui/TextForm.tsx'
import { channelLabel, formatMoment, NOTICE_CHANNELS, typedMoment } from './orderLabels.ts'
import { formatCents } from './workItemRules.ts'

type NoticeField = 'channel' | 'phone' | 'notified_at'
export type NoticeFormValues = Record<NoticeField, string>

export const NOTICE_FIELDS: readonly TextFormField<NoticeField>[] = [
  { key: 'channel', label: 'Medio', choices: NOTICE_CHANNELS, wide: true },
  {
    key: 'phone',
    label: 'Teléfono',
    Icon: Phone,
    inputMode: 'tel',
    optional: true,
    hint: 'Vacío usa el teléfono para avisar de la orden.',
  },
  {
    key: 'notified_at',
    label: 'Fecha del aviso',
    type: 'datetime-local',
    hint: 'Vacía significa ahora.',
    optional: true,
  },
]

export const NEW_NOTICE_FORM: NoticeFormValues = { channel: 'call', phone: '', notified_at: '' }

export function validateNoticeForm(values: NoticeFormValues) {
  return onlyErrors({
    channel: undefined,
    phone: phoneError(values.phone, false),
    notified_at: undefined,
  })
}

/** A new notice as the backend takes it; the phone and the date are sent only when they were written. */
export function newNoticeBody(values: NoticeFormValues): NoticeCreate {
  const body: NoticeCreate = {
    channel: NOTICE_CHANNELS.find((known) => known.value === values.channel)?.value ?? 'call',
  }
  if (values.phone !== '') body.phone = values.phone
  if (values.notified_at !== '') body.notified_at = typedMoment(values.notified_at)
  return body
}

export const isCancelled = (notice: Notice) => notice.cancelled_at !== null

/** The first notice that was not cancelled, the one the storage counts from. */
export function firstNotice(notices: readonly Notice[]): Notice | undefined {
  return notices
    .filter((notice) => !isCancelled(notice))
    .toSorted((one, other) => Date.parse(one.notified_at) - Date.parse(other.notified_at))[0]
}

/** One notice as a line: when, how, to which phone, who gave it and, when it was cancelled, why. */
export function noticeLine(notice: Notice): string {
  return [
    formatMoment(notice.notified_at),
    channelLabel(notice.channel),
    notice.phone,
    notice.notified_by_name,
    ...(isCancelled(notice) ? [`Cancelado: ${notice.cancel_reason ?? ''}`] : []),
  ].join(' · ')
}

/**
 * What the storage of the vehicle is costing, as the backend computed it: until when it is free
 * once the customer was told, and the days charged after that with their fee.
 */
export function storageLines(storage: OrderStorage): readonly string[] {
  const lines: string[] = []
  if (storage.free_until !== null) {
    lines.push(`Resguardo sin costo hasta ${formatMoment(storage.free_until)}.`)
  }
  if (storage.days_charged > 0) {
    const days = storage.days_charged === 1 ? '1 día' : `${storage.days_charged} días`
    lines.push(`Resguardo cobrado: ${days} · ${formatCents(storage.fee_cents)}`)
  }
  return lines
}
