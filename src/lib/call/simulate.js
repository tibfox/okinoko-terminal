/** Dry-runs a call on the node: would it work, and how much RC does it take? */

const QUERY = `
  query Simulate($input: SimulateContractCallsInput!) {
    simulateContractCalls(input: $input) { success err err_msg rc_used }
  }
`
const TIMEOUT_MS = 6000
// What the node accepts as a limit.
const MAX_RC_LIMIT = 100_000

// The state may change between the dry run and the block, so leave some room.
const MARGIN = 1.5
const MIN_RC_LIMIT = 500

/** The RC limit for a call that used `rcUsed` in the simulation. */
export const rcLimitFor = (rcUsed) => Math.min(MAX_RC_LIMIT, Math.max(MIN_RC_LIMIT, Math.ceil(rcUsed * MARGIN)))

/**
 * As much RC as the account has, minus the HBD the call wants to pay with:
 * HBD that is reserved for RC cannot be spent.
 */
export const simulationLimit = (rcAvailable, hbdCost = 0) =>
  Math.min(MAX_RC_LIMIT, Math.max(1, Math.floor(rcAvailable - hbdCost)))

/** Resolves to { success, rcUsed, error }, or null when the node gave no answer. */
export async function simulateCall(endpoint, { account, contractId, action, payload, intents, rcLimit }) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: QUERY,
        variables: {
          input: {
            tx_id: 'simulation',
            required_auths: [`hive:${account}`],
            calls: [{ contract_id: contractId, action, payload: String(payload), rc_limit: rcLimit, intents }],
          },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const result = (await response.json()).data?.simulateContractCalls?.[0]
    if (!result) return null
    return { success: result.success, rcUsed: result.rc_used, error: result.err_msg || result.err }
  } catch {
    return null
  }
}
