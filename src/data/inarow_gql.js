import { gql } from '@urql/preact';

export const LOBBY_QUERY = gql`
  query LobbyGames($gameType: numeric!) {
    okinoko_iarv2_waiting_for_join(where: { type: { _eq: $gameType } }) {
      id
      name
      creator
      betamount
      betasset
      fmcosts
      type
      created_block
      # placeholder field to touch config so watcher reloads
    }
  }
`;

export const ACTIVE_GAMES_FOR_PLAYER_QUERY = gql`
  query ActiveGamesForPlayer($user: String!, $gameType: numeric!) {
    okinoko_iarv2_active_with_turn(
      where: {
        type: { _eq: $gameType }
        _or: [{ creator: { _eq: $user } }, { joiner: { _eq: $user } }]
      }
    ) {
      id
      type
      creator
      joiner
      x_player
      o_player
      last_move_by
      next_turn_player
      movetype
      betamount
      betasset
      fmc
      name
      indexer_ts
    }
  }
`;

export const GAME_MOVES_QUERY = gql`
  query GameMoves($gameId: numeric!) {
    moves: okinoko_iarv2_move_events(
      where: { id: { _eq: $gameId } }
      order_by: { indexer_block_height: asc }
    ) {
      id
      by
      cell
      indexer_block_height
      indexer_ts
    }
    joins: okinoko_iarv2_joined_events(
      where: { id: { _eq: $gameId } }
      order_by: { indexer_block_height: desc }
      limit: 1
    ) {
      id
      by
      fmp
      indexer_block_height
      indexer_ts
    }
    swaps: okinoko_iarv2_swap_events(
      where: { id: { _eq: $gameId } }
      order_by: { indexer_block_height: asc }
    ) {
      id
      by
      cell
      operation
      choice
      color
      indexer_block_height
      indexer_ts
    }
    terminal_events: okinoko_iarv2_all_events(
      where: {
        id: { _eq: $gameId }
        event_type: { _in: ["won", "draw", "resign", "timeout"] }
      }
      order_by: { indexer_block_height: desc }
      limit: 1
    ) {
      event_type
      id
      by
      winner
      resigner
      timedout
      indexer_block_height
    }
    stateinfo: okinoko_iarv2_active_with_turn(
      where: { id: { _eq: $gameId } }
      limit: 1
    ) {
      id
      movetype
      next_turn_player
      x_player
      o_player
    }
  }
`;

export const GAME_MOVE_SUBSCRIPTION = gql`
  subscription OnGameMove($gameId: numeric!) {
    okinoko_iarv2_move_events_stream(
      batch_size: 1
      cursor: { initial_value: { indexer_block_height: 0 }, ordering: ASC }
      where: { id: { _eq: $gameId } }
    ) {
      id
      indexer_block_height
    }
  }
`;

export const GAME_SWAP_SUBSCRIPTION = gql`
  subscription OnGameSwap($gameId: numeric!) {
    okinoko_iarv2_swap_events_stream(
      batch_size: 1
      cursor: { initial_value: { indexer_block_height: 0 }, ordering: ASC }
      where: { id: { _eq: $gameId } }
    ) {
      id
      indexer_block_height
    }
  }
`;

export const IAR_EVENTS_SUBSCRIPTION = gql`
  subscription OnIarEvent {
    okinoko_iarv2_all_events_stream(
      batch_size: 1
      cursor: { initial_value: { indexer_block_height: 0 }, ordering: ASC }
    ) {
      event_type
      id
      indexer_block_height
    }
  }
`;

// Query to get the current maximum block height
export const MAX_BLOCK_HEIGHT_QUERY = gql`
  query GetMaxBlockHeight {
    okinoko_iarv2_all_events(
      order_by: { indexer_block_height: desc }
      limit: 1
    ) {
      indexer_block_height
    }
  }
`;

