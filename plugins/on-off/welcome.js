const WELCOME_IMG = "https://files.catbox.moe/7t40rg.jpg"

conn.ev.on('group-participants.update', async (update) => {
  try {
    const chatId = update.id
    const action = update.action
    if (action !== 'add' && action !== 'remove' && action !== 'leave') return

    if (!global.db) global.db = { data: { chats: {} } }
    if (!global.db.data.chats) global.db.data.chats = {}
    if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = { welcome: true }
    let chat = global.db.data.chats[chatId]
    if (chat.welcome === false) return

    let meta = await conn.groupMetadata(chatId).catch(() => null)
    let groupName = meta?.subject || "Grupo"

    let fixedBuffer = null
    try {
      let res = await fetch(WELCOME_IMG)
      fixedBuffer = Buffer.from(await res.arrayBuffer())
    } catch (e) {
      console.log("Foto fija falló:", e.message)
    }

    for (let jid of update.participants) {
      let user = `@${jid.split('@')[0]}`
      let text = action === 'add'
        ? `» POR FIN LLEGAS\n» ${groupName}\n» ${user}\n» lee la descripcion\n\n» Siéntete como en tu casa`
        : `*——————————————*\n*${user}*\n*TU AUSENCIA FUE COMO UN QLO*\n*CON OLOR A MRD* 😈\n*——————————————*`

      if (fixedBuffer) {
        await conn.sendMessage(chatId, {
          image: fixedBuffer,
          caption: text,
          mentions: [jid]
        })
      } else {
        await conn.sendMessage(chatId, { text, mentions: [jid] })
      }
    }
  } catch (e) {
    console.log("WELCOME INDEX ERROR:", e.message)
  }
})