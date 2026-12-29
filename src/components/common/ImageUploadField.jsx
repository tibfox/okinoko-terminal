import { useAioha } from '@aioha/react-ui'
import { notify } from '../../lib/dialog.js'
import { useState } from 'react'
import Loading from '../ui/Loading.jsx'
import { playBeep } from '../../lib/beep.js'
import { uploadImageToHive } from '../../lib/uploadImageToHive.js'


export default function ImageUploadField({ paramName, user, params, setParams }) {
  const { aioha } = useAioha()
  const [uploading, setUploading] = useState(false)

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const valid = ['image/png', 'image/jpeg', 'image/gif', 'image/bmp']
    if (!valid.includes(file.type)) {
      notify('Only PNG, JPG, GIF, BMP supported.')
      return
    }

    try {
      setUploading(true)
      playBeep(440, 60, 'triangle')

      const url = await uploadImageToHive(file, user, aioha)
      setParams(prev => ({ ...prev, [paramName]: url }))

      playBeep(880, 80, 'square')
    } catch (err) {
      console.error('Upload error', err)
      notify(err.message || 'Image upload failed')
      playBeep(200, 300, 'sawtooth')
    } finally {
      setUploading(false)
      e.target.value = '' // allow re-selecting same file
    }
  }

  const imageUrl = params[paramName]

  return (
    <div className="col gap-2">
      <input
        type="file"
        accept="image/png, image/jpeg, image/gif, image/bmp"
        disabled={uploading}
        onChange={handleFileChange}
      />
      {uploading && <Loading>Uploading...</Loading>}
      {imageUrl && (
        <a className="line p-1 no-shrink" style={{ maxWidth: '220px' }} href={imageUrl} target="_blank" rel="noopener noreferrer">
          <img src={imageUrl} alt="Preview" style={{ display: 'block', maxWidth: '100%', maxHeight: '180px' }} />
        </a>
      )}
    </div>
  )
}
