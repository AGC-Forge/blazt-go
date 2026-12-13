import { test } from '@japa/runner'
import { fillVariables, lintMessage, renderMessage, spin } from '#services/templates/message_render'

/** Always picks the option at `index` (clamped), so spintax is predictable. */
const pick = (index: number) => () => (index + 0.5) / 100

test.group('Message render', () => {
  test('spintax picks one option, nested groups first', ({ assert }) => {
    assert.equal(
      spin('{Halo|Hai}', () => 0),
      'Halo'
    )
    assert.equal(
      spin('{Halo|Hai}', () => 0.99),
      'Hai'
    )
    assert.equal(
      spin('{Selamat {pagi|siang}|Hai}', () => 0),
      'Selamat pagi'
    )
  })

  test('every option can be picked', ({ assert }) => {
    const seen = new Set<string>()
    for (let i = 0; i < 100; i++) seen.add(spin('{a|b|c}', pick(i)))
    assert.deepEqual([...seen].sort(), ['a', 'b', 'c'])
  })

  test('a brace group without | is a variable, not spintax', ({ assert }) => {
    assert.equal(
      spin('Halo {name}', () => 0),
      'Halo {name}'
    )
  })

  test('variables are filled case-insensitively; unknown ones stay', ({ assert }) => {
    assert.equal(
      fillVariables('Hi {Name}, {PHONE} {other}', { name: 'Budi', phone: '+62812' }),
      'Hi Budi, +62812 {other}'
    )
  })

  test('a name containing | is never spun', ({ assert }) => {
    assert.equal(
      renderMessage('Halo {name}', { name: 'A|B' }, () => 0),
      'Halo A|B'
    )
  })

  test('an empty name leaves no stray space before punctuation', ({ assert }) => {
    assert.equal(renderMessage('Halo {name}, apa kabar?', { name: '' }), 'Halo, apa kabar?')
    assert.equal(renderMessage('Halo  {name}  !', { name: null }), 'Halo!')
  })

  test('lint flags unbalanced braces and empty options', ({ assert }) => {
    assert.deepEqual(lintMessage('{Halo|Hai}'), [])
    assert.include(lintMessage('{Halo|Hai'), 'unbalanced_braces')
    assert.include(lintMessage('{Halo||Hai}'), 'empty_option')
    assert.include(lintMessage('{|Hai}'), 'empty_option')
  })
})
