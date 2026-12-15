import type { components } from './schema.d.ts'

type Schemas = components['schemas']

export type User = Schemas['UserOut']
export type Role = Schemas['Role']
export type UserUpdate = Schemas['UserUpdate']
export type Worker = Schemas['WorkerOut']
export type WorkerUpdate = Schemas['WorkerUpdate']
export type Customer = Schemas['CustomerOut']
export type Vehicle = Schemas['VehicleOut']
export type Order = Schemas['OrderOut']
export type OrderListItem = Schemas['OrderListItem']
export type OrderStatus = Schemas['OrderStatus']
export type OrderUpdate = Schemas['OrderUpdate']
export type FuelLevel = Schemas['FuelLevel']
export type InventoryConcept = Schemas['InventoryConceptOut']
export type InventoryItem = Schemas['InventoryItemOut']
export type InventoryAnswer = Schemas['InventoryItemIn']
