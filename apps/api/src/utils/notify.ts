import { PrismaClient } from '@prisma/client'
import { FastifyReply } from 'fastify'

// SSE connection registry: userId -> Set of reply objects
const sseClients = new Map<string, Set<FastifyReply>>()

export function registerSSEClient(userId: string, reply: FastifyReply) {
  if (!sseClients.has(userId)) sseClients.set(userId, new Set())
  sseClients.get(userId)!.add(reply)
}

export function unregisterSSEClient(userId: string, reply: FastifyReply) {
  sseClients.get(userId)?.delete(reply)
}

function pushSSE(userId: string | null, payload: object) {
  const data = `data: ${JSON.stringify(payload)}\n\n`
  if (userId) {
    sseClients.get(userId)?.forEach(r => { try { r.raw.write(data) } catch {} })
  } else {
    // broadcast to all
    sseClients.forEach(clients => clients.forEach(r => { try { r.raw.write(data) } catch {} }))
  }
}

export async function createNotification(
  prisma: PrismaClient,
  opts: {
    userId?: string | null
    type: string
    title: string
    titleBn?: string
    body?: string
    bodyBn?: string
    link?: string
  }
) {
  const notification = await prisma.notification.create({
    data: {
      userId: opts.userId ?? null,
      type: opts.type,
      title: opts.title,
      titleBn: opts.titleBn,
      body: opts.body,
      bodyBn: opts.bodyBn,
    },
  })

  // Push real-time via SSE
  pushSSE(opts.userId ?? null, {
    type: 'notification',
    id: notification.id,
    notificationType: notification.type,
    title: notification.titleBn ?? notification.title,
    body: notification.bodyBn ?? notification.body,
    createdAt: notification.createdAt.toISOString(),
  })

  return notification
}
