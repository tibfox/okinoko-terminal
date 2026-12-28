import test from 'node:test'
import assert from 'node:assert/strict'
import { shortAccount } from '../src/lib/accounts.js'

test('people lose their prefix, contracts their middle', () => {
  assert.equal(shortAccount('hive:tibfox'), 'tibfox')
  assert.equal(shortAccount('contract:vsc1Brvi4YZHLkocYNAFd7Gf1JpsPjzNnv4i45'), 'vsc1Brvi…v4i45')
  assert.equal(shortAccount('did:key:z6Mk'), 'did:key:z6Mk')
  assert.equal(shortAccount(''), '')
  assert.equal(shortAccount(undefined), '')
})
