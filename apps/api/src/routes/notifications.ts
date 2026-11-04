import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { authenticate } from '../middleware/auth'
import { sendSuccess, sendPaginated } from '../utils/response'
import { registerSSEClient, unregisterSSEClient } from '../utils/notify'

export async function notificationRoutes(fastify: FastifyInstance): Promise<void> {

  // GET /api/notifications/stream  — SSE real-time stream
  fastify.get('/stream', { preHandler: [authenticate] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user.sub

      reply.raw.setHeader('Content-Type', 'text/event-stream')
      reply.raw.setHeader('Cache-Control', 'no-cache')
      reply.raw.setHeader('Connection', 'keep-alive')
      reply.raw.setHeader('X-Accel-Buffering', 'no')
      reply.raw.flushHeaders()

      // Send initial "connected" event
      reply.raw.write(`data: ${JSON.stringify({ type: 'connected', userId })}\n\n`)

      registerSSEClient(userId, reply)

      // Heartbeat every 30s to keep connection alive
      const heartbeat = setInterval(() => {
        try { reply.raw.write(': heartbeat\n\n') } catch { clearInterval(heartbeat) }
      }, 30_000)

      req.socket.on('close', () => {
        clearInterval(heartbeat)
        unregisterSSEClient(userId, reply)
      })

      // Keep connection open — do not call reply.send()
      await new Promise<void>(resolve => req.socket.once('close', resolve))
    }
  )

  // GET /api/notifications
  fastify.get('/', { preHandler: [authenticate] },
    async (req: FastifyRequest<{ Querystring: { limit?: string; unreadOnly?: string } }>, reply: FastifyReply) => {
      const { limit = '30', unreadOnly } = req.query
      const l = Math.min(parseInt(limit), 100)
      const where: Record<string, unknown> = {
        OR: [{ userId: req.user.sub }, { userId: null }],
      }
      if (unreadOnly === 'true') where.isRead = false

      const [notifications, total] = await Promise.all([
        fastify.prisma.notification.findMany({
          where, take: l,
          orderBy: { createdAt: 'desc' },
        }),
        fastify.prisma.notification.count({ where }),
      ])

      const data = notifications.map(n => ({
        id: n.id, type: n.type, title: n.title, titleBn: n.titleBn,
        body: n.body, bodyBn: n.bodyBn, isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }))

      return sendPaginated(reply, data, total, 1, l)
    }
  )

  // PATCH /api/notifications/:id/read
  fastify.patch('/:id/read', { preHandler: [authenticate] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      await fastify.prisma.notification.updateMany({
        where: { id: req.params.id, OR: [{ userId: req.user.sub }, { userId: null }] },
        data: { isRead: true, readAt: new Date() },
      })
      return sendSuccess(reply, null, 'Marked as read', 'পঠিত চিহ্নিত হয়েছে')
    }
  )

  // PATCH /api/notifications/mark-all-read
  fastify.patch('/mark-all-read', { preHandler: [authenticate] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      await fastify.prisma.notification.updateMany({
        where: { OR: [{ userId: req.user.sub }, { userId: null }], isRead: false },
        data: { isRead: true, readAt: new Date() },
      })
      return sendSuccess(reply, null, 'All marked as read', 'সব বিজ্ঞপ্তি পঠিত হয়েছে')
    }
  )
}
