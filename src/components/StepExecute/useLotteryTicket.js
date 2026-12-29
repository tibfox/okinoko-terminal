import { gql, useQuery } from '@urql/preact'
import { findParam, readParam } from '../../lib/call/fields.js'

const LOTTERY_TICKET_QUERY = gql`
  query LotteryTicket($id: numeric!) {
    oki_lottery_v2_active(where: { id: { _eq: $id } }) {
      id
      ticket_price
    }
  }
`

/** { price } of the lottery that is about to be joined; null while none is chosen. */
export default function useLotteryTicket(fn, params) {
  const id = fn?.name === 'join_lottery' ? parseInt(readParam(params, findParam(fn, 'lotteryId')), 10) : NaN
  const pause = Number.isNaN(id)
  const [{ data }] = useQuery({
    query: LOTTERY_TICKET_QUERY,
    variables: pause ? undefined : { id },
    pause,
    requestPolicy: 'cache-and-network',
  })
  const price = pause ? 0 : Number(data?.oki_lottery_v2_active?.[0]?.ticket_price)
  return price > 0 ? { price } : null
}
