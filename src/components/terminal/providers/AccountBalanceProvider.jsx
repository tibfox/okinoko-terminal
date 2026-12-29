import { createContext } from 'preact'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useAioha } from '@aioha/react-ui'
import { spendableOf, toMilli } from '../../../lib/funds.js'
import { fetchHiveBalances } from '../../../lib/hiveApi.js'
import { useVscQuery } from '../../../lib/useVscQuery.js'
import { useNetworkType } from './NetworkTypeProvider.jsx'

const EMPTY = { loading: false, balances: null, rc: null, l1: null }

const AccountBalanceContext = createContext({
  ...EMPTY,
  funds: null,
  spendable: spendableOf(null),
  refresh: () => Promise.resolve(null),
})

const QUERY_ACC_BAL = `
  query AccBal($acc: String!) {
    bal: getAccountBalance(account: $acc) {
      hbd
      hbd_savings
      hive
      hive_consensus
      consensus_unstaking
      pending_hbd_unstaking
    }
    rc: getAccountRC(account: $acc) {
      amount
      max_rcs
    }
  }
`

// The node has no record of an account that never touched Magi.
const NO_BALANCE = {
  hbd: 0,
  hbd_savings: 0,
  hive: 0,
  hive_consensus: 0,
  consensus_unstaking: 0,
  pending_hbd_unstaking: 0,
}

/** Everything lib/funds.js needs to plan a payment; null until Magi has answered. */
const toFunds = ({ balances, rc, l1 }) =>
  balances && {
    magi: {
      hive: Number(balances.hive) || 0,
      hbd: Number(balances.hbd) || 0,
      hbd_savings: Number(balances.hbd_savings) || 0,
    },
    l1: { hive: toMilli(l1?.hive), hbd: toMilli(l1?.hbd) },
    rc: Number(rc?.amount) || 0,
  }

export function AccountBalanceProvider({ children, pollInterval = 60_000 }) {
  const { user } = useAioha()
  const { networkConfig } = useNetworkType()
  const { hiveNodes } = networkConfig
  const account = user ? user.replace(/^hive:/, '') : null

  const { runQuery } = useVscQuery()
  const runQueryRef = useRef(runQuery)
  runQueryRef.current = runQuery

  // The account on screen; an answer for a previous one is dropped.
  const accountRef = useRef(null)
  const lastFetchRef = useRef(0)
  const latestRef = useRef(EMPTY)
  const [state, setState] = useState({ ...EMPTY, loading: Boolean(account) })

  /** Resolves to the funds after the refresh, or null when they are unknown. */
  const refresh = useCallback(
    async ({ withLoading = false, force = false } = {}) => {
      if (!account) return null
      const now = Date.now()
      if (!force && now - lastFetchRef.current < pollInterval) return toFunds(latestRef.current)
      lastFetchRef.current = now
      if (withLoading) setState((prev) => ({ ...prev, loading: true }))

      const [{ data, error }, l1] = await Promise.all([
        runQueryRef.current(QUERY_ACC_BAL, { acc: `hive:${account}` }),
        // Without Hive the terminal still works with what is on Magi.
        fetchHiveBalances(hiveNodes, account).catch(() => null),
      ])
      if (accountRef.current !== account) return null

      const isLoaded = !error && data?.rc
      latestRef.current = {
        loading: false,
        balances: isLoaded ? data.bal ?? NO_BALANCE : latestRef.current.balances,
        rc: isLoaded ? data.rc : latestRef.current.rc,
        l1,
      }
      setState(latestRef.current)
      return toFunds(latestRef.current)
    },
    [account, hiveNodes, pollInterval],
  )

  useEffect(() => {
    accountRef.current = account
    latestRef.current = EMPTY
    setState({ ...EMPTY, loading: Boolean(account) })
    if (!account) return
    refresh({ force: true })
    const intervalId = setInterval(refresh, pollInterval)
    return () => {
      clearInterval(intervalId)
      accountRef.current = null
    }
  }, [account, pollInterval, refresh])

  const contextValue = useMemo(() => {
    const funds = toFunds(state)
    return { ...state, funds, spendable: spendableOf(funds), refresh }
  }, [state, refresh])

  return <AccountBalanceContext.Provider value={contextValue}>{children}</AccountBalanceContext.Provider>
}

/**
 * balances: what is on Magi, raw. l1: what is in the Hive wallet.
 * spendable: both together, for checking whether something is affordable.
 */
export function useAccountBalances() {
  return useContext(AccountBalanceContext)
}
