import { gql } from '@urql/preact'

/** Where to start listening, so that nothing old is announced. */
export const ALERTS_START_QUERY = gql`
  query AlertsStart {
    games: okinoko_iarv2_all_events(order_by: { indexer_block_height: desc }, limit: 1) { indexer_block_height }
    draws: oki_lottery_v2_executed_events(order_by: { indexer_block_height: desc }, limit: 1) { indexer_block_height }
  }
`

export const GAME_ALERTS_SUBSCRIPTION = gql`
  subscription GameAlerts($from: bigint!) {
    events: okinoko_iarv2_all_events_stream(
      batch_size: 20
      cursor: { initial_value: { indexer_block_height: $from }, ordering: ASC }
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
`

export const DRAW_ALERTS_SUBSCRIPTION = gql`
  subscription DrawAlerts($from: bigint!) {
    events: oki_lottery_v2_executed_events_stream(
      batch_size: 5
      cursor: { initial_value: { indexer_block_height: $from }, ordering: ASC }
    ) {
      id
    }
  }
`

/** The game of an event, whether it goes on or is over. Empty when it is none of the user's. */
export const MY_GAME_QUERY = gql`
  query MyGame($id: numeric!, $user: String!) {
    active: okinoko_iarv2_active_with_turn(
      where: { id: { _eq: $id }, _or: [{ creator: { _eq: $user } }, { joiner: { _eq: $user } }] }
    ) {
      name
      creator
      joiner
      next_turn_player
    }
    completed: okinoko_iarv2_completed_games(
      where: { id: { _eq: $id }, _or: [{ creator: { _eq: $user } }, { joined_by: { _eq: $user } }] }
    ) {
      name
      creator
      joiner: joined_by
      winner
    }
  }
`

export const MY_TICKETS_QUERY = gql`
  query MyTickets($id: numeric!, $user: String!) {
    tickets: oki_lottery_v2_participant_summary(where: { lottery_id: { _eq: $id }, participant: { _eq: $user } }) {
      lottery_name
      is_winner
      win_amount
      asset
    }
  }
`
