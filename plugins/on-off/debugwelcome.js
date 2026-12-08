let handler = async (m, { conn }) => {}

handler.before = async function (m, { conn }) {
  console.log('[DEBUG] llegó mensaje | chat:', m.chat, '| stub:', m.messageStubType, '| params:', m.messageStubParameters, '| texto:', m.text?.slice(0, 30))
  return true
}
export default handler