// StepGame.jsx
import { useEffect, useMemo, useState } from 'preact/hooks'
import { useQuery } from '@urql/preact'
import contractsCfg from '../../data/contracts'
import TerminalWindow from '../terminal/TerminalWindow.jsx'
import { useAioha } from '@aioha/react-ui'
import GameSelect from './GameSelect.jsx'
import GameField from './GameField.jsx'
import GameJoin from './GameJoin.jsx'
import useExecuteHandler from '../../lib/useExecuteHandler.js'
import ResumedTransactionBanner from '../common/ResumedTransactionBanner.jsx'
import GameDetails from './components/GameDetails.jsx'
import ActionFooter from './components/ActionFooter.jsx'
import { useLogin } from '../common/LoginProvider.jsx'
import { useDeviceBreakpoint } from '../../hooks/useDeviceBreakpoint.js'
import { usePendingTransaction } from './hooks/usePendingTransaction.js'
import { useGameSelection } from './hooks/useGameSelection.js'
import { deriveGameTypeId, typeNameFromId } from './gameTypes.js'
import SplitView from '../ui/SplitView.jsx'
import { GameSubscriptionProvider } from './providers/GameSubscriptionProvider.jsx'
import { LobbySubscriptionProvider } from './providers/LobbySubscriptionProvider.jsx'
import { useGamePendingTransaction } from './hooks/useGamePendingTransaction.js'
import { GAME_BY_ID_QUERY } from '../../data/inarow_gql.js'
import { DEEP_LINK_TYPES } from '../../hooks/useDeepLink.js'

const GAMES2_CONTRACT_ID = 'vsc1PLACEHOLDER_GAMES2' // Yugi: single-player games

const resolveBrowseLabel = (activeGame, mode) => {
  if (!activeGame) return 'BROWSE'
  return mode === 'g_join' ? 'BROWSE' : 'INFO'
}

const resolvePreviewLabel = (activeGame, mode) => {
  if (!activeGame) return 'DETAILS'
  return mode === 'g_join' ? 'GAME INFO' : 'BOARD'
}

export default function StepGame({
  contractId,
  setContractId,
  fnName,
  setFnName,
  params,
  setParams,
  setStep,
  deepLink,
  clearDeepLink,
}) {
  const { user } = useAioha()
  const isMobile = useDeviceBreakpoint()
  const resumedTx = usePendingTransaction()
  const [activePage, setActivePage] = useState('form')
  const [selectedCells, setSelectedCells] = useState([])
  const [swapInfo, setSwapInfo] = useState(null)
  const [hasInsufficientBalance, setHasInsufficientBalance] = useState(false)
  const [yugiView, setYugiView] = useState('lobby') // 'lobby' or 'game' for Yugi single-player games
  const { openLogin } = useLogin()

  // Playing needs a wallet; closing the dialog still allows looking around.
  useEffect(() => {
    if (!user) openLogin()
  }, [user, openLogin])

  const {
    activeGame,
    displayMode,
    opponentName,
    formattedAgo,
    isMyTurn,
    nextPlayer,
    selectGame,
    unselectGame,
    handleStateChange,
  } = useGameSelection({
    user,
    setParams,
    isMobile,
    onResetSelection: () => setSelectedCells([]),
    onMobilePageChange: setActivePage,
  })

  // Deep link handling - query game by ID if deep link is present
  const deepLinkGameId = deepLink?.type === DEEP_LINK_TYPES.GAME ? deepLink.id : null
  const [deepLinkResult] = useQuery({
    query: GAME_BY_ID_QUERY,
    pause: !deepLinkGameId,
    variables: deepLinkGameId ? { gameId: deepLinkGameId } : undefined,
  })
  const [deepLinkHandled, setDeepLinkHandled] = useState(false)

  // Handle deep link when query returns
  useEffect(() => {
    if (!deepLinkGameId || deepLinkHandled || deepLinkResult.fetching) return
    if (deepLinkResult.error) {
      console.error('[StepGame] Deep link query error:', deepLinkResult.error)
      clearDeepLink?.(3)
      setDeepLinkHandled(true)
      return
    }

    const { data } = deepLinkResult
    if (!data) return

    // Check if game is in lobby (waiting for join) or active
    const lobbyGame = data.lobby?.[0]
    const activeGameData = data.active?.[0]

    if (!lobbyGame && !activeGameData) {
      console.warn('[StepGame] Game not found for deep link ID:', deepLinkGameId)
      clearDeepLink?.(3)
      setDeepLinkHandled(true)
      return
    }

    // Helper to normalize amounts
    const normalizeAmount = (value) => {
      if (value === null || value === undefined) return null
      const num = Number(value)
      return Number.isNaN(num) ? null : num / 1000
    }

    let gameObj
    let mode

    if (lobbyGame) {
      // Game is in lobby - user can join
      gameObj = {
        id: lobbyGame.id,
        name: lobbyGame.name,
        creator: lobbyGame.creator,
        bet: normalizeAmount(lobbyGame.betamount),
        asset: lobbyGame.betasset,
        firstMovePurchase: normalizeAmount(lobbyGame.fmcosts),
        type: typeNameFromId(lobbyGame.type),
        playerX: lobbyGame.creator,
        playerY: null,
        opponent: null,
        nextTurnPlayer: lobbyGame.creator,
        turn: '1',
        state: 'waiting',
        moveType: 'm',
        board: null,
        lastMoveMinutesAgo: 0,
      }
      mode = 'g_join'

      // Update the fnName based on game type
      if (setFnName && lobbyGame.type) {
        setFnName(String(lobbyGame.type))
      }
    } else if (activeGameData) {
      // Game is active
      const playerX = activeGameData.x_player
      const playerY = activeGameData.o_player
      const nextTurnPlayer = activeGameData.next_turn_player
      const moveType = activeGameData.movetype || 'm'

      // Calculate lastMoveMinutesAgo
      let lastMoveMinutesAgo = 0
      if (activeGameData.indexer_ts) {
        const lastMoveDate = new Date(activeGameData.indexer_ts)
        const now = new Date()
        const diffMs = now - lastMoveDate
        lastMoveMinutesAgo = Math.floor(diffMs / (1000 * 60))
      }

      gameObj = {
        id: activeGameData.id,
        name: activeGameData.name,
        creator: activeGameData.creator,
        bet: normalizeAmount(activeGameData.betamount),
        asset: activeGameData.betasset,
        firstMovePurchase: normalizeAmount(activeGameData.fmc),
        type: typeNameFromId(activeGameData.type),
        playerX,
        playerY,
        opponent: activeGameData.joiner || activeGameData.creator,
        nextTurnPlayer,
        turn: nextTurnPlayer === playerX ? '1' : '2',
        state: moveType || 'play',
        moveType,
        board: null,
        lastMoveBy: activeGameData.last_move_by,
        lastMoveMinutesAgo,
      }
      mode = 'continue'

      // Update the fnName based on game type
      if (setFnName && activeGameData.type) {
        setFnName(String(activeGameData.type))
      }
    }

    if (gameObj) {
      selectGame(gameObj, mode)
    }

    clearDeepLink?.(3)
    setDeepLinkHandled(true)
  }, [deepLinkGameId, deepLinkResult, deepLinkHandled, selectGame, clearDeepLink, setFnName])

  // Reset deep link handled state when deep link changes
  useEffect(() => {
    if (deepLinkGameId) {
      setDeepLinkHandled(false)
    }
  }, [deepLinkGameId])

  // Check if current game has pending transaction
  const { hasPendingTx } = useGamePendingTransaction(activeGame?.id)

  const contract = useMemo(
    () => contractsCfg.contracts.find((c) => c.vscId === contractId),
    [contractId]
  )

  const fn = useMemo(
    () => contract?.functions?.find((f) => f.name === fnName),
    [contract, fnName]
  )

  const handleTransactionSigned = (action, txid) => {
    // Clear input fields after successful game creation transaction signing
    if (action === 'g_create') {
      setParams((prev) => ({
        ...prev,
        __gameCreateName: '',
        __gameCreateBet: { amount: '', asset: 'HIVE' },
        __gameCreateFmp: 0,
        __gameFmpEnabled: false,
      }))
    }
  }

  const {
    pending,
    handleSend,
    allMandatoryFilled,
  } = useExecuteHandler({ contract, fn, params, setParams, resumedTx, onTransactionSigned: handleTransactionSigned })


  const isSendEnabled = displayMode === 'g_join'
    ? allMandatoryFilled && !pending && !hasInsufficientBalance && !hasPendingTx
    : displayMode === 'g_create'
      ? !pending && !hasPendingTx  // For create mode, button is always enabled (name and bet are optional)
      : activeGame
        ? selectedCells.length > 0 && !pending && !hasPendingTx  // During active game, only need selected cells
        : allMandatoryFilled && !pending && !hasPendingTx

  const derivedGameTypeId = useMemo(() => deriveGameTypeId(fn?.name), [fn])
  const showingGameDetails = Boolean(
    activeGame && displayMode !== 'g_join' && displayMode !== 'g_create',
  )

  const mobileTabs = useMemo(
    () => [
      {
        id: 'form',
        label: resolveBrowseLabel(activeGame, displayMode),
      },
      {
        id: 'preview',
        label: resolvePreviewLabel(activeGame, displayMode),
      },
    ],
    [activeGame, displayMode]
  )

  useEffect(() => {
    if (isMobile && activeGame) {
      setActivePage('preview')   // automatically go to the board
    }
  }, [isMobile, activeGame])

  useEffect(() => {
    if (!activeGame) {
      setSwapInfo(null)
    }
  }, [activeGame])

  useEffect(() => {
    // Reset insufficient balance state when not in join mode
    if (displayMode !== 'g_join') {
      setHasInsufficientBalance(false)
    }
  }, [displayMode])

  // Nothing to play without a game type. A shared link brings its own, but only
  // once the game has been looked up.
  const isMissingGame = !deepLinkGameId && !(contract && fn)
  useEffect(() => {
    if (isMissingGame) setStep?.(0)
  }, [isMissingGame, setStep])

  const isSinglePlayerContract = contractId === GAMES2_CONTRACT_ID

  const browser = showingGameDetails ? (
    <GameDetails
      game={activeGame}
      opponentName={opponentName}
      formattedAgo={formattedAgo}
      isMyTurn={isMyTurn}
      nextTurnPlayer={nextPlayer}
      swapInfo={swapInfo}
      onResign={handleSend}
      onTimeout={handleSend}
    />
  ) : (
    <GameSelect
      user={user}
      fn={fn}
      params={params}
      setParams={setParams}
      onGameSelected={selectGame}
    />
  )

  const board =
    displayMode === 'g_join' ? (
      <GameJoin game={activeGame} setParams={setParams} onBalanceCheck={setHasInsufficientBalance} />
    ) : (
      <GameField
        key={activeGame ? `${activeGame.id}-${activeGame.state}` : 'nogame'}
        game={activeGame}
        onSelectionChange={setSelectedCells}
        user={user}
        setParams={setParams}
        handleResign={handleSend}
        handleTimeout={handleSend}
        isMobile={isMobile}
        onStateChange={handleStateChange}
        defaultGameTypeId={derivedGameTypeId}
        gameDescription={fn?.description}
        onExecuteAction={handleSend}
        pendingAction={pending}
        onSwapInfoChange={setSwapInfo}
        contractId={contractId}
        yugiView={yugiView}
        setYugiView={setYugiView}
      />
    )

  return (
    <TerminalWindow title={fn?.friendlyName || fn?.name || 'Function'}>
      <LobbySubscriptionProvider gameTypeId={derivedGameTypeId}>
        <ResumedTransactionBanner tx={resumedTx} />
        <GameSubscriptionProvider gameId={activeGame?.id}>
          {isSinglePlayerContract ? (
            <div className="fill">{board}</div>
          ) : (
            <SplitView
              cookie="stepGameDivider"
              defaultPosition={0.36}
              tabs={mobileTabs}
              activeTab={activePage}
              onTabChange={setActivePage}
              left={browser}
              right={board}
            />
          )}
        </GameSubscriptionProvider>
        <ActionFooter
          displayMode={displayMode}
          pending={pending}
          isSendEnabled={isSendEnabled}
          onCreate={() => handleSend()}
          onJoin={() => handleSend()}
          onMove={() => handleSend()}
          onBackToMode={() => setStep(1)}
          onBackToGameList={unselectGame}
          showGameListButton={showingGameDetails}
          isSinglePlayerContract={isSinglePlayerContract}
          yugiView={yugiView}
          onBackToLeaderboard={() => setYugiView('lobby')}
        />
      </LobbySubscriptionProvider>
    </TerminalWindow>
  )
}
