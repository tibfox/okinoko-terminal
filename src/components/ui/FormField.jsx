import InfoIcon from './InfoIcon.jsx'

/**
 * Lays out an input with its hint icon and helper text.
 *
 * Pass a function as child to get the label text (with the mandatory mark) for
 * the input; pass plain children when the input brings its own label.
 */
export default function FormField({
  label,
  mandatory = false,
  hintText,
  helperText,
  helperTone = 'dim',
  children,
  style,
}) {
  const labelText = `${label}${mandatory ? ' *' : ''}`
  const hint = (hintText || '').trim()

  return (
    <div className="form-field" style={style}>
      <div className="form-field__row">
        <div className="form-field__input">
          {typeof children === 'function' ? children({ labelText }) : children}
        </div>
        {hint && <InfoIcon tooltip={hint} />}
      </div>
      {helperText && <div className={`form-field__help ${helperTone}`}>{helperText}</div>}
    </div>
  )
}
