import type { HttpContext } from '@adonisjs/core/http'
import { errors } from '@vinejs/vine'
import { getCountries } from 'libphonenumber-js/max'
import { generateNumbersValidator } from '#validators/number_generator'
import { PhoneGeneratorService, PhoneGeneratorError } from '#services/phone-generator/index'
import { countries } from 'countries-list'

export default class NumberGeneratorsController {
  private phoneGenerator = new PhoneGeneratorService()

  async index({ inertia }: HttpContext) {
    return inertia.render('app/tools/number-generator/index', {
      countries: inertia.once(() => getCountries() as string[]),
    })
  }

  async generate({ request, response, i18n }: HttpContext) {
    const payload = await request.validateUsing(generateNumbersValidator)

    const getCountryName = (isoCode: string): string | undefined => {
      const country = countries[isoCode as keyof typeof countries]
      return country?.name
    }

    const countryName = getCountryName(payload.country)
    if (!countryName) {
      return this.handleError(
        new PhoneGeneratorError('country_not_supported', 400, {
          country: payload.country,
        }),
        response,
        i18n
      )
    }

    try {
      const numbers = this.phoneGenerator.generatePhoneNumbers(payload.count, {
        countryName: countryName,
        withoutCountryCode: false,
      })

      // const cleanedNumbers = numbers.map((n) => n.replace(/^\+/, ''))

      return response.ok({ numbers: numbers, country: payload.country })
    } catch (error) {
      return this.handleError(error, response, i18n)
    }
  }

  private handleError(
    error: unknown,
    response: HttpContext['response'],
    i18n: HttpContext['i18n']
  ) {
    if (error instanceof PhoneGeneratorError) {
      return response.status(error.status).send({
        code: error.code,
        message: i18n.t(`messages.phone_generator.errors.${error.code}`, error.params, error.code),
      })
    }

    if (error instanceof errors.E_VALIDATION_ERROR) {
      return response.unprocessableEntity({
        code: error.code,
        message: i18n.t(`messages.validator.errors.${error.code}`, {}, error.code),
      })
    }
    throw error
  }
}
