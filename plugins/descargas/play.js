import yts from 'yt-search'
import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { pipeline } from 'stream'
import { promisify } from 'util'
const pipe = promisify(pipeline)

const API_BASE = "https://api.orbitxspace.com"
const API_KEY = process.env.API_KEY || "Russellxz"
const API_RESOLVE = `${API_BASE}/youtube/resolve`

function formato(file) {
  try {
    const b = fs.readFileSync(file).slice(0, 12)
    if (b.slice(0, 3).toString() === "ID3") return "mp3"
    if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "mp3"
    if (b.slice(4, 8).toString() === "ftyp") return "m4a"
    if (b.slice(0, 4).toString() === "OggS") return "ogg"
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm"
    return ""
  } catch { return "" }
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

    const candidatos = await orbitxCandidatos(video.url, isVideo)

    const tmp = path.join('./tmp')
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true })
    const raw = path.join(tmp, `${Date.now()}_raw.bin`)

    // 👇 Bajamos con la llave, con stream, que es más rápido que bajar todo en memoria
    let ok = false, ultimo = null
    for (const u of candidatos) {
      try {
        const esApi = u.includes('orbitxspace.com')
        const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0', ...(esApi ? { apikey: API_KEY } : {}) } })
        if (!r.ok) throw new Error(`HTTP_${r.status}`)
        const tipo = r.headers.get('content-type') || ''
        if (/text\/html|application\/json/i.test(tipo)) throw new Error('No es archivo')
        await pipe(r.body, fs.createWriteStream(raw))
        if (fs.statSync(raw).size < 1000) throw new Error('Vacío')
        ok = true
        break
      } catch (e) { ultimo = e; try { fs.unlinkSync(raw) } catch {} }
    }
    if (!ok) throw new Error(`Todos fallaron: ${ultimo?.message}`)

    if (!isVideo) {
      const fmt = formato(raw)
      // 👇 VELOCIDAD: si ya es mp3 o m4a, NO convertimos, lo mandamos así. Eso era lo que tardaba.
      if (fmt === "mp3") {
        const out = path.join(tmp, `${Date.now()}.mp3`)
        fs.renameSync(raw, out)
        await conn.sendMessage(chatId, { audio: { url: out }, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
        try { fs.unlinkSync(out) } catch {}
        return
      }
      if (fmt === "m4a") {
        const out = path.join(tmp, `${Date.now()}.m4a`)
        fs.renameSync(raw, out)
        await conn.sendMessage(chatId, { audio: { url: out }, mimetype: 'audio/mp4', ptt: false, fileName: `${video.title.slice(0, 60)}.m4a` }, { quoted: m })
        try { fs.unlinkSync(out) } catch {}
        return
      }
      // Solo si viene en webm/ogg sí convertimos, que es raro
      const outMp3 = path.join(tmp, `${Date.now()}.mp3`)
      await new Promise((res2, rej) => exec(`ffmpeg -y -i "${raw}" -vn -c:a libmp3lame -b:a 128k -preset ultrafast "${outMp3}"`, (e) => e ? rej(e) : res2()))
      try { fs.unlinkSync(raw) } catch {}
      await conn.sendMessage(chatId, { audio: { url: outMp3 }, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
      try { fs.unlinkSync(outMp3) } catch {}
      return
    }

    const fileMp4 = path.join(tmp, `${Date.now()}.mp4`)
    fs.renameSync(raw, fileMp4)
    await conn.sendMessage(chatId, { video: { url: fileMp4 }, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })
    try { fs.unlinkSync(fileMp4) } catch {}

  } catch (e) {
    console.log('PLAY ERROR:', e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ['play <cancion>', 'play2 <cancion>']
handler.tags = ['descargas']
handler.command = ['play', 'play2']
export default handler