import { useMemo } from 'preact/hooks'
import { gql, useQuery } from '@urql/preact'
import { isTrue } from '../../lib/call/fields.js'

const DAO_PROJECTS_QUERY = gql`
  query DaoProjects {
    projects: okinoko_dao_project_overview(order_by: { project_id: asc }) {
      project_id
      name
      description
      proposal_cost
      funds_asset
      proposals_members_only
      member
      active
      created_by
    }
    treasury: okinoko_dao_treasury_movements {
      project_id
      amount
      asset
      direction
    }
  }
`

const roleOf = (project) => {
  if (project.isMember) return 'Member'
  if (project.isCreator) return 'Creator'
  return project.isPublic ? 'Public' : null
}

/** One row per DAO the account may use, from the view's one row per member. */
export function accessibleProjects(data, account) {
  const projects = new Map()
  for (const row of data?.projects ?? []) {
    const id = Number(row.project_id)
    if (!projects.has(id)) {
      projects.set(id, {
        id,
        name: row.name || `DAO #${id}`,
        description: row.description,
        owner: row.created_by,
        asset: (row.funds_asset || 'HIVE').toUpperCase(),
        proposalCost: Number(row.proposal_cost) || 0,
        isCreator: row.created_by === account,
        isPublic: row.proposals_members_only === false,
        isMember: false,
        memberCount: 0,
      })
    }
    // Members who never left may have no flag at all.
    if (!row.member || !isTrue(row.active ?? true)) continue
    const project = projects.get(id)
    project.memberCount += 1
    project.isMember ||= row.member === account
  }

  const treasuries = new Map()
  for (const { project_id: id, asset, amount, direction } of data?.treasury ?? []) {
    const treasury = treasuries.get(Number(id)) ?? {}
    const key = (asset || 'HIVE').toUpperCase()
    treasury[key] = (treasury[key] ?? 0) + (direction === 'out' ? -1 : 1) * (Number(amount) || 0)
    treasuries.set(Number(id), treasury)
  }

  return [...projects.values()]
    .filter((project) => roleOf(project))
    .map((project) => ({ ...project, role: roleOf(project), treasury: Object.entries(treasuries.get(project.id) ?? {}) }))
}

export default function useDaoProjects(isEnabled, user) {
  const [{ data }] = useQuery({ query: DAO_PROJECTS_QUERY, pause: !isEnabled, requestPolicy: 'network-only' })
  return useMemo(
    () => (user ? accessibleProjects(data, `hive:${user.replace(/^hive:/, '')}`.toLowerCase()) : []),
    [data, user],
  )
}
