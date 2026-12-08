import yts from 'yt-search'
import fs from 'fs'
import path from 'path'

let handler = async (m, { conn, args, text, command, usedPrefix }) => {
  const chatId = m.chat || m.key?.remoteJid

  // 👇 Aquí estaba el bug: en tu bot text viene vacío, hay que sacarlo de args / m.text
  let query = (text || '').trim()
  if (!query && args?.length) query = args.join(' ').trim()
  if (!query) {
    let full = m.text || m.body || m.message?.conversation || m.message?.extendedTextMessage?.text || ''
    // Quita .play / .play2 del inicio
    query = String(full).replace(/^\s*[./!#]?play2?\s*/i, '').trim()
  }

  let isVideo = String(command || '').toLowerCase() === 'play2' || /^\s*[./!#]?play2\b/i.test(m.text || m.body || '')

  if (!query) {
    return conn.sendMessage(chatId, { text: `✳️ Usa:\n.play bad bunny\n.play2 bad bunny - para video` }, { quoted: m })
  }

  await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } })

  try {
    const res = await yts(query)
    const video = res.videos?.[0]
    if (!video) return conn.sendMessage(chatId, { text: `❌ Sin resultados para: ${query}` }, { quoted: m })

    await conn.sendMessage(chatId, { text: `🎶 Descargando *${video.title}*...` }, { quoted: m })

    const apiUrl = isVideo
      ? `https://api.vreden.my.id/api/ytmp4?url=${encodeURIComponent(video.url)}`
      : `https://api.vreden.my.id/api/ytmp3?url=${encodeURIComponent(video.url)}`

    const r = await fetch(apiUrl)
    const data = await r.json()
    const dlUrl = data?.result?.download?.url || data?.result?.download || data?.result?.url || data?.download?.url || data?.url

    if (!dlUrl) throw new Error('La API gratis no devolvió enlace, intenta de nuevo')

    const tmp = path.join('./tmp')
    if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true })
    const file = path.join(tmp, `${Date.now()}.${isVideo ? 'mp4' : 'mp3'}`)

    const dl = await fetch(dlUrl)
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