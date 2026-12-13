import { ValidationResultSchema } from '#database/schema'

export type ValidationResultStatus = 'pending' | 'active' | 'inactive' | 'error'

export default class ValidationResult extends ValidationResultSchema {}
