import { isValidNumberForRegion, isValidPhoneNumber } from 'libphonenumber-js'
import { isPhoneNumber } from 'class-validator'
import { type CountryPhoneData, countryPhoneDataArray } from './country-phone-data.js'
import { PhoneGeneratorError, PhoneGeneratorErrorCode } from './errors.js'
import { type ProviderConfig, findProvider, getProvidersForCountry } from './provider-data.js'

export interface GenerateConfig {
  countryName?: string
  withoutCountryCode?: boolean
}

export interface GenerateByProviderConfig {
  /** Kode ISO alpha-2, mis. 'ID' */
  countryCode: string
  /** Key provider, mis. 'telkomsel' */
  providerKey: string
  /** Apakah pakai format internasional (+62...) */
  international?: boolean
}

export class PhoneGeneratorService {
  /**
   * Menghasilkan satu nomor telepon acak.
   */
  public generatePhoneNumber(config?: GenerateConfig): string {
    for (let i = 0; i < 100; i++) {
      const countryPhoneData = this.getCountryPhoneDataByConfig(config)
      for (let j = 0; j < 1000; j++) {
        const phoneNumber = this.getRandomPhoneNumber(countryPhoneData, config?.withoutCountryCode)
        if (this.isPhoneNumberValid(phoneNumber, countryPhoneData, config?.withoutCountryCode)) {
          return phoneNumber
        }
      }
      if (config) {
        break
      }
    }
    throw new Error('Failed to generate a phone number after several attempts.')
  }

  /**
   * Menghasilkan sejumlah nomor telepon acak.
   */
  public generatePhoneNumbers(count: number, config?: GenerateConfig): string[] {
    if (count <= 0) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNT_INVALID, 400, { count })
    }
    if (count > 1000) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNT_TOO_LARGE, 400, {
        max: 1000,
        count,
      })
    }

    const phoneNumbers: string[] = []
    try {
      for (let i = 0; i < count; i++) {
        phoneNumbers.push(this.generatePhoneNumber(config))
      }
    } catch {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.GENERATION_FAILED, 500, {
        country: config?.countryName ?? 'unknown',
      })
    }

    return phoneNumbers
  }

  /**
   * Memvalidasi nomor telepon.
   */
  public isPhoneNumberValid(
    phoneNumber: string,
    countryPhoneData?: CountryPhoneData,
    withoutCountryCode?: boolean
  ): boolean {
    if (withoutCountryCode) {
      return (
        countryPhoneData !== undefined &&
        isValidNumberForRegion(phoneNumber, countryPhoneData.alpha2 as any)
      )
    }
    if (countryPhoneData) {
      const nationalNumber = phoneNumber.slice(1 + countryPhoneData.country_code.length)
      if (!countryPhoneData.phone_number_lengths.includes(nationalNumber.length)) {
        return false
      }
    }
    return isValidPhoneNumber(phoneNumber) && isPhoneNumber(phoneNumber)
  }

  private getRandomPhoneNumber(
    countryPhoneData: CountryPhoneData,
    withoutCountryCode: boolean = false
  ): string {
    // Ganti `sample` dari lodash dengan Math.random
    const randomMobileBeginWith =
      countryPhoneData.mobile_begin_with[
        Math.floor(Math.random() * countryPhoneData.mobile_begin_with.length)
      ] ?? ''

    const selectedLength =
      countryPhoneData.phone_number_lengths[
        Math.floor(Math.random() * countryPhoneData.phone_number_lengths.length)
      ] ?? countryPhoneData.phone_number_lengths[0]

    const suffixLength = selectedLength - randomMobileBeginWith.length
    if (suffixLength <= 0) {
      return ''
    }

    const randomPhoneNumberSuffix = this.getRandomPhoneNumberSuffix(suffixLength)
    return `${withoutCountryCode ? '' : '+' + countryPhoneData.country_code}${randomMobileBeginWith}${randomPhoneNumberSuffix}`
  }

  private getRandomPhoneNumberSuffix(phoneNumberLength: number): string {
    // Ganti `random` dari lodash dengan Math.random
    const firstDigit = Math.floor(Math.random() * 8) + 2 // Menghasilkan angka 2-9
    return `${firstDigit}${this.getRandomNumberInLength(phoneNumberLength - 1)}`
  }

  private getRandomNumberInLength(length: number): number {
    const min = Math.pow(10, length - 1)
    const max = Math.pow(10, length) - 1
    return Math.floor(Math.random() * (max - min + 1)) + min
  }

  private getCountryPhoneDataByConfig(config: GenerateConfig = {}): CountryPhoneData {
    if (!config || !config.countryName) {
      const randomIndex = Math.floor(Math.random() * countryPhoneDataArray.length)
      const randomCountry = countryPhoneDataArray[randomIndex]
      if (!randomCountry) {
        throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNTRY_NOT_SUPPORTED, 500, {
          country: config?.countryName ?? 'unknown',
        })
      }
      return randomCountry
    }

    const match = countryPhoneDataArray.find((entry) => entry.country_name === config.countryName)
    if (!match) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNTRY_NOT_SUPPORTED, 500, {
        country: config?.countryName ?? 'unknown',
      })
    }
    return match
  }

  /**
   * Daftar provider yang tersedia untuk suatu negara.
   */
  public getProviders(countryCode: string): ProviderConfig[] {
    return getProvidersForCountry(countryCode)
  }

  /**
   * Generate nomor berdasarkan negara + provider.
   * Mengonversi logika Python `generate_id_numbers`.
   */
  public generateByProvider(count: number, config: GenerateByProviderConfig): string[] {
    if (count <= 0) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNT_INVALID, 400, { count })
    }
    if (count > 1000) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNT_TOO_LARGE, 400, {
        max: 1000,
        count,
      })
    }

    const provider = findProvider(config.countryCode, config.providerKey)
    if (!provider) {
      const available = getProvidersForCountry(config.countryCode)
      if (available.length === 0) {
        throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNTRY_NOT_SUPPORTED, 400, {
          country: config.countryCode,
        })
      }
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.PROVIDER_NOT_SUPPORTED, 400, {
        provider: config.providerKey,
        country: config.countryCode,
      })
    }

    // Dapatkan kode negara panggilan dari data negara (mis. ID -> '62')
    const countryData = countryPhoneDataArray.find(
      (c) => c.alpha2 === config.countryCode.toUpperCase()
    )
    if (!countryData) {
      throw new PhoneGeneratorError(PhoneGeneratorErrorCode.COUNTRY_NOT_SUPPORTED, 400, {
        country: config.countryCode,
      })
    }

    const international = config.international ?? true
    const results: string[] = []

    for (let i = 0; i < count; i++) {
      const prefix = this.pickRandom(provider.prefixes)
      const subLength = this.pickRandom(provider.subscriberLengths)

      // Generate subscriber digits
      let subscriber = ''
      for (let j = 0; j < subLength; j++) {
        subscriber += Math.floor(Math.random() * 10)
      }

      // Local number: 08xx + subscriber (tanpa 0 di depan untuk format internasional)
      const local = `${prefix}${subscriber}`

      // Format internasional: +62 + local tanpa leading 0
      const formatted = international ? `+${countryData.country_code}${local.slice(1)}` : local

      results.push(formatted)
    }

    return results
  }

  private pickRandom<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)]
  }
}
