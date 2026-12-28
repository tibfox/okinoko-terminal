// Uploads an image to Ecency image host using the same flow as HiveFlutterKit.
// Token is a base64 JSON of { signed_message, authors, timestamp, signatures[] },
// signed with the POSTING key. The token goes in the URL path, not the body.


import { KeyTypes } from '@aioha/aioha'

async function signMessageWithPosting(messageJson, username, aioha) {
  // 1) The wallet the user is logged in with
  if (aioha?.isLoggedIn?.()) {
    const res = await aioha.signMessage(messageJson, KeyTypes.Posting)
    if (res?.success) return res.result
    throw new Error(res?.error || 'Signing failed')
  }

  // 2) Hive Keychain
  if (typeof window !== 'undefined' && window.hive_keychain) {
    return await new Promise((resolve, reject) => {
      window.hive_keychain.requestSignBuffer(
        username,
        messageJson,
        'Posting', // Posting key
        (resp) => {
          if (resp?.success && resp?.result) resolve(resp.result)
          else reject(new Error(resp?.error || resp?.message || 'Keychain signing failed'))
        }
      )
    })
  }

  throw new Error('No signing provider available (aioha/hive_keychain not found).')
}

export async function uploadImageToHive(file, username, aioha) {
  if (!username) throw new Error('Username missing')
  if (!(file instanceof File)) throw new Error('Invalid file object')

  // Ecency endpoint used by Flutter kit
  const uploadUrlServer = 'https://images.ecency.com/hs'

  // Build message (exactly like Flutter)
  const messageObj = {
    signed_message: { type: 'posting', app: 'okinoko.app' }, // app id is arbitrary
    authors: [username],
    timestamp: Math.floor(Date.now() / 1000),
  }

  // Sign the message with POSTING key
  const signature = await signMessageWithPosting(JSON.stringify(messageObj), username, aioha)
  messageObj.signatures = [signature]

  // Base64-encode message object to token (Unicode safe)
  const token = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(messageObj))))

  // POST to `${server}/${token}` with multipart body containing ONLY the file
  const url = `${uploadUrlServer}/${token}`
  const form = new FormData()
  // Browser will set correct part Content-Type from file.type
  form.append('file', file, file.name)

  const res = await fetch(url, { method: 'POST', body: form })
  const json = await res.json().catch(() => ({}))

  if (!res.ok || !json?.url) {
    throw new Error(`Image upload failed: ${json?.error?.name || JSON.stringify(json) || res.status}`)
  }
  return json.url
}
