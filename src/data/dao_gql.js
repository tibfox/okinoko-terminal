import { gql } from '@urql/preact'

/** Everything about the DAOs of one contract. Numbers repeat between contracts, so each part is filtered. */
export const DAOS_QUERY = gql`
  query Daos($contract: String!) {
    projects: okinoko_dao_project_created_events(
      where: { indexer_contract_id: { _eq: $contract } }
      order_by: { project_id: desc }
    ) {
      project_id
      name
      description
      url
      created_by
      funds_asset
      voting_system
      threshold_percent
      quorum_percent
      proposal_duration_hours
      execution_delay_hours
      leave_cooldown_hours
      proposal_cost
      stake_min_amount
      proposals_members_only
    }
    changes: okinoko_dao_proposal_meta_events(
      where: { indexer_contract_id: { _eq: $contract } }
      order_by: { indexer_block_height: asc }
    ) {
      project_id
      field
      new_value
    }
    members: okinoko_dao_membership_latest(where: { indexer_contract_id: { _eq: $contract } }) {
      project_id
      member
      active
    }
    stakes: okinoko_dao_stake_balances(where: { indexer_contract_id: { _eq: $contract } }) {
      project_id
      account
      stake_amount
    }
    treasury: okinoko_dao_treasury_movements(where: { indexer_contract_id: { _eq: $contract } }) {
      project_id
      amount
      asset
      direction
      stake_related
    }
    proposals: okinoko_dao_proposal_overview(where: { indexer_contract_id: { _eq: $contract } }) {
      proposal_id
      project_id
      name
      description
      metadata
      url
      options
      payouts
      outcome_meta
      duration_hours
      is_poll
      created_by
      state
    }
    proposalsCreated: okinoko_dao_proposal_created_events(where: { indexer_contract_id: { _eq: $contract } }) {
      proposal_id
      indexer_ts
    }
    votes: okinoko_dao_votes_view(where: { indexer_contract_id: { _eq: $contract } }) {
      proposal_id
      voter
      weight
      choices
    }
  }
`
