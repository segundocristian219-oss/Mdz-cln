import yts from 'yt-search'

const API_BASE = "https://api.orbitxspace.com"
const API_KEY = process.env.API_KEY || "TU_LLAVE_AQUI"
const API_RESOLVE = `${API_BASE}/youtube/resolve`

// Cache para no volver a buscar lo mismo, eso también quita 2-3 seg
const cacheBusqueda = new Map()

function formato(buf) {
  if (!buf?.length) return ""
  if (buf.slice(0, 3).toString() === "ID3") return "mp3"
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return "mp3"
  if (buf.slice(4, 8).toString() === "ftyp") return "m4a"
  if (buf.slice(0, 4).toString() === "OggS") return "ogg"
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "webm"
  return ""
}

async function orbitxCandidatos(videoUrl, isVideo) {
  const body = isVideo
    ? { url: videoUrl, link: videoUrl, type: 'video', quality: '360' }
    : { url: videoUrl, link: videoUrl, type: 'audio', format: 'mp3' }
  const r = await fetch(API_RESOLVE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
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
  return urls
}

// 👇 VELOCIDAD: baja todos los enlaces a la vez, gana el primero que termine, no uno por uno
async function bajarRapido(urls) {
  const intentos = urls.map(async (u) => {
    const esApi = u.includes('orbitxspace.com')
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0', ...(esApi ? { apikey: API_KEY } : {}) } })
    if (!r.ok) throw new Error(`HTTP_${r.status}`)
    const tipo = r.headers.get('content-type') || ''
    if (/text\/html|application\/json/i.test(tipo)) throw new Error('No es archivo')
    const buf = Buffer.from(await r.arrayBuffer())
    if (buf.length < 1000) throw new Error('Vacío')
    return buf
  })
  // Promise.any = el primero bueno gana, los demás se ignoran
  return Promise.any(intentos)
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
    // 👇 Cache: si ya buscaste esa canción hace poco, no vuelve a buscar
    let video
    const keyCache = query.toLowerCase()
    if (cacheBusqueda.has(keyCache)) {
      video = cacheBusqueda.get(keyCache)
    } else {
      const res = await yts(query)
      video = res.videos?.[0]
      if (video) cacheBusqueda.set(keyCache, video)
    }
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados` }, { quoted: m })

    const candidatos = await orbitxCandidatos(video.url, isVideo)

    // 👇 Sin disco, sin tmp, sin ffmpeg: baja en memoria y manda el Buffer directo
    const buf = await bajarRapido(candidatos)

    if (!isVideo) {
      const fmt = formato(buf)
      if (fmt === "m4a") {
        await conn.sendMessage(chatId, { audio: buf, mimetype: 'audio/mp4', ptt: false, fileName: `${video.title.slice(0, 60)}.m4a` }, { quoted: m })
        return
      }
      // Si es mp3 o lo que sea, lo mandamos como mp3, WhatsApp lo acepta si el buffer está completo
      await conn.sendMessage(chatId, { audio: buf, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
      return
    }

    await conn.sendMessage(chatId, { video: buf, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })

  } catch (e) {
    console.log('PLAY ERROR:', e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ['play <cancion>', 'play2 <cancion>']
handler.tags = ['descargas']
handler.command = ['play', 'play2']
export default handler