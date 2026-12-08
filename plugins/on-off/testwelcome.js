let handler = async (m, { conn }) => {
  const chatId = m.chat
  let user = `@${m.sender.split('@')[0]}`
  let text = `» POR FIN LLEGAS\n» TEST\n» ${user}\n» lee la descripcion`
  try {
    let res = await fetch("https://files.catbox.moe/7t40rg.jpg")
    let buf = Buffer.from(await res.arrayBuffer())
    await conn.sendMessage(chatId, { image: buf, caption: text, mentions: [m.sender] })
    await conn.sendMessage(chatId, { text: `✅ SI TE LLEGÓ ESTO, EL BOT SÍ PUEDE MANDAR` })
  } catch (e) {
    await conn.sendMessage(chatId, { text: `❌ Foto falló: ${e.message}\nPero el texto sí jala: ${text}`, mentions: [m.sender] })
  }
}
handler.help = ['testwelcome']
handler.tags = ['test']
handler.command = ['testwelcome', 'welcometest']
export default handler