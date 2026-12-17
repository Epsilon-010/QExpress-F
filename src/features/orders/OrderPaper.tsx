import type { ReactNode } from 'react'
import type { DamageMark, DamageView, FuelLevel, InventoryConcept, Order } from '../../shared/api/types.ts'
import { CarOutline } from './CarOutline.tsx'
import { damageTypeLabel, viewLabel } from './damageRules.ts'
import { folioLabel, paymentMethodLabel } from './orderLabels.ts'
import {
  type InventoryRow,
  inventoryRows,
  noticeOf,
  pageFooterRule,
  PRINTED_SECTIONS,
  PRINTED_VIEWS,
  printedDate,
  printedTime,
} from './orderPrintRules.ts'
import { formatCents } from './workItemRules.ts'
import { workshopLines } from './workshop.ts'

/*
 * The texts of the paper form, as the workshop prints them. Fixed on purpose: nothing here is
 * editable from the app.
 */
const NOTICE_TEXT =
  'TODO TRABAJO TERMINADO SERA NOTIFICADO AL PROPIETARIO EL CUAL TIENE UN TIEMPO DE TRES DÍAS PARA RECOGER SU UNIDAD, YA QUE DE LO CONTRARIO A PARTIR DEL CUARTO DÍA SE INICIARA UN CARGO DE $150 POR DÍA TRANSCURRIDO.'
const COMPLAINTS_TEXT = 'PARA RECLAMACIONES Y QUEJAS FAVOR DE DIRIGIRSE A LA GERENCIA DEL SERVICIO'
const LIABILITY_TEXT =
  'NO SOMOS RESPONSABLES POR PERDIDAS DE ARTÍCULOS NO PROPIOS DEL VEHICULO QUE DEJEN DENTRO DE ELLOS, NI POR DAÑOS CAUSADOS POR LA NATURALEZA.'
const AUTHORIZATION_TEXT =
  'AUTORIZO EFECTUAR LOS TRABAJOS REEMPLAZAR LAS REFACCIONES NECESARIAS Y OPERAR EL VEHICULO DENTRO DE LOS LIMITES DE ESTA CIUDAD PARA LOS EFECTOS DE PRUEBA O INSPECCIÓN. ENTERADO Y ACEPTADO'
const RECEIPT_TEXT = 'RECIBO A MI ENTERA SATISFACCIÓN LA UNIDAD AMPARADA EN ESTA ORDEN'
const CONSUMER_SIGNATURE = 'FIRMA DEL CONSUMIDOR ME DOY POR ENTERADO'

const FUEL_LEVELS: readonly FuelLevel[] = ['1/4', '1/2', '3/4', '1/1']

const BOX = 'rounded-[3mm] border-2 border-sheet-ink'
const BAND = 'bg-sheet-band text-center font-bold text-sheet'
const LEGAL = 'text-[6pt] leading-[2.9mm]'

/** A name of the form and what is written next to it. */
function Field({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className={`flex min-w-0 gap-1 px-1 ${className}`}>
      <dt className="shrink-0">{label}</dt>
      <dd className="min-w-0 font-bold break-words">{value}</dd>
    </div>
  )
}

/** One line of fields of the data table; the columns are the widths the form gives them. */
function FieldRow({ columns, children }: { columns: string; children: ReactNode }) {
  return (
    <dl style={{ gridTemplateColumns: columns }} className="grid border-b border-sheet-ink last:border-b-0">
      {children}
    </dl>
  )
}

/** A field with its name on a grey head and its value below, like FOLIO, TORRE and COLOR. */
function HeadedField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 flex-1 border-l border-sheet-ink text-center first:border-l-0">
      <dt className="border-b border-sheet-ink bg-sheet-fill text-[7pt] font-bold">{label}</dt>
      <dd className="min-h-[6mm] px-1 text-[10pt] leading-[6mm] font-bold break-words">{value}</dd>
    </div>
  )
}

function Signature({ children }: { children?: ReactNode }) {
  return (
    <p className="mx-auto mt-auto w-full max-w-[46mm] min-h-[5.5mm] border-t border-sheet-ink px-[2mm] pt-[0.5mm] text-center text-balance text-[6pt] leading-[2.4mm]">
      {children ?? <>&nbsp;</>}
    </p>
  )
}

interface OrderPaperProps {
  order: Order
  concepts: readonly InventoryConcept[]
}

/**
 * The service order with the layout of the paper form, on an oficio page. What the order does not have
 * yet stays blank, to be filled in by hand. Internal notes and cancelled work are left out.
 *
 * The blocks of the page are not flex items: browsers overlap those when a long order takes two pages.
 */