// Subscription that only listens to NEW events (starts from provided block height)
// This avoids replaying historical events
export const IAR_EVENTS_LIVE_SUBSCRIPTION = gql`
  subscription OnIarEventLive($fromBlock: bigint!) {
    okinoko_iarv2_all_events_stream(
      batch_size: 10
      cursor: { initial_value: { indexer_block_height: $fromBlock }, ordering: ASC }
    ) {
      event_type
      id
      indexer_block_height
      by
      resigner
    }
  }
`;

export const GAME_EVENTS_SUBSCRIPTION = gql`
  subscription OnGameEvent($gameId: numeric!) {
    okinoko_iarv2_all_events_stream(
      batch_size: 1
      cursor: { initial_value: { indexer_block_height: 0 }, ordering: ASC }
      where: { id: { _eq: $gameId } }
    ) {
      event_type
      id
      by
      winner
      resigner
      timedout
      indexer_block_height
    }
  }
`;

export const PLAYER_LEADERBOARD_QUERY = gql`
  query PlayerLeaderboard(
    $gameType: numeric!
    $orderBy: [okinoko_iarv2_player_stats_by_type_order_by!]!
    $limit: Int = 25
  ) {
    okinoko_iarv2_player_stats_by_type(
      where: { type: { _eq: $gameType } }
      order_by: $orderBy
      limit: $limit
    ) {
      player
      type
      games_played
      wins
      draws
      losses
      active_games
      win_ratio
    }
  }
`;

export const PLAYER_LEADERBOARD_SEASON_QUERY = gql`
  query PlayerLeaderboardSeason(
    $gameType: numeric!
    $orderBy: [okinoko_iarv2_player_stats_by_type_current_season_order_by!]!
    $limit: Int = 25
  ) {
    okinoko_iarv2_player_stats_by_type_current_season(
      where: { type: { _eq: $gameType } }
      order_by: $orderBy
      limit: $limit
    ) {
      player
      type
      games_played
      wins
      draws
      losses
      active_games
      win_ratio
    }
  }
`;

export const COMPLETED_GAMES_HISTORY_QUERY = gql`
  query CompletedGamesHistory($gameType: numeric!, $user: String!) {
    okinoko_iarv2_completed_games(
      where: {
        type: { _eq: $gameType }
        _or: [{ creator: { _eq: $user } }, { joined_by: { _eq: $user } }]
      }
      order_by: { id: desc }
      limit: 50
    ) {
      id
      betamount
      betasset
      creator
      joined_by
      name
      type
      winner
      resigner
      timedout
      indexer_ts
    }
  }
`;

// Query to fetch a single game by ID (checks both lobby and active views)
export const GAME_BY_ID_QUERY = gql`
  query GameById($gameId: numeric!) {
    lobby: okinoko_iarv2_waiting_for_join(where: { id: { _eq: $gameId } }) {
      id
      name
      creator
      betamount
      betasset
      fmcosts
      type
      created_block
    }
    active: okinoko_iarv2_active_with_turn(where: { id: { _eq: $gameId } }) {
      id
      type
      creator
      joiner
      x_player
      o_player
      last_move_by
      next_turn_player
      movetype
      betamount
      betasset
      fmc
      name
      indexer_ts
    }
  }
`;

/** Every game that waits for an opponent. */
export const OPEN_GAMES_QUERY = gql`
  query OpenGames {
    games: okinoko_iarv2_waiting_for_join(order_by: { id: desc }, limit: 20) {
      id
      name
      type
      creator
      betamount
      betasset
    }
  }
`

/** The running games of a player, of all types. */
export const ACTIVE_GAMES_QUERY = gql`
  query ActiveGames($user: String!) {
    games: okinoko_iarv2_active_with_turn(
      where: { joiner: { _is_null: false }, _or: [{ creator: { _eq: $user } }, { joiner: { _eq: $user } }] }
      order_by: { id: desc }
    ) {
      id
      type
      creator
      joiner
      next_turn_player
    }
  }
`
