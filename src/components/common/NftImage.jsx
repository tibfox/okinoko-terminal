import { useState, useEffect } from 'preact/hooks'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faImage, faSpinner } from '@fortawesome/free-solid-svg-icons'

/**
 * Unified NFT image component with loading/fallback handling.
 *
 * Props:
 *   src          - Direct image URL (highest priority)
 *   contractId   - Contract ID for lookup in nftImageUrls
 *   tokenId      - Token ID for lookup in nftImageUrls / baseUri
 *   nftImageUrls - Map of 'contractId:tokenId' -> image URL
 *   baseUri      - Collection base URI (fallback: baseUri + tokenId)
 *   mode         - 'avatar' | 'tile' | 'large' (default: 'tile')
 */

const avatarSize = '1.6rem'

export default function NftImage({ src: directSrc, contractId, tokenId, nftImageUrls, baseUri, mode = 'tile' }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'ok' | 'fail'

  const src = directSrc
    || (nftImageUrls && contractId && tokenId ? nftImageUrls[`${contractId}:${tokenId}`] : null)
    || (baseUri && tokenId ? `${baseUri}${tokenId}` : null)

  useEffect(() => {
    if (!src) { setStatus('fail'); return }
    setStatus('loading')
    const img = new Image()
    img.onload = () => setStatus('ok')
    img.onerror = () => setStatus('fail')
    img.src = src
    return () => { img.onload = null; img.onerror = null }
  }, [src])

  if (mode === 'avatar') {
    const style = {
      width: avatarSize,
      height: avatarSize,
      maxWidth: 'none',
      borderRadius: '50%',
      objectFit: 'cover',
      flexShrink: 0,
    }
    if (status === 'ok') {
      return <img src={src} alt={tokenId || ''} style={style} />
    }
    return (
      <span style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--raise-soft)', border: '1px solid var(--line)' }}>
        <FontAwesomeIcon icon={faImage} className="dim" />
      </span>
    )
  }

  if (mode === 'large') {
    const containerBase = {
      width: '100%',
      border: '1px solid var(--line)',
      background: 'var(--well)',
    }
    if (status === 'loading') {
      return (
        <div style={{ ...containerBase, height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FontAwesomeIcon icon={faSpinner} spin className="dim" />
        </div>
      )
    }
    if (status === 'ok') {
      return (
        <div style={containerBase}>
          <img src={src} alt={tokenId || ''} className="w-full" style={{ display: 'block' }} />
        </div>
      )
    }
    return (
      <div style={{ ...containerBase, height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <FontAwesomeIcon icon={faImage} className="dim" />
      </div>
    )
  }

  // mode === 'tile' (default)
  if (status === 'loading') return <FontAwesomeIcon icon={faSpinner} spin className="dim" />
  if (status !== 'ok') return <FontAwesomeIcon icon={faImage} className="dim" />
  return <img src={src} alt={tokenId || ''} className="w-full h-full" style={{ objectFit: 'cover' }} />
}
