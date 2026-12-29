export default function Loading({ children = 'Loading...' }) {
  return <p className="dim" role="status">{children} <span className="cursor" /></p>
}
