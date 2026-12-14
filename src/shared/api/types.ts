import type { components } from './schema.d.ts'

type Schemas = components['schemas']

export type User = Schemas['UserOut']
export type Role = Schemas['Role']
export type UserUpdate = Schemas['UserUpdate']