export function OrderPaper({ order, concepts }: OrderPaperProps) {
  const { customer, vehicle } = order
  const folio = folioLabel(order.folio_number)
  const columns = PRINTED_SECTIONS.map(({ section, title }) => ({
    section,
    title,
    rows: inventoryRows(section, concepts, order.inventory),
  }))
  const height = Math.max(...columns.map(({ rows }) => rows.length))

  return (
    <article
      aria-label={`Orden de servicio ${folio}`}
      className="order-sheet mx-auto min-h-[332mm] w-[215.9mm] space-y-[1mm] bg-sheet px-[8mm] pt-[7mm] pb-[2mm] font-sheet text-[7.5pt] leading-[3.6mm] text-sheet-ink"
    >
      <style>{pageFooterRule(folio, customer.name)}</style>
      <header className="flex items-start justify-end">
        <section
          aria-label="Taller"
          className="flex-1 pl-[36mm] text-center text-[12pt] leading-[4.7mm] font-bold"
        >
          {workshopLines().map((line) => (
            <p key={line.text} className={line.small ? 'text-[7.5pt] leading-[3.2mm]' : ''}>
              {line.text}
            </p>
          ))}
          <h1 className="text-[10pt]">ORDEN DE SERVICIO</h1>
        </section>
        <div className="flex w-[36mm] flex-col gap-[1mm]">
          <dl className={`${BOX} flex overflow-hidden`}>
            <HeadedField label="FOLIO" value={folio} />
          </dl>
          <dl className={`${BOX} flex overflow-hidden`}>
            <HeadedField label="TORRE" value={order.tower ?? ''} />
            <HeadedField label="COLOR" value={order.color_tag ?? ''} />
          </dl>
        </div>
      </header>

      <div className="border border-sheet-ink">
        <div className="border-b border-sheet-ink bg-sheet-fill text-[8.5pt]">
          <FieldRow columns="1fr 1fr">
            <Field label="CONSUMIDOR" value={customer.name} />
            <Field label="TELEFONO" value={customer.phone ?? ''} className="border-l border-sheet-ink" />
          </FieldRow>
        </div>
        <FieldRow columns="1fr">
          <Field label="Dirección:" value={customer.address ?? ''} />
        </FieldRow>
        <FieldRow columns="37% 1fr">
          <Field label="C.P." value={customer.postal_code ?? ''} />
          <Field label="R.F.C." value={customer.rfc ?? ''} />
        </FieldRow>
        <FieldRow columns="22% 22% 16% 17% 1fr">
          <Field label="Modelo:" value={vehicle.model} />
          <Field label="Marca:" value={vehicle.brand} />
          <Field label="Tipo:" value={vehicle.type ?? ''} />
          <Field label="Color:" value={vehicle.color ?? ''} />
          <Field label="Placas:" value={vehicle.plates ?? ''} />
        </FieldRow>
        <FieldRow columns="30% 18% 30% 1fr">
          <Field label="Fecha de Ingreso:" value={printedDate(order.received_at)} />
          <Field label="Hora:" value={printedTime(order.received_at)} />
          <Field label="Fecha de Entrega:" value={printedDate(order.promised_at)} />
          <Field label="Hora:" value={printedTime(order.promised_at)} />
        </FieldRow>
        <FieldRow columns="31% 28% 14% 1fr">
          <Field label="N° de Serie:" value={vehicle.vin ?? ''} />
          <Field label="N° de Motor:" value={vehicle.engine_number ?? ''} />
          <Field label="Kms:" value={order.odometer_km === null ? '' : String(order.odometer_km)} />
          <Field label="Asesor:" value={order.advisor_name} />
        </FieldRow>
      </div>

      <div className="flex items-stretch gap-[2mm]">
        <section className="flex-1">
          <h2 className="text-center text-[8pt] font-bold">INVENTARIO DE VEHICULO</h2>
          <div className="flex items-start border-l border-sheet-ink">
            {columns.map(({ section, title, rows }) => (
              <InventoryColumn
                key={section}
                title={title}
                rows={rows}
                height={height}
                fuelLevel={order.fuel_level}
              />
            ))}
          </div>
        </section>
        <Cars marks={order.damage_marks} />
      </div>

      <RequestedWork order={order} />
      <Closing order={order} />
    </article>
  )
}

interface InventoryColumnProps {
  title: string
  rows: readonly InventoryRow[]
  /** The rows of the longest column; a shorter one ends with blank rows, as on the form. */
  height: number
  fuelLevel: FuelLevel | null
}

const CELL = 'border-r border-b border-sheet-ink'
const ANSWER_CELL = `${CELL} text-center font-bold`

