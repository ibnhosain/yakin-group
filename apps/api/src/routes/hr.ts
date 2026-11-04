import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../middleware/auth'
import { requirePermission } from '../middleware/rbac'
import { sendSuccess, sendError, sendPaginated } from '../utils/response'
import { writeAuditLog } from '../utils/audit'

export async function hrRoutes(fastify: FastifyInstance): Promise<void> {

  // GET /api/hr/departments
  fastify.get('/departments', { preHandler: [authenticate] },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const depts = await fastify.prisma.department.findMany({ orderBy: { name: 'asc' } })
      return sendSuccess(reply, depts)
    }
  )

  // GET /api/hr/designations
  fastify.get('/designations', { preHandler: [authenticate] },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const desigs = await fastify.prisma.designation.findMany({ orderBy: { name: 'asc' } })
      return sendSuccess(reply, desigs)
    }
  )

  // ─── Leave Types ───────────────────────────────────────────────

  // GET /api/hr/leave-types
  fastify.get('/leave-types', { preHandler: [authenticate] },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const types = await fastify.prisma.leaveType.findMany({ orderBy: { name: 'asc' } })
      return sendSuccess(reply, types)
    }
  )

  // ─── Leave Requests ────────────────────────────────────────────

  // GET /api/hr/leave-requests
  fastify.get('/leave-requests', { preHandler: [authenticate, requirePermission('hr:read')] },
    async (req: FastifyRequest<{ Querystring: { status?: string; employeeId?: string; page?: string; limit?: string } }>, reply: FastifyReply) => {
      const { status, employeeId, page = '1', limit = '20' } = req.query
      const p = parseInt(page); const l = parseInt(limit)
      const where: Record<string, unknown> = {}
      if (status) where.status = status
      if (employeeId) where.employeeId = employeeId

      const [requests, total] = await Promise.all([
        fastify.prisma.leaveRequest.findMany({
          where, skip: (p - 1) * l, take: l,
          orderBy: { createdAt: 'desc' },
          include: {
            employee: { include: { user: { select: { fullName: true, fullNameBn: true } } } },
            leaveType: { select: { name: true, nameBn: true, isPaid: true } },
          },
        }),
        fastify.prisma.leaveRequest.count({ where }),
      ])

      const data = requests.map(r => ({
        id: r.id,
        employeeId: r.employeeId,
        employeeName: r.employee.user.fullNameBn ?? r.employee.user.fullName,
        leaveTypeName: r.leaveType.nameBn ?? r.leaveType.name,
        isPaid: r.leaveType.isPaid,
        fromDate: r.fromDate.toISOString(),
        toDate: r.toDate.toISOString(),
        totalDays: r.totalDays,
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      }))

      return sendPaginated(reply, data, total, p, l)
    }
  )

  // POST /api/hr/leave-requests
  fastify.post('/leave-requests', { preHandler: [authenticate, requirePermission('hr:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const schema = z.object({
        employeeId: z.string().min(1),
        leaveTypeId: z.string().min(1),
        fromDate: z.string(),
        toDate: z.string(),
        reason: z.string().min(3),
      })
      const body = schema.safeParse(req.body)
      if (!body.success) return sendError(reply, body.error.errors[0].message, body.error.errors[0].message, 400)

      const emp = await fastify.prisma.employee.findFirst({ where: { id: body.data.employeeId, deletedAt: null } })
      if (!emp) return sendError(reply, 'Employee not found', 'কর্মী পাওয়া যায়নি', 404)

      const from = new Date(body.data.fromDate)
      const to = new Date(body.data.toDate)
      if (to < from) return sendError(reply, 'toDate must be >= fromDate', 'শেষ তারিখ শুরু তারিখের পরে হতে হবে', 400)

      const totalDays = Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1

      const leave = await fastify.prisma.leaveRequest.create({
        data: {
          employeeId: body.data.employeeId,
          leaveTypeId: body.data.leaveTypeId,
          fromDate: from, toDate: to, totalDays, reason: body.data.reason,
        },
      })

      return sendSuccess(reply, { id: leave.id }, 'Leave request submitted', 'ছুটির আবেদন জমা হয়েছে', 201)
    }
  )

  // PATCH /api/hr/leave-requests/:id — approve or reject
  fastify.patch('/leave-requests/:id', { preHandler: [authenticate, requirePermission('hr:manage')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const schema = z.object({ status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']) })
      const body = schema.safeParse(req.body)
      if (!body.success) return sendError(reply, body.error.errors[0].message, body.error.errors[0].message, 400)

      const leave = await fastify.prisma.leaveRequest.findUnique({ where: { id: req.params.id } })
      if (!leave) return sendError(reply, 'Leave request not found', 'ছুটির আবেদন পাওয়া যায়নি', 404)
      if (leave.status !== 'PENDING') return sendError(reply, 'Only pending requests can be updated', 'শুধু মুলতুবি আবেদন পরিবর্তন করা যাবে', 400)

      await fastify.prisma.leaveRequest.update({ where: { id: leave.id }, data: { status: body.data.status } })
      await writeAuditLog(fastify.prisma, { userId: req.user.sub, action: 'LEAVE_STATUS_CHANGE', tableName: 'leave_requests', recordId: leave.id, newData: body.data, ipAddress: req.ip })

      return sendSuccess(reply, null, 'Leave request updated', 'ছুটির আবেদন আপডেট হয়েছে')
    }
  )

  // ─── Payroll ───────────────────────────────────────────────────

  // GET /api/hr/payroll?month=&year=&status=
  fastify.get('/payroll', { preHandler: [authenticate, requirePermission('hr:read')] },
    async (req: FastifyRequest<{ Querystring: { month?: string; year?: string; status?: string; page?: string; limit?: string } }>, reply: FastifyReply) => {
      const { month, year, status, page = '1', limit = '20' } = req.query
      const p = parseInt(page); const l = parseInt(limit)
      const where: Record<string, unknown> = {}
      if (month) where.month = parseInt(month)
      if (year) where.year = parseInt(year)
      if (status) where.status = status

      const [records, total] = await Promise.all([
        fastify.prisma.payrollRecord.findMany({
          where, skip: (p - 1) * l, take: l,
          orderBy: [{ year: 'desc' }, { month: 'desc' }],
          include: {
            employee: {
              include: {
                user: { select: { fullName: true, fullNameBn: true } },
                department: { select: { nameBn: true, name: true } },
              },
            },
          },
        }),
        fastify.prisma.payrollRecord.count({ where }),
      ])

      const data = records.map(r => ({
        id: r.id,
        employeeId: r.employeeId,
        employeeName: r.employee.user.fullNameBn ?? r.employee.user.fullName,
        department: r.employee.department?.nameBn ?? r.employee.department?.name ?? '—',
        month: r.month, year: r.year,
        basicSalary: r.basicSalary,
        allowances: r.allowances,
        deductions: r.deductions,
        netSalary: r.netSalary,
        status: r.status,
        paidAt: r.paidAt?.toISOString() ?? null,
      }))

      return sendPaginated(reply, data, total, p, l)
    }
  )

  // POST /api/hr/payroll — generate payroll record
  fastify.post('/payroll', { preHandler: [authenticate, requirePermission('hr:manage')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const schema = z.object({
        employeeId: z.string().min(1),
        month: z.number().int().min(1).max(12),
        year: z.number().int().min(2020).max(2100),
        workingDays: z.number().int().min(1),
        presentDays: z.number().int().min(0),
        leaveDays: z.number().int().min(0).default(0),
        allowances: z.number().int().min(0).default(0),
        overtimePay: z.number().int().min(0).default(0),
        deductions: z.number().int().min(0).default(0),
        paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'MOBILE_BANKING']).default('BANK_TRANSFER'),
      })
      const body = schema.safeParse(req.body)
      if (!body.success) return sendError(reply, body.error.errors[0].message, body.error.errors[0].message, 400)

      const emp = await fastify.prisma.employee.findFirst({ where: { id: body.data.employeeId, deletedAt: null } })
      if (!emp) return sendError(reply, 'Employee not found', 'কর্মী পাওয়া যায়নি', 404)

      const existing = await fastify.prisma.payrollRecord.findUnique({
        where: { employeeId_month_year: { employeeId: body.data.employeeId, month: body.data.month, year: body.data.year } },
      })
      if (existing) return sendError(reply, 'Payroll already exists for this month', 'এই মাসের বেতন ইতিমধ্যে তৈরি হয়েছে', 409)

      const { workingDays, presentDays, leaveDays, allowances, overtimePay, deductions } = body.data
      const perDaySalary = Math.round(emp.basicSalary / workingDays)
      const earnedBasic = perDaySalary * presentDays
      const netSalary = earnedBasic + allowances + overtimePay - deductions

      const record = await fastify.prisma.payrollRecord.create({
        data: {
          employeeId: emp.id,
          month: body.data.month,
          year: body.data.year,
          basicSalary: earnedBasic,
          allowances, overtimePay, deductions,
          netSalary: Math.max(0, netSalary),
          workingDays, presentDays, leaveDays,
          paymentMethod: body.data.paymentMethod as never,
          createdById: req.user.sub,
        },
      })

      await writeAuditLog(fastify.prisma, { userId: req.user.sub, action: 'CREATE_PAYROLL', tableName: 'payroll_records', recordId: record.id, newData: body.data, ipAddress: req.ip })
      return sendSuccess(reply, { id: record.id, netSalary: record.netSalary }, 'Payroll created', 'বেতন তৈরি হয়েছে', 201)
    }
  )

  // PATCH /api/hr/payroll/:id/pay — mark payroll as paid
  fastify.patch('/payroll/:id/pay', { preHandler: [authenticate, requirePermission('hr:manage')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const schema = z.object({ referenceNo: z.string().optional() })
      const body = schema.safeParse(req.body)
      if (!body.success) return sendError(reply, body.error.errors[0].message, body.error.errors[0].message, 400)

      const rec = await fastify.prisma.payrollRecord.findUnique({ where: { id: req.params.id } })
      if (!rec) return sendError(reply, 'Record not found', 'বেতন রেকর্ড পাওয়া যায়নি', 404)
      if (rec.status === 'PAID') return sendError(reply, 'Already paid', 'ইতিমধ্যে পরিশোধিত', 400)

      await fastify.prisma.payrollRecord.update({
        where: { id: rec.id },
        data: { status: 'PAID', paidAt: new Date(), referenceNo: body.data.referenceNo },
      })

      await writeAuditLog(fastify.prisma, { userId: req.user.sub, action: 'PAYROLL_PAID', tableName: 'payroll_records', recordId: rec.id, ipAddress: req.ip })
      return sendSuccess(reply, null, 'Payroll marked as paid', 'বেতন পরিশোধ চিহ্নিত হয়েছে')
    }
  )

  // PATCH /api/hr/payroll/:id/cancel
  fastify.patch('/payroll/:id/cancel', { preHandler: [authenticate, requirePermission('hr:manage')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const rec = await fastify.prisma.payrollRecord.findUnique({ where: { id: req.params.id } })
      if (!rec) return sendError(reply, 'Record not found', 'বেতন রেকর্ড পাওয়া যায়নি', 404)
      if (rec.status === 'PAID') return sendError(reply, 'Cannot cancel a paid record', 'পরিশোধিত বেতন বাতিল করা যাবে না', 400)

      await fastify.prisma.payrollRecord.update({ where: { id: rec.id }, data: { status: 'CANCELLED' } })
      return sendSuccess(reply, null, 'Payroll cancelled', 'বেতন বাতিল হয়েছে')
    }
  )
}
