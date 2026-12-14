// app/services/phone-generator/phone-generator.service.ts

import { isValidNumberForRegion, isValidPhoneNumber } from 'libphonenumber-js'
import { isPhoneNumber } from 'class-validator'
import { type CountryPhoneData, countryPhoneDataArray } from './country-phone-data.js'
import { PhoneGeneratorError, PhoneGeneratorErrorCode } from './errors.js'

export interface GenerateConfig {
  countryName?: string
  withoutCountryCode?: boolean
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
}
