/* Presentational pieces shared by the "Your NFTs" and "Your Collections" tabs. */
import NftImage from '../common/NftImage.jsx'
import Button from '../ui/Button.jsx'
import Dropdown from '../ui/Dropdown.jsx'
import { Tabs } from '../ui/Tabs.jsx'

const VIEW_TABS = [
  { id: 'tiles', label: 'Tiles' },
  { id: 'table', label: 'Table' },
]

/** Search, filter switch and view switch above a list. */
export function ListToolbar({ start, search, onSearch, filtersOpen, onToggleFilters, hasFilters, onClearFilters, count, view, onView }) {
  return (
    <div className="flex wrap items-center gap-2">
      {start}
      <input
        type="search"
        className="input grow"
        style={{ flexBasis: '150px', maxWidth: '280px' }}
        aria-label="Search token ID"
        placeholder="Search token ID..."
        value={search}
        onInput={(event) => onSearch(event.target.value)}
      />
      <Button small active={filtersOpen} onClick={onToggleFilters}>Filter{hasFilters ? ' *' : ''}</Button>
      {hasFilters && <Button small variant="quiet" onClick={onClearFilters}>Clear</Button>}
      <span className="ml-auto flex items-center gap-2">
        {count && <span className="dim">{count}</span>}
        <Tabs small tabs={VIEW_TABS} activeTab={view} onChange={onView} />
      </span>
    </div>
  )
}

export const FilterBar = ({ children }) => <div className="filter-bar">{children}</div>

export function FilterSelect({ label, value, onChange, options }) {
  return (
    <div>
      <span className="dim small upper">{label}</span>
      <Dropdown value={value} onChange={onChange} placeholder="All" options={[{ value: '', label: 'All' }, ...options]} />
    </div>
  )
}

/** path: [{ label, onClick }]; the last entry is where we are. */
export function Breadcrumb({ path, end }) {
  const parent = path.at(-2)
  return (
    <nav className="flex wrap items-center gap-2" aria-label="Breadcrumb">
      {parent && <Button small onClick={parent.onClick}>&lt; Back</Button>}
      {path.map(({ label, onClick }, index) => (
        <span key={index}>
          {index > 0 && <span className="dim">/ </span>}
          {onClick && index < path.length - 1 ? (
            <button type="button" className="link-button" onClick={onClick}>{label}</button>
          ) : (
            <span className="bright" aria-current="page">{label}</span>
          )}
        </span>
      ))}
      <span className="ml-auto dim flex items-center gap-2">{end}</span>
    </nav>
  )
}

/** Picture tile for an NFT, a group of NFTs (with `stack` as its size) or a collection. */
export function NftCard({ image, stack, actions, title, note, left, right, flags = [], onClick }) {
  return (
    <div className="nft-card">
      <button type="button" className="nft-card__open" onClick={onClick} title={typeof title === 'string' ? title : undefined}>
        <span className="nft-card__picture">
          <NftImage src={image} mode="tile" />
          {stack != null && <span className="nft-card__stack">x{stack}</span>}
        </span>
        <span className="bright truncate">{title}</span>
        {note && <span className="dim small truncate">{note}</span>}
        <span className="flex between gap-1 small">
          <span>{left}</span>
          <span className="truncate">{right}</span>
        </span>
        {flags.filter(Boolean).map((flag) => <span key={flag} className="accent small">{flag}</span>)}
      </button>
      {actions && <div className="nft-card__actions">{actions}</div>}
    </div>
  )
}

export const CardGrid = ({ children }) => <div className="nft-grid">{children}</div>
