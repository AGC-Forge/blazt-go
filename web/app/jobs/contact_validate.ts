import ValidationService, { type ValidationJob } from '#services/validator/validation_service'

/** One batch of WhatsApp number checks (see ValidationService.run). */
export default async function contactValidate(job: ValidationJob) {
  await ValidationService.run(job)
}
