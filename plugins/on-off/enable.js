const BOT_NAME = "HRZ Bot"

let handler = async (m, { conn, command, args, isOwner, isAdmin }) => {
  const chatId = m.chat || m.key?.remoteJid
  const sender = m.sender || m.key?.participant || m.key?.remoteJid || ""

  const reply = async (text) => {
    try {
      await conn.sendMessage(chatId, { text }, { quoted: m })
    } catch {
      await conn.sendMessage(chatId, { text })
    }
  }

  // Si no hay args, no nos quedamos callados, explicamos cómo usarlo
  if (!args[0]) {
    return reply(`⚠️ ${BOT_NAME}\n\nUsa:\n.on <comando>\n.off <comando>\n\nEjemplo:\n.on welcome\n.off welcome\n.on antilink\n.on antidelete`)
  }

  // Creamos el chat si no existe, para no caernos
  if (!global.db) global.db = { data: { chats: {}, settings: {} } }
  if (!global.db.data.chats) global.db.data.chats = {}
  if (!global.db.data.settings) global.db.data.settings = {}
  if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = {}
  if (!global.db.data.settings[conn.user?.jid]) global.db.data.settings[conn.user.jid] = {}

  let chat = global.db.data.chats[chatId]
  let bot = global.db.data.settings[conn.user.jid]

  let type = args[0].toLowerCase()
  let isEnable = command === 'on'
  let isAll = false

  // Si el loader no nos pasa isAdmin/isOwner, los calculamos nosotros
  if (isAdmin === undefined || isOwner === undefined) {
    try {
      let owners = global.owner || []
      isOwner = owners.some(o => {
        let num = typeof o === "string" ? o : o[0]
        return sender.includes(String(num))
      })
      if (chatId.endsWith("@g.us")) {
        let meta = await conn.groupMetadata(chatId)
        let p = meta.participants.find(p => p.id === sender)
        isAdmin = p?.admin === "admin" || p?.admin === "superadmin" || isOwner
      } else {
        isAdmin = isOwner
      }
    } catch {
      isAdmin = true
      isOwner = true
    }
  }

  const needAdmin = async () => {
    if (!isAdmin && !isOwner) {
      await reply(`❌ ${BOT_NAME} - Solo admins pueden usar esto.`)
      return false
    }
    return true
  }
  const needOwner = async () => {
    if (!isOwner) {
      await reply(`❌ ${BOT_NAME} - Solo el dueño puede usar esto.`)
      return false
    }
    return true
  }

  let current
  switch (type) {
    case 'welcome':
    case 'bv':
    case 'bienvenida':
      if (!(await needAdmin())) return
      current = chat.welcome
      if (current === isEnable) return reply(`ℹ️ *welcome* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.welcome = isEnable
      break

    case 'antiprivado':
    case 'antipriv':
    case 'antiprivate':
      isAll = true
      if (!(await needOwner())) return
      current = bot.antiPrivate
      if (current === isEnable) return reply(`ℹ️ *antiprivado* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      bot.antiPrivate = isEnable
      break

    case 'autoaceptar':
    case 'aceptarauto':
      if (!(await needAdmin())) return
      current = chat.autoAceptar
      if (current === isEnable) return reply(`ℹ️ *autoaceptar* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.autoAceptar = isEnable
      break

    case 'autoaceptar':
    case 'autorechazar':
    case 'rechazarauto':
      if (!(await needAdmin())) return
      current = chat.autoRechazar
      if (current === isEnable) return reply(`ℹ️ *autorechazar* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.autoRechazar = isEnable
      break

    case 'autoresponder2':
    case 'ar2':
    case 'autorespond2':
      if (!(await needAdmin())) return
      current = chat.autoresponder2
      if (current === isEnable) return reply(`ℹ️ *autoresponder2* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.autoresponder2 = isEnable
      break

    case 'autoresponder':
    case 'autorespond':
      if (!(await needAdmin())) return
      current = chat.autoresponder
      if (current === isEnable) return reply(`ℹ️ *autoresponder* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.autoresponder = isEnable
      break

    case 'modoadmin':
    case 'soloadmin':
      if (!(await needAdmin())) return
      current = chat.modoadmin
      if (current === isEnable) return reply(`ℹ️ *modoadmin* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.modoadmin = isEnable
      break

    case 'nsfw':
    case 'nsfwhot':
    case 'nsfwhorny':
      if (!(await needAdmin())) return
      current = chat.nsfw
      if (current === isEnable) return reply(`ℹ️ *nsfw* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.nsfw = isEnable
      break

    case 'antidelete':
    case 'antieliminar':
    case 'delete':
      if (!(await needAdmin())) return
      current = chat.delete
      if (current === isEnable) return reply(`ℹ️ *antidelete* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.delete = isEnable
      break

    case 'antilink':
      if (!(await needAdmin())) return
      current = chat.antiLink
      if (current === isEnable) return reply(`ℹ️ *antilink* ya estaba ${isEnable ? 'activado' : 'desactivado'}`)
      chat.antiLink = isEnable
      break

    default:
      return reply(`❌ ${BOT_NAME} - Comando no válido: *${type}*\n\nPrueba:\n.on welcome\n.on antilink\n.on antidelete`)
  }

  await reply(`✅ ${BOT_NAME} - La función *${type}* se ${isEnable ? 'activó' : 'desactivó'} ${isAll ? 'para el bot' : 'en este chat'}`)
}

handler.help = ['on <comando>', 'off <comando>']
handler.tags = ['nable']
handler.command = ['on', 'off']
export default handler