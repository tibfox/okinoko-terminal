import TypewriterText from '../animations/TypewriterText.jsx'

export default function DescriptionBox({ text, onDone }) {
  if (!text) return null
  return (
    <div className="description">
      <TypewriterText text={text} onDone={onDone} />
    </div>
  )
}