/** The SI and NO boxes of a row; both stay empty when nothing was answered. */
function AnswerCells({ present }: { present: boolean | null }) {
  return (
    <>
      <td className={ANSWER_CELL}>{present === true ? 'X' : ''}</td>
      <td className={ANSWER_CELL}>{present === false ? 'X' : ''}</td>
    </>
  )
}

function InventoryColumn({ title, rows, height, fuelLevel }: InventoryColumnProps) {
  return (
    <table aria-label={title} className="w-1/3 table-fixed border-collapse text-[6.5pt] leading-[3.5mm]">
      <caption className={`${BAND} border-r border-sheet-ink text-[8pt] leading-[3.6mm]`}>{title}</caption>
      <colgroup>
        <col className="w-[5.5mm]" />
        <col className="w-[5.5mm]" />
        <col />
      </colgroup>
      <thead>
        <tr>
          {['SI', 'NO', 'CONCEPTO'].map((header) => (
            <th key={header} scope="col" className={`${CELL} border-t font-normal`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          if (row.kind === 'concept') {
            return (
              <tr key={row.id}>
                <AnswerCells present={row.present} />
                <td className={`${CELL} px-1 break-words`}>
                  {row.note ? `${row.name}: ${row.note}` : row.name}
                </td>
              </tr>
            )
          }
          return (
            <tr key={row.kind === 'fuel' ? 'fuel' : row.label}>
              <AnswerCells present={null} />
              <td
                className={`${CELL} px-1 whitespace-nowrap ${row.kind === 'heading' ? 'text-[5.8pt] tracking-tight' : ''}`}
              >
                {row.kind === 'fuel' ? <Fuel level={fuelLevel} /> : row.label}
              </td>
            </tr>
          )
        })}
        {Array.from({ length: height - rows.length }, (_, index) => (
          <tr key={`blank-${index}`}>
            <AnswerCells present={null} />
            <td className={CELL}>&nbsp;</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The fuel level the paper has on its "Litros" row, with the one of the vehicle circled. */
function Fuel({ level }: { level: FuelLevel | null }) {
  return (
    <>
      Litros:
      {FUEL_LEVELS.map((known) => (
        <span key={known}>
          {' '}
          {known === level ? (
            <strong className="rounded-full border border-sheet-ink px-[0.8mm]">{known}</strong>
          ) : (
            <span>{known}</span>
          )}
        </span>
      ))}
    </>
  )
}

/** How each view sits in the box: one per line and overlapping its empty edges, the last two side by side. */
const VIEW_PLACE: Record<DamageView, string> = {
  right: 'w-[46mm] -mt-[4mm]',
  left: 'w-[46mm] -mt-[9mm]',
  top: 'w-[46mm] -mt-[7mm]',
  front: 'w-[28mm] -mt-[4mm]',
  rear: 'w-[28mm] -mt-[4mm]',
}

function Cars({ marks }: { marks: readonly DamageMark[] }) {
  return (
    <div className={`${BOX} flex w-[62mm] shrink-0 flex-col justify-center p-[1mm]`}>
      <div className="flex flex-wrap justify-center">
        {PRINTED_VIEWS.map((view) => (
          <figure key={view} aria-label={viewLabel(view)} className={`relative ${VIEW_PLACE[view]}`}>
            <CarOutline view={view} className="stroke-sheet-ink" />
            {marks.map((mark, index) =>
              mark.view === view ? (
                <span
                  key={mark.id}
                  style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }}
                  className="absolute flex size-[3mm] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-sheet-ink text-[5.5pt] font-bold text-sheet"
                >
                  <span aria-hidden="true">{index + 1}</span>
                  <span className="sr-only">{`Marca ${index + 1}: ${damageTypeLabel(mark.damage_type)}`}</span>
                </span>
              ) : null,
            )}
          </figure>
        ))}
      </div>
      {marks.length > 0 ? (
        <ol aria-label="Daños marcados" className="flex flex-wrap gap-x-[2mm] text-[5.5pt] leading-[2.3mm]">
          {marks.map((mark, index) => (
            <li key={mark.id} className="min-w-0 break-words">
              {`${index + 1} ${damageTypeLabel(mark.damage_type)}${mark.note ? `: ${mark.note}` : ''}`}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}

const WORK_TITLE = 'TRABAJO SOLICITADO'

function RequestedWork({ order }: { order: Order }) {
  // The totals leave cancelled work out, so a line for it would not add up.
  const items = order.work_items.filter((item) => item.status !== 'cancelled')
  const total = (cents: number) => (items.length === 0 ? '' : formatCents(cents))

  return (
    <section>
      <h2 className={`${BAND} border border-sheet-ink text-[8pt]`}>{WORK_TITLE}</h2>
      <p className="border-x border-b border-sheet-ink text-center text-[6pt] leading-[3mm]">
        DAÑOS A REPARAR, COSTO DE MANO DE OBRA
      </p>
      <div className="min-h-[90mm] border-x border-b border-sheet-ink px-[2mm] py-[1mm]">
        {items.length > 0 ? (
          <ul aria-label={WORK_TITLE} className="text-[8pt] leading-[4mm]">
            {items.map((item) => (
              <li key={item.id} className="flex break-inside-avoid justify-between gap-[4mm]">
                <span className="min-w-0 break-words">
                  {item.quantity === 1 ? item.description : `${item.quantity} × ${item.description}`}
                </span>
                <span>{formatCents(item.total_cents)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <dl className="grid break-inside-avoid grid-cols-3 pl-[30mm] text-[7.5pt] leading-[4.5mm]">
        <Field label="TOTAL: REF." value={total(order.totals.parts_cents)} />
        <Field label="TOTAL: M.O." value={total(order.totals.labor_cents)} />
        <Field label="TOTAL: T.O.T." value={total(order.totals.outsourced_cents)} />
      </dl>
    </section>
  )
}

/** A name and a line to write on; what is known comes already written. */
function LineField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-end gap-1">
      <dt>{label}</dt>
      <dd className="min-h-[3mm] min-w-[26mm] flex-1 border-b border-sheet-ink text-center text-[7pt] font-bold">
        {value}
      </dd>
    </div>
  )
}

/** The notice, the form of payment, the legal texts and the signatures: the lower part of the form. */
function Closing({ order }: { order: Order }) {
  const notice = noticeOf(order)

  return (
    <div className="flex break-inside-avoid flex-col gap-[1mm]">
      <div>
        <div className="grid h-[25mm] grid-cols-[1fr_74mm_1fr] gap-[2mm] border border-sheet-ink p-[1mm]">
          <div className="flex flex-col">
            <Signature>FIRMA DEL PROVEEDOR</Signature>
          </div>
          <div className="flex flex-col justify-between">
            <p className={`${LEGAL} text-center`}>{NOTICE_TEXT}</p>
            <dl className="flex flex-col gap-[0.5mm] text-[6pt] leading-[2.6mm]">
              <LineField label="FECHA DE NOTIFICACIÓN:" value={notice.date} />
              <LineField
                label="NÚMERO TELEFÓNICO AL CUAL SE NOTIFICARA POR MENSAJE O LLAMADA:"
                value={notice.phone}
              />
            </dl>
          </div>
          <div className="flex flex-col">
            <Signature>{CONSUMER_SIGNATURE}</Signature>
          </div>
        </div>
        <dl className="border-x border-sheet-ink text-[8pt] leading-[4.5mm]">
          <Field
            label="FORMA DE PAGO"
            value={order.payment_method === null ? '' : paymentMethodLabel(order.payment_method)}
            className="px-[8mm]"
          />
        </dl>
        <p className={`${BAND} border border-sheet-ink text-[7pt] leading-[4mm]`}>{COMPLAINTS_TEXT}</p>
      </div>

      <div className="flex h-[36mm] gap-[4mm]">
        <div className={`${BOX} flex flex-1 flex-col bg-sheet-fill p-[2mm]`}>
          <div className="flex gap-[3mm]">
            <p className={`${LEGAL} flex-1`}>{LIABILITY_TEXT}</p>
            <div className="w-[36mm] text-center text-[7pt] leading-[3mm] font-bold">
              <p className="text-[11pt] leading-[5mm]">HORARIO</p>
              <p>Lunes a Viernes</p>
              <p>8:30 a 15:00</p>
              <p>y de 16:00 a 18:00</p>
              <p className="mt-[1mm]">Sábados</p>
              <p>9:00 a 14:00</p>
            </div>
          </div>
          <Signature>{CONSUMER_SIGNATURE}</Signature>
        </div>
        <div className={`${BOX} grid flex-1 grid-cols-2 gap-[3mm] p-[2mm]`}>
          <div className="flex flex-col">
            <p className={LEGAL}>{AUTHORIZATION_TEXT}</p>
            <Signature>{CONSUMER_SIGNATURE}</Signature>
          </div>
          <div className="flex flex-col">
            <p className={`${LEGAL} pt-[6mm]`}>{RECEIPT_TEXT}</p>
            <Signature />
          </div>
        </div>
      </div>
    </div>
  )
}
