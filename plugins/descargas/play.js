import yts from 'yt-search'

const API_BASE = "https://api.orbitxspace.com"
const API_KEY = process.env.API_KEY || "Russellxz"

const cacheBusqueda = new Map()

// 👇 COBALT: rápido, no espera a que se prepare el archivo
async function cobalt(videoUrl, isVideo) {
  const r = await fetch('https://co.wuk.sh/api/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      url: videoUrl,
      vCodec: 'h264',
      vQuality: '360',
      aFormat: 'mp3',
      isAudioOnly: !isVideo,
      filenameStyle: 'basic'
    }),
    signal: AbortSignal.timeout(30000)
  })
  const data = await r.json().catch(() => ({}))
  if (!data.url) throw new Error('Cobalt sin link')
  return data.url
}

async function orbitx(videoUrl, isVideo) {
  const body = isVideo
    ? { url: videoUrl, link: videoUrl, type: 'video', quality: '360' }
    : { url: videoUrl, link: videoUrl, type: 'audio', format: 'mp3' }
  const r = await fetch(`${API_BASE}/youtube/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
  })
  const data = await r.json().catch(() => ({}))
  const result = data.result || data.data || data
  let media = result?.media
  let urls = []
  if (typeof media === 'string') urls = [media]
  else urls = [media?.direct, media?.dl_download, media?.dl_inline, media?.url || media?.download, result?.url || result?.download]
  urls = [...new Set(urls.filter(Boolean).map(u => u.startsWith('/') ? API_BASE + u : u))]
  if (!urls.length) throw new Error('Orbitx sin link')
  return urls[0]
}

let handler = async (m, { conn, args, text, command }) => {
  const chatId = m.chat || m.key?.remoteJid
  let query = (text || '').trim()
  if (!query && args?.length) query = args.join(' ').trim()
  if (!query) {
    let full = m.text || m.body || m.message?.conversation || m.message?.extendedTextMessage?.text || ''
    query = String(full).replace(/^\s*[./!#]?play2?\s*/i, '').trim()
  }
  let isVideo = String(command || '').toLowerCase() === 'play2' || /^\s*[./!#]?play2\b/i.test(m.text || m.body || '')
  if (!query) return conn.sendMessage(chatId, { text: `✳️ Usa:\n.play bad bunny` }, { quoted: m })

  const inicio = Date.now()
  await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } })
  try {
    let video
    const keyCache = query.toLowerCase()
    if (cacheBusqueda.has(keyCache)) video = cacheBusqueda.get(keyCache)
    else {
      const res = await yts(query)
      video = res.videos?.[0]
      if (video) cacheBusqueda.set(keyCache, video)
    }
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados` }, { quoted: m })

    // 👇 1. Intenta Cobalt primero, que es rápido
    let dlUrl = null
    try {
      dlUrl = await cobalt(video.url, isVideo)
      console.log('[PLAY] cobalt rápido:', Date.now() - inicio, 'ms')
    } catch (e) {
      console.log('[PLAY] cobalt falló, usando orbitx lento:', e.message)
      dlUrl = await orbitx(video.url, isVideo)
    }

    // 👇 2. Baja y manda en memoria, sin disco, sin ffmpeg
    const r = await fetch(dlUrl, { headers: { 'User-Agent': 'Mozilla/5.0', ...(dlUrl.includes('orbitxspace') ? { apikey: API_KEY } : {}) } })
    if (!r.ok) throw new Error(`HTTP_${r.status}`)
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 1000) throw new Error('Descarga vacía')

    console.log('[PLAY] total:', Date.now() - inicio, 'ms, tamaño:', buf.length)

    if (isVideo) {
      await conn.sendMessage(chatId, { video: buf, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })
    } else {
      await conn.sendMessage(chatId, { audio: buf, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
    }

  } catch (e) {
    console.log('PLAY ERROR:', e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ['play <cancion>', 'play2 <cancion>']
handler.tags = ['descargas']
handler.command = ['play', 'play2']
export default handler