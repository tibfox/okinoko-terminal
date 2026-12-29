import { gql } from '@urql/preact'

/** What the welcome screen shows. $user is a hive: address, or empty. */
export const NEWS_QUERY = gql`
  query News($user: String!) {
    myTurn: okinoko_iarv2_active_with_turn(
      where: { next_turn_player: { _eq: $user }, joiner: { _is_null: false } }
      order_by: { id: desc }
      limit: 5
    ) {
      id
      name
      type
      creator
      joiner
    }
    openGames: okinoko_iarv2_waiting_for_join(where: { creator: { _neq: $user } }, order_by: { id: desc }, limit: 5) {
      id
      name
      type
      creator
      betamount
      betasset
    }
    lotteries: oki_lottery_v2_active(order_by: { deadline: asc }, limit: 4) {
      id
      name
      ticket_price
      asset
      deadline
      total_tickets_sold
    }
    lotteryWins: oki_lottery_v2_payout_events(order_by: { indexer_ts: desc }, limit: 5) {
      id
      winner
      amount
      asset
      indexer_ts
    }
    gameWins: okinoko_iarv2_completed_games(
      where: { winner: { _is_null: false }, joined_by: { _is_null: false } }
      order_by: { indexer_ts: desc }
      limit: 5
    ) {
      id
      type
      winner
      betamount
      betasset
      indexer_ts
    }
  }
`

export const OPEN_LOTTERIES_QUERY = gql`
  query OpenLotteries {
    lotteries: oki_lottery_v2_active(order_by: { deadline: asc }) {
      id
      name
      ticket_price
      total_tickets_sold
    }
  }
`

export const LOTTERY_QUERY = gql`
  query Lottery($id: numeric!) {
    lotteries: oki_lottery_v2_active(where: { id: { _eq: $id } }) {
      id
      name
      ticket_price
    }
  }
`
