import { FastifyRequest, FastifyReply } from 'fastify'
import { verifyAccessToken, AccessTokenPayload } from '../utils/jwt'

declare module 'fastify' {
  interface FastifyRequest {
    user: AccessTokenPayload
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // Allow token via query param for SSE (EventSource doesn't support custom headers)
  const queryToken = (request.query as Record<string, string>)?.token
  const authHeader = request.headers.authorization
  const token = queryToken ?? (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null)

  if (!token) {
    reply.code(401).send({ success: false, message: 'Unauthorized', messageBn: 'অনুমোদিত নয়' })
    return
  }
  try {
    const payload = verifyAccessToken(token)
    request.user = payload
  } catch {
    reply.code(401).send({ success: false, message: 'Invalid or expired token', messageBn: 'টোকেন অবৈধ বা মেয়াদোত্তীর্ণ' })
  }
}
