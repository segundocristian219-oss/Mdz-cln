import yts from 'yt-search'

const API_BASE = "https://api.orbitxspace.com"
const API_KEY = process.env.API_KEY || "Russellxz"
const API_RESOLVE = `${API_BASE}/youtube/resolve`

async function orbitxCandidatos(videoUrl, isVideo) {
  const body = isVideo
    ? { url: videoUrl, link: videoUrl, type: 'video', quality: '360' }
    : { url: videoUrl, link: videoUrl, type: 'audio', format: 'mp3' }

  // Timeout más corto, si tarda más de 60s ya no sirve
  const r = await fetch(API_RESOLVE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000)
  })
  const data = await r.json().catch(() => ({}))
  const result = data.result || data.data || data
  if (!data.status && !data.ok && !data.success) throw new Error(data.message || data.error || 'Error orbitx')
  let media = result?.media
  let urls = []
  if (typeof media === 'string') urls = [media]
  else urls = [media?.direct, media?.dl_download, media?.dl_inline, media?.url || media?.download, result?.url || result?.download]
  urls = [...new Set(urls.filter(Boolean).map(u => u.startsWith('/') ? API_BASE + u : u))]
  if (!urls.length) throw new Error('Orbitx no devolvió enlace')
  return { urls, picked: result?.picked || {} }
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

  await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } })
  try {
    const res = await yts(query)
    const video = res.videos?.[0]
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados` }, { quoted: m })

    // 👇 Ya no decimos "Descargando...", eso hacía que se sintiera más lento
    // Mandamos directo, sin esperar a bajar nada
    const { urls } = await orbitxCandidatos(video.url, isVideo)
    const dlUrl = urls[0]

    // 👇 Velocidad: mandamos el link directo, sin bajarlo al servidor, sin ffmpeg, sin tmp
    // WhatsApp lo descarga solo, por eso llega en segundos
    if (isVideo) {
      await conn.sendMessage(chatId, { video: { url: dlUrl }, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })
    } else {
      // Si orbitx da m4a, WhatsApp sí lo reproduce si lo mandamos como audio/mp4
      // Por eso ya no convertimos a mp3, eso era lo que tardaba más
      await conn.sendMessage(chatId, { audio: { url: dlUrl }, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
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