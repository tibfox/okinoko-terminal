import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_ACCENT, readableAccent } from '../src/lib/theme.js'

test('amber and other bright colours are left alone', () => {
  for (const hex of [DEFAULT_ACCENT, '#33ff66', '#9fd4ff']) assert.equal(readableAccent(hex), hex)
})

test('unreadable colours are lightened, and it always ends', () => {
  for (const hex of ['#000000', '#00008b', '#330000']) {
    const out = readableAccent(hex)
    assert.match(out, /^#[0-9a-f]{6}$/)
    assert.notEqual(out, hex)
  }
})

test('garbage falls back to amber', () => {
  for (const bad of [null, '', 'red', '#12', '#zzzzzz']) assert.equal(readableAccent(bad), DEFAULT_ACCENT)
})
