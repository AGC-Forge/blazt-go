export class PhoneGeneratorError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number = 500,
    public readonly params: Record<string, string | number> = {}
  ) {
    super(code)
    this.name = 'PhoneGeneratorError'
  }
}

export const PhoneGeneratorErrorCode = {
  COUNT_TOO_LARGE: 'count_too_large',
  COUNT_INVALID: 'count_invalid',
  COUNTRY_NOT_SUPPORTED: 'country_not_supported',
  PROVIDER_NOT_SUPPORTED: 'provider_not_supported',
  PROVIDER_REQUIRED: 'provider_required',
  GENERATION_FAILED: 'generation_failed',
} as const

export type PhoneGeneratorErrorCode =
  (typeof PhoneGeneratorErrorCode)[keyof typeof PhoneGeneratorErrorCode]
