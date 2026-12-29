import escrow from './escrow.json'
import gamesInaro from './games-inaro.json'
import dao from './dao.json'
import sdkTests from './sdk-tests.json'
import lottery from './lottery.json'
import gamesGoraku from './games-goraku.json'
import prizes from './prizes.json'
import tokens from './tokens.json'
import nfts from './nfts.json'
import subs from './subs.json'
import { getNetworkConfigFromCookie } from '../../components/terminal/providers/NetworkTypeProvider.jsx'

// The tiles are shown in this order.
const rawContracts = [
  gamesInaro,
  lottery,
  nfts,
  tokens,
  escrow,
  subs,
  // dev only
  dao,
  gamesGoraku,
  prizes,
  sdkTests,
]

// Swap vscId with testnetVscId when on testnet
const networkConfig = getNetworkConfigFromCookie()
const isTestnet = networkConfig.vscNetworkId === 'vsc-testnet'

export const contracts = rawContracts
  .filter(contract => !contract.testnetOnly || isTestnet)
  .map(contract => {
    if (isTestnet && contract.testnetVscId) {
      return { ...contract, vscId: contract.testnetVscId }
    }
    return contract
  })

export default { contracts }
