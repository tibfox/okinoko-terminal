/** Column header that sorts. `direction` is 'asc', 'desc' or null when another column sorts. */
export default function SortButton({ label, direction, onClick }) {
  return (
    <button type="button" className="sort-button" aria-pressed={Boolean(direction)} onClick={onClick}>
      {label} <span aria-hidden="true">{direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '-'}</span>
    </button>
  )
}
