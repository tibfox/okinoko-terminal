import Avatar from '../ui/Avatar.jsx'
import PollPie from './PollPie.jsx'
import { PIE_COLORS } from './daoHelpers.js'

/** Shared parts of the DAO, proposal and lottery detail popups. */
export function DetailView({ children }) {
  return (
    <div className="detail">
      <div className="detail__body">{children}</div>
    </div>
  )
}

export function DetailHead({ title, description, account, children }) {
  const name = String(account || '').replace(/^hive:/i, '')
  const profile = name ? `https://ecency.com/@${name}` : undefined
  return (
    <header className="detail__head">
      <div className="detail__intro">
        <h2 className="detail__title">{title}</h2>
        {description && <p className="detail__text">{description}</p>}
        <div className="detail__actions">{children}</div>
      </div>
      <Person account={account} link={profile} name={name || 'unknown'} />
    </header>
  )
}

/** Avatar with name, plus whatever belongs to that person (a rank, a prize). */
export function Person({ account, link, name, heading, children, size = 96 }) {
  return (
    <div className="person">
      {heading && <span className="dim upper">{heading}</span>}
      <Avatar username={account} size={size} link={link} />
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer">@{name}</a>
      ) : (
        <span>{name}</span>
      )}
      {children}
    </div>
  )
}

export function DetailColumns({ children }) {
  return <div className="detail__columns">{children}</div>
}

/** rows: [label, value] pairs; falsy rows are skipped. */
export function Facts({ rows }) {
  return (
    <table className="kv">
      <tbody>
        {rows.filter(Boolean).map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** parts: { label, percent, note } */
export function PieWithLegend({ parts, size = 150 }) {
  return (
    <div className="pie">
      <PollPie parts={parts} size={size} />
      <ul className="pie__legend">
        {parts.map((part, index) => (
          <li key={part.label}>
            <span className="pie__key" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
            {part.label}: {part.percent.toFixed(1)}%{part.note ? ` (${part.note})` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A share reached against the share required. */
export function PieStat({ label, current, required, note }) {
  return (
    <div className="pie-stat">
      <PollPie size={110} parts={[{ percent: Math.min(100, current) }]} />
      <div>
        <div className="bright upper">{label}</div>
        <div>{current}% / {required}%</div>
        <div className="dim">{note}</div>
      </div>
    </div>
  )
}
