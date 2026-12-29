/**
 * @param {Array<{ label: any, style?: object } | string>} headers
 * @param {Array<{ key: string, onClick?: Function, selected?: boolean, cells: Array<{ content: any, style?: object, colSpan?: number } | any> }>} rows
 */
export default function DataTable({ headers = [], rows = [], style }) {
  return (
    <div className="table-wrap" style={style}>
      <table className="table">
        <thead>
          <tr>
            {headers.map((header, i) => {
              const { label, style: cellStyle } = typeof header === 'string' ? { label: header } : header
              return <th key={i} style={cellStyle}>{label}</th>
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              onClick={row.onClick}
              tabIndex={row.onClick ? 0 : undefined}
              onKeyDown={row.onClick && ((event) => event.key === 'Enter' && event.target === event.currentTarget && row.onClick())}
              className={[row.onClick && 'is-clickable', row.selected && 'is-selected'].filter(Boolean).join(' ')}>
              {row.cells.map((cell, i) => {
                const isDetailed = cell != null && typeof cell === 'object' && 'content' in cell
                return (
                  <td key={i} style={isDetailed ? cell.style : undefined} colSpan={isDetailed ? cell.colSpan : undefined}>
                    {isDetailed ? cell.content : cell}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
