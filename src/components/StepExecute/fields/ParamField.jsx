import EscrowDropdown from '../../common/EscrowDropdown.jsx'
import LotteryDropdown from '../../common/LotteryDropdown.jsx'
import { AddressParam, BoolParam, NumberParam, TextParam, UrlParam } from './basic.jsx'
import { ContractCallField, MetaActionsField, PayoutsField, PollOptionsField, ProjectField, VoteField } from './dao.jsx'
import { LotteryMetaField, WinnerSharesField } from './lottery.jsx'
import PaymentField from './PaymentField.jsx'
import { AssetSharesField, ParticipantsField, WinnersField } from './prizes.jsx'

const Selector = (List, placeholder) => ({ p, value, onChange, user }) => (
  <List value={String(value ?? '')} onChange={(id) => onChange(Number(id))} param={p} placeholder={p.hintText || placeholder} user={user} />
)

/** The contract calls it id or projectId, depending on the function. */
export const isProjectParam = (p) => p.name === 'Project Id'

/** Parameters with an editor of their own, by the contract's name for them. */
const BY_NAME = {
  winnerShares: WinnerSharesField,
  ticketPrice: (props) => <NumberParam {...props} fixed suffix="HIVE" />,
  winnerCount: (props) => <NumberParam {...props} decimals={0} />,
  participants: ParticipantsField,
  assetShares: AssetSharesField,
  winners: WinnersField,
  options: PollOptionsField,
  payouts: PayoutsField,
  meta: MetaActionsField,
  choices: VoteField,
}

const BY_TYPE = {
  vscIntent: PaymentField,
  lottery_meta: LotteryMetaField,
  icc: ContractCallField,
  lotteryDropdown: Selector(LotteryDropdown, 'Select an active lottery'),
  escrowDropdown: Selector(EscrowDropdown, 'Select an escrow'),
  address: AddressParam,
  bool: BoolParam,
  url: UrlParam,
  int: (props) => <NumberParam {...props} decimals={0} />,
  number: NumberParam,
}

/** The input for one parameter of a contract function. */
export default function ParamField({ p, ...props }) {
  const Field = isProjectParam(p) ? ProjectField : BY_NAME[p.payloadName] ?? BY_TYPE[p.type] ?? TextParam
  return <Field p={p} label={`${p.name}${p.mandatory || p.displayAsMandatory ? ' *' : ''}`} {...props} />
}
