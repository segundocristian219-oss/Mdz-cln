import yts from 'yt-search'
import fs from 'fs'
import path from 'path'

async function probarApi(url) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(30000)
    })
    const data = await r.json().catch(() => null)
    if (!data) return null
    const dl = data?.result?.download?.url || data?.result?.download || data?.result?.url || data?.download?.url || data?.result?.dl || data?.data?.download?.url || data?.data?.url
    return typeof dl === 'string' && dl.startsWith('http') ? dl : null
  } catch { return null }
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

  if (!query) {
    return conn.sendMessage(chatId, { text: `✳️ Usa:\n.play bad bunny` }, { quoted: m })
  }

  await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } })

  try {
    const res = await yts(query)
    const video = res.videos?.[0]
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados` }, { quoted: m })

    await conn.sendMessage(chatId, { text: `🎶 Descargando *${video.title}*...` }, { quoted: m })

    const enc = encodeURIComponent(video.url)
    // 👇 3 APIs, si la 1 falla, va a la 2 y a la 3
    const apis = isVideo ? [
      `https://api.vreden.my.id/api/ytmp4?url=${enc}`,
      `https://api.davidcyriltech.my.id/download/ytmp4?url=${enc}`,
      `https://api.siputzx.my.id/api/d/ytmp4?url=${enc}`
    ] : [
      `https://api.vreden.my.id/api/ytmp3?url=${enc}`,
      `https://api.davidcyriltech.my.id/download/ytmp3?url=${enc}`,
      `https://api.siputzx.my.id/api/d/ytmp3?url=${enc}`
    ]

    let dlUrl = null
    for (const api of apis) {
      dlUrl = await probarApi(api)
      if (dlUrl) break
    }

    if (!dlUrl) throw new Error('Todas las APIs gratis están caídas, intenta en 1 min')

    const tmp = path.join('./tmp')
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true })
    const file = path.join(tmp, `${Date.now()}.${isVideo ? 'mp4' : 'mp3'}`)

    const dl = await fetch(dlUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (!dl.ok) throw new Error(`HTTP_${dl.status}`)
    fs.writeFileSync(file, Buffer.from(await dl.arrayBuffer()))

    if (isVideo) {
      await conn.sendMessage(chatId, { video: { url: file }, mimetype: 'video/mp4', fileName: `${video.title.slice(0, 60)}.mp4` }, { quoted: m })
    } else {
      await conn.sendMessage(chatId, { audio: { url: file }, mimetype: 'audio/mpeg', ptt: false, fileName: `${video.title.slice(0, 60)}.mp3` }, { quoted: m })
    }

    try { fs.unlinkSync(file) } catch {}

  } catch (e) {
    console.log('PLAY ERROR:', e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ['play <cancion>', 'play2 <cancion>']
handler.tags = ['descargas']
handler.command = ['play', 'play2']
export default handler