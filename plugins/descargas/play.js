import yts from 'yt-search'
import fs from 'fs'
import path from 'path'

// API de orbitx - la llave va en Variables, no aquí
const API_BASE = (process.env.API_BASE || "https://api.orbitxspace.com").replace(/\/+$/, "")
const API_KEY = process.env.API_KEY || "Russellxz"
const API_RESOLVE = `${API_BASE}/youtube/resolve`

async function orbitx(videoUrl, isVideo, quality) {
  const body = isVideo
    ? { url: videoUrl, type: 'video', quality: quality || '360' }
    : { url: videoUrl, type: 'audio', format: 'mp3' }

  const r = await fetch(API_RESOLVE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    signal: AbortSignal.timeout(120000)
  })
  const data = await r.json()
  const result = data.result || data.data || data
  if (!data.status && !data.ok && !data.success) throw new Error(data.message || 'Error orbitx')
  let media = result?.media
  let url = typeof media === 'string' ? media : (media?.direct || media?.dl_download || media?.dl_inline || result?.url || result?.download || '')
  if (url?.startsWith('/')) url = API_BASE + url
  if (!url) throw new Error('Orbitx no devolvió enlace')
  return url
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

  if (!API_KEY) {
    return conn.sendMessage(chatId, { text: `❌ Te falta poner tu API_KEY de orbitx en Variables.\n\nPon:\nAPI_BASE = https://api.orbitxspace.com\nAPI_KEY = la que viene en tu código original` }, { quoted: m })
  }

  await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } })

  try {
    const res = await yts(query)
    const video = res.videos?.[0]
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados` }, { quoted: m })

    await conn.sendMessage(chatId, { text: `🎶 Descargando *${video.title}*...` }, { quoted: m })

    // 1. Orbitx primero
    let dlUrl = await orbitx(video.url, isVideo)

    const tmp = path.join('./tmp')
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true })
    const file = path.join(tmp, `${Date.now()}.${isVideo ? 'mp4' : 'mp3'}`)

    const dl = await fetch(dlUrl, { headers: { 'User-Agent': 'Mozilla/5.0', apikey: API_KEY } })
    if (!dl.ok) throw new Error(`HTTP_${dl.status}`)
    fs.writeFileSync(file, Buffer.from(await dl.arrayBuffer()))

    if (isVideo) {
      await conn.sendMessage(chatId, { video: { url: file }, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })
    } else {
      await conn.sendMessage(chatId, { audio: { url: file }, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
    }

    try { fs.unlinkSync(file) } catch {}

  } catch (e) {
    console.log('PLAY ORBITX ERROR:', e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ['play <cancion>', 'play2 <cancion>']
handler.tags = ['descargas']
handler.command = ['play', 'play2']
export default handler