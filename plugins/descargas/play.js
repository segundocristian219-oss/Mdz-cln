import yts from 'yt-search'
import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'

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

function aMp3(inFile, outFile) {
  return new Promise((res, rej) => {
    exec(`ffmpeg -y -i "${inFile}" -vn -c:a libmp3lame -b:a 128k "${outFile}"`, (e) => e ? rej(e) : res())
  })
}

function absolutizar(u) {
  if (!u || typeof u !== "string") return ""
  return u.startsWith("/") ? API_BASE + u : u
}

// 👇 Ahora devolvemos TODOS los enlaces, no solo el primero
async function orbitxCandidatos(videoUrl, isVideo) {
  const body = isVideo
    ? { url: videoUrl, link: videoUrl, type: 'video', quality: '360' }
    : { url: videoUrl, link: videoUrl, type: 'audio', format: 'mp3' }
  const r = await fetch(API_RESOLVE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000)
  })
  const data = await r.json().catch(() => ({}))
  const result = data.result || data.data || data
  if (!data.status && !data.ok && !data.success) throw new Error(data.message || data.error || 'Error orbitx')
  let media = result?.media
  let urls = []
  if (typeof media === 'string') urls = [media]
  else urls = [media?.direct, media?.dl_download, media?.dl_inline, media?.url || media?.download, result?.url || result?.download]
  urls = [...new Set(urls.filter(Boolean).map(absolutizar))]
  if (!urls.length) throw new Error('Orbitx no devolvió enlace')
  console.log('[ORBITX] candidatos:', urls)
  return urls
}

async function bajarUno(url, file) {
  const esApi = url.includes('orbitxspace.com')
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36', ...(esApi ? { apikey: API_KEY } : {}) },
    redirect: 'follow'
  })
  if (!r.ok) throw new Error(`HTTP_${r.status}`)
  const tipo = r.headers.get('content-type') || ''
  // Si es HTML o JSON es error, no archivo
  if (/text\/html|application\/json/i.test(tipo)) throw new Error(`No es archivo (${tipo})`)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 1000) throw new Error(`Vacío (${buf.length} bytes)`)
  fs.writeFileSync(file, buf)
  return file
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
    await conn.sendMessage(chatId, { text: `🎶 Descargando *${video.title}*...` }, { quoted: m })

    const candidatos = await orbitxCandidatos(video.url, isVideo)

    const tmp = path.join('./tmp')
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true })
    const raw = path.join(tmp, `${Date.now()}_raw.bin`)

    // 👇 Probamos todos los enlaces hasta que uno sí baje bien
    let ok = false, ultimoError = null
    for (const u of candidatos) {
      try {
        await bajarUno(u, raw)
        ok = true
        console.log('[PLAY] bajó con:', u)
        break
      } catch (e) {
        console.log('[PLAY] falló enlace:', u, e.message)
        ultimoError = e
        try { fs.unlinkSync(raw) } catch {}
      }
    }
    if (!ok) throw new Error(`Todos los enlaces fallaron: ${ultimoError?.message}`)

    if (!isVideo) {
      const fmt = formato(raw)
      console.log('[PLAY] formato real:', fmt)
      const outMp3 = path.join(tmp, `${Date.now()}.mp3`)
      if (fmt === "mp3") {
        fs.renameSync(raw, outMp3)
      } else {
        try {
          await aMp3(raw, outMp3)
          try { fs.unlinkSync(raw) } catch {}
        } catch {
          await conn.sendMessage(chatId, { document: { url: raw }, mimetype: fmt === "m4a" ? "audio/mp4" : "audio/mpeg", fileName: `${video.title.slice(0, 60)}.${fmt || 'm4a'}` }, { quoted: m })
          return
        }
      }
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