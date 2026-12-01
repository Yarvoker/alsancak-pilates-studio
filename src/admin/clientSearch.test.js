import assert from 'node:assert/strict'
import test from 'node:test'
import { clientMatchesQuery } from './clientSearch.js'

const ayse = { full_name: 'Ayşe Nur Yılmaz', phone: '+90 532 111 22 33' }
const isik = { full_name: 'IŞIK DEMİR', phone: '0532 444 55 66' }
const ipek = { full_name: 'İpek Kaya', phone: '5329998877' }

test('empty query keeps every client', () => {
  assert.equal(clientMatchesQuery(ayse, ''), true)
  assert.equal(clientMatchesQuery(ayse, '   '), true)
})

test('matches first name, last name, and full name in either order without spaces', () => {
  assert.equal(clientMatchesQuery(ayse, 'ayşe'), true)
  assert.equal(clientMatchesQuery(ayse, 'YILMAZ'), true)
  assert.equal(clientMatchesQuery(ayse, 'Ayşe Nur Yılmaz'), true)
  assert.equal(clientMatchesQuery(ayse, 'Yılmaz Ayşe Nur'), true)
  assert.equal(clientMatchesQuery(ayse, 'ayşenuryılmaz'), true)
  assert.equal(clientMatchesQuery(ayse, 'yılmaz  ayşe'), true)
  assert.equal(clientMatchesQuery(ayse, 'Ayşe Yılmaz'), true)
  assert.equal(clientMatchesQuery(ayse, 'Yılmaz Ayşe'), true)
  assert.equal(clientMatchesQuery(ayse, 'Nur'), true)
  assert.equal(clientMatchesQuery(ayse, 'Mehmet'), false)
})

test('ignores Turkish I/ı and İ/i casing', () => {
  assert.equal(clientMatchesQuery(isik, 'ışık'), true)
  assert.equal(clientMatchesQuery(isik, 'IŞIK'), true)
  assert.equal(clientMatchesQuery(isik, 'ışık demir'), true)
  assert.equal(clientMatchesQuery(isik, 'demir ışık'), true)
  assert.equal(clientMatchesQuery(ipek, 'ipek'), true)
  assert.equal(clientMatchesQuery(ipek, 'İPEK'), true)
  assert.equal(clientMatchesQuery(ipek, 'iPeK kaya'), true)
})

test('matches a partial phone and ignores spaces, leading 0, and +90', () => {
  assert.equal(clientMatchesQuery(ayse, '532'), true)
  assert.equal(clientMatchesQuery(ayse, '0532 111'), true)
  assert.equal(clientMatchesQuery(ayse, '+90 532'), true)
  assert.equal(clientMatchesQuery(ayse, '90532111'), true)
  assert.equal(clientMatchesQuery(ayse, '111 22 33'), true)
  assert.equal(clientMatchesQuery(isik, '4445566'), true)
  assert.equal(clientMatchesQuery(ipek, '0999 88'), true)
  assert.equal(clientMatchesQuery(ayse, '999'), false)
  assert.equal(clientMatchesQuery(ayse, '+90'), false)
  assert.equal(clientMatchesQuery(ayse, '0'), false)
})
