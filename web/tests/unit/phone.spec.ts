import { test } from '@japa/runner'
import { isCountryCode, normalizePhone } from '#services/contacts/phone'
import { parseLine } from '#services/contacts/line_parser'

test.group('Phone normalization', () => {
  test('common Indonesian forms become E.164', ({ assert }) => {
    for (const raw of [
      '+62 812-3456-7890',
      '0062 812 3456 7890',
      '6281234567890',
      '081234567890',
    ]) {
      assert.equal(normalizePhone(raw, 'ID')?.e164, '+6281234567890', raw)
    }
  })

  test('a local number without country is rejected', ({ assert }) => {
    assert.isNull(normalizePhone('081234567890'))
  })

  test('the country of the number is kept', ({ assert }) => {
    assert.deepEqual(normalizePhone('+60 12-345 6789', 'ID'), {
      e164: '+60123456789',
      country: 'MY',
    })
  })

  test('garbage and out-of-range lengths are rejected', ({ assert }) => {
    assert.isNull(normalizePhone('abc', 'ID'))
    assert.isNull(normalizePhone('12345', 'ID'))
    assert.isNull(normalizePhone('1'.repeat(18), 'ID'))
  })

  test('country codes are checked', ({ assert }) => {
    assert.isTrue(isCountryCode('id'))
    assert.isFalse(isCountryCode('XX'))
    assert.isFalse(isCountryCode(null))
  })
})

test.group('Import line parser', () => {
  test('phone only, phone + name, name + phone + country', ({ assert }) => {
    assert.deepInclude(parseLine('6281234567890') as object, { phone: '6281234567890', name: null })
    assert.deepInclude(parseLine('6281234567890, Budi') as object, {
      phone: '6281234567890',
      name: 'Budi',
    })
    assert.deepInclude(parseLine('Budi;6281234567890;ID') as object, {
      phone: '6281234567890',
      name: 'Budi',
      country: 'ID',
    })
  })

  test('blank lines, comments, BOM and headers are skipped', ({ assert }) => {
    assert.isNull(parseLine('   '))
    assert.isNull(parseLine('# note'))
    assert.isNull(parseLine('nama,nomor'))
    assert.deepInclude(parseLine('﻿6281234567890') as object, { phone: '6281234567890' })
  })

  test('a line without a phone is invalid', ({ assert }) => {
    assert.equal(parseLine('Budi, Jakarta'), 'invalid')
  })
})
