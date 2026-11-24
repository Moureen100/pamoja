import { api } from './api.js'

// Opens (or creates) a private conversation with someone, returns its id.
export async function startConversation(userId) {
  const c = await api.post(`/dm/with/${userId}`)
  return c.id
}
