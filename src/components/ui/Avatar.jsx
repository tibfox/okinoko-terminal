import { useState } from 'preact/hooks'

/** Hive avatar; `username` may carry the "hive:" prefix. Falls back to the initial. */
export default function Avatar({ username, size = 140, link }) {
  const [failed, setFailed] = useState(false)
  const name = (username || '').replace(/^hive:/, '')
  const box = { width: size, height: size }

  const picture =
    name && !failed ? (
      <img
        className="avatar"
        style={box}
        src={`https://images.hive.blog/u/${name}/avatar`}
        alt={`${name} avatar`}
        onError={() => setFailed(true)}
      />
    ) : (
      <span className="avatar avatar--empty" style={{ ...box, fontSize: size * 0.6 }} aria-hidden="true">
        {name.charAt(0).toUpperCase() || '?'}
      </span>
    )

  if (!link) return picture
  return <a href={link} target="_blank" rel="noopener noreferrer">{picture}</a>
}
