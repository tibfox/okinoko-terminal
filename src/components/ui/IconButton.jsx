import Button from './Button.jsx'

/** Square button for a single icon. Always pass `title`, it is also the accessible name. */
export default function IconButton({ className = '', title, ...props }) {
  return <Button className={`btn--icon ${className}`} title={title} aria-label={title} {...props} />
}
