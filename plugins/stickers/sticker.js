const BOT_NAME = "HRZ Bot"

let sharp = null
try { sharp = (await import('sharp')).default } catch (e) { console.log("SHARP no instalado:", e.message) }

let handler = async (m, { conn }) => {
  const chatId = m.chat || m.key?.remoteJid
  try { await conn.sendMessage(chatId, { react: { text: "⏳", key: m.key } }) } catch {}

  let q = m.quoted || m
  if (!q || (q.mtype !== 'imageMessage' && q.mtype !== 'videoMessage')) {
    if (m.mtype === 'imageMessage' || m.mtype === 'videoMessage') q = m
    else return conn.sendMessage(chatId, { text: "⚠️ *Responde a una imagen o video para crear un sticker*" }, { quoted: m })
  }

  try {
    let media = null
    if (typeof q.download === 'function') {
      try { media = await q.download() } catch {}
    }
    if (!media || !media.length) {
      return conn.sendMessage(chatId, { text: `❌ No pude bajar la imagen.` }, { quoted: m })
    }

    let stickerBuffer = media

    // 👇 AQUÍ ESTÁ LA CLAVE: convertir jpg/png a webp 512x512
    if (sharp) {
      try {
        stickerBuffer = await sharp(media)
          .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .webp({ quality: 80 })
          .toBuffer()
        console.log("STICKER convertido a webp, tamaño:", stickerBuffer.length)
      } catch (e) {
        console.log("SHARP falló:", e.message)
      }
    } else {
      console.log("STICKER sin sharp, va a salir gris")
    }

    await conn.sendMessage(chatId, { sticker: stickerBuffer }, { quoted: m })
    try { await conn.sendMessage(chatId, { react: { text: "✅", key: m.key } }) } catch {}

  } catch (e) {
    console.log("STICKER ERROR:", e)
    await conn.sendMessage(chatId, { text: `❌ Error: ${e.message}` }, { quoted: m })
  }
}

handler.help = ["s"]
handler.tags = ["stickers"]
handler.command = ["s", "sticker", "stiker"]
export default handler