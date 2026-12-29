import { createContext } from 'preact'
import { useContext } from 'preact/hooks'

/**
 * Moving around from anywhere in the terminal:
 * openLink(type, id)      a game, lottery, DAO or proposal, as from a shared link
 * openContract(contractId, fnName?, params?)
 * openPage(index)
 */
export const NavigationContext = createContext({
  openLink: () => {},
  openContract: () => {},
  openPage: () => {},
})

export const useNavigation = () => useContext(NavigationContext)
