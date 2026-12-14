import type { components } from './schema.d.ts'

type Schemas = components['schemas']

export type User = Schemas['UserOut']
export type Role = Schemas['Role']
export type UserUpdate = Schemas['UserUpdate']
export type Worker = Schemas['WorkerOut']
export type WorkerUpdate = Schemas['WorkerUpdate']
export type Customer = Schemas['CustomerOut']
export type Vehicle = Schemas['VehicleOut']
