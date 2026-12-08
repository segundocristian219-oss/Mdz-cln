let handler = async (m, { conn }) => {}

handler.before = async function (m, { conn }) {
  try {
    // 27 = entró, 28 = salió, 31 = se salió / lo sacaron
    let stub = m.messageStubType
    if (!stub) return true
    if (stub !== 27 && stub !== 28 && stub !== 31) return true

    const chatId = m.chat || m.key?.remoteJid
    if (!chatId?.endsWith('@g.us')) return true

    console.log('[WELCOME STUB] evento:', stub, 'en', chatId)

    let jid = m.messageStubParameters?.[0] || m.participant || m.key?.participant
    if (!jid) return true

    let meta = await conn.groupMetadata(chatId).catch(() => null)
    let groupName = meta?.subject || "Grupo"
    let user = `@${jid.split('@')[0]}`

    let text = stub === 27
      ? `» POR FIN LLEGAS\n» ${groupName}\n» ${user}\n» lee la descripcion\n\n» Siéntete como en tu casa`
      : `*——————————————*\n*${user}*\n*TU AUSENCIA FUE COMO UN QLO*\n*CON OLOR A MRD* 😈\n*——————————————*`

    try {
      let res = await fetch("https://files.catbox.moe/7t40rg.jpg")
      let buf = Buffer.from(await res.arrayBuffer())
      await conn.sendMessage(chatId, { image: buf, caption: text, mentions: [jid] })
    } catch {
      await conn.sendMessage(chatId, { text, mentions: [jid] })
    }
  } catch (e) {
    console.log('[WELCOME STUB ERROR]', e.message)
  }
  return true
}

export default handler