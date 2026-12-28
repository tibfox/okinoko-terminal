import { KeyTypes } from '@aioha/aioha'
import contractsCfg from '../../data/contracts'
import useBroadcast from '../../lib/useBroadcast.js'

export const GORAKU_CONTRACT_ID = 'vsc1PLACEHOLDER_GAMES2'

const contract = contractsCfg.contracts.find((c) => c.vscId === GORAKU_CONTRACT_ID)

/** The functions of the contract that are games. */
export const GORAKU_GAMES = (contract?.functions ?? [])
  .filter((fn) => fn.parse === 'game')
  .map((fn) => ({ id: fn.name, name: fn.friendlyName }))

/** Label, hint and limits of a parameter, as configured for the contract. */
export function paramConfig(functionName, payloadName) {
  const fn = contract?.functions?.find((f) => f.name === functionName)
  return fn?.parameters?.find((p) => p.payloadName === payloadName) ?? {}
}

/** `call(action, payload, onSuccess)` for the placeholder Goraku contract. */
export function useGorakuAction(aioha, user) {
  const { broadcast, ...state } = useBroadcast(aioha, KeyTypes.Posting)

  const call = (action, payload, onSuccess) =>
    broadcast(
      [
        [
          'custom_json',
          {
            required_auths: [],
            required_posting_auths: [(user || 'unknown').replace(/^hive:/, '')],
            id: 'vsc.tx',
            json: JSON.stringify({ action, contract: GORAKU_CONTRACT_ID, ...payload }),
          },
        ],
      ],
      onSuccess,
    )

  return { call, ...state }
}
