import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../middleware/auth'
import { requirePermission } from '../middleware/rbac'
import { sendSuccess, sendError, sendPaginated } from '../utils/response'
import { createNotification } from '../utils/notify'

// ─── EMI Calculators ───────────────────────────────────────────

function calcFlat(principal: number, annualRate: number, tenureMonths: number) {
  const monthlyInterest = Math.round((principal * annualRate) / 12 / 100)
  const totalInterest = monthlyInterest * tenureMonths
  const totalPayable = principal + totalInterest
  const emi = Math.round(totalPayable / tenureMonths)
  return { emi, totalPayable, totalInterest }
}

function calcReducing(principal: number, annualRate: number, tenureMonths: number) {
  const r = annualRate / 12 / 100
  const emi = r === 0
    ? Math.round(principal / tenureMonths)
    : Math.round((principal * r * Math.pow(1 + r, tenureMonths)) / (Math.pow(1 + r, tenureMonths) - 1))
  const totalPayable = emi * tenureMonths
  return { emi, totalPayable, totalInterest: totalPayable - principal }
}

function calcLoan(principal: number, annualRate: number, tenureMonths: number, type: 'FLAT' | 'REDUCING') {
  return type === 'FLAT'
    ? calcFlat(principal, annualRate, tenureMonths)
    : calcReducing(principal, annualRate, tenureMonths)
}

// Generate repayment schedule (not stored — calculated on-the-fly)
function generateSchedule(
  principal: number, annualRate: number, tenureMonths: number,
  type: 'FLAT' | 'REDUCING', emi: number, firstEmiDate?: Date
) {
  const schedule: { no: number; dueDate: string; principal: number; interest: number; emi: number; balance: number }[] = []
  let balance = principal
  const r = annualRate / 12 / 100
  const start = firstEmiDate ?? new Date()

  for (let i = 1; i <= tenureMonths; i++) {
    const dueDate = new Date(start)
    dueDate.setMonth(dueDate.getMonth() + i)

    let interest: number
    let principalPortion: number

    if (type === 'FLAT') {
      interest = Math.round((principal * annualRate) / 12 / 100)
      principalPortion = emi - interest
    } else {
      interest = Math.round(balance * r)
      principalPortion = emi - interest
    }

    // Last installment: settle remainder
    if (i === tenureMonths) principalPortion = balance

    balance = Math.max(0, balance - principalPortion)

    schedule.push({
      no: i,
      dueDate: dueDate.toISOString().slice(0, 10),
      principal: principalPortion,
      interest,
      emi: principalPortion + interest,
      balance,
    })
  }
  return schedule
}

async function generateLoanNo(prisma: FastifyInstance['prisma']): Promise<string> {
  const year = new Date().getFullYear()
  const count = await prisma.loan.count({ where: { loanNo: { startsWith: `YGL-${year}-` } } })
  return `YGL-${year}-${String(count + 1).padStart(3, '0')}`
}

// ─── Validation schemas ────────────────────────────────────────

const createProductSchema = z.object({
  name: z.string().min(2),
  nameBn: z.string().min(2),
  description: z.string().optional(),
  interestRate: z.number().min(0).max(100),
  interestType: z.enum(['FLAT', 'REDUCING']).default('FLAT'),
  minAmount: z.number().int().min(0).default(0),
  maxAmount: z.number().int().optional(),
  minTenureMonths: z.number().int().min(1).default(1),
  maxTenureMonths: z.number().int().min(1).default(60),
  requiresGuarantor: z.boolean().default(false),
})

const applyLoanSchema = z.object({
  memberId: z.string().min(1),
  loanProductId: z.string().min(1),
  principalAmount: z.number().int().min(100),  // paisa
  tenureMonths: z.number().int().min(1),
  purpose: z.string().optional(),
  collateral: z.string().optional(),
  guarantorName: z.string().optional(),
  guarantorPhone: z.string().optional(),
  guarantorNid: z.string().optional(),
})

const repaymentSchema = z.object({
  amount: z.number().int().min(1),  // paisa
  paidDate: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'MOBILE_BANKING', 'ONLINE', 'OTHER']).default('CASH'),
  referenceNo: z.string().optional(),
  note: z.string().optional(),
})

export async function loanRoutes(fastify: FastifyInstance): Promise<void> {

  // ── Loan Products ──────────────────────────────────────────

  // GET /api/loans/products
  fastify.get('/products', { preHandler: [authenticate] },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const products = await fastify.prisma.loanProduct.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      })
      return sendSuccess(reply, products)
    }
  )

  // POST /api/loans/products
  fastify.post('/products', { preHandler: [authenticate, requirePermission('loans:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const body = createProductSchema.parse(req.body)
      const product = await fastify.prisma.loanProduct.create({ data: body })
      return sendSuccess(reply, product, 'Loan product created', 'ঋণ পণ্য তৈরি হয়েছে', 201)
    }
  )

  // PATCH /api/loans/products/:id
  fastify.patch('/products/:id', { preHandler: [authenticate, requirePermission('loans:write')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const body = createProductSchema.partial().parse(req.body)
      const product = await fastify.prisma.loanProduct.update({ where: { id: req.params.id }, data: body })
      return sendSuccess(reply, product, 'Updated', 'আপডেট হয়েছে')
    }
  )

  // ── Loans ──────────────────────────────────────────────────

  // GET /api/loans  (list)
  fastify.get('/', { preHandler: [authenticate, requirePermission('loans:read')] },
    async (req: FastifyRequest<{ Querystring: { page?: string; limit?: string; status?: string; memberId?: string; loanProductId?: string } }>, reply: FastifyReply) => {
      const { page = '1', limit = '20', status, memberId, loanProductId } = req.query
      const p = Math.max(1, parseInt(page))
      const l = Math.min(100, parseInt(limit))
      const skip = (p - 1) * l

      const where: Record<string, unknown> = {}
      if (status) where.status = status
      if (memberId) where.memberId = memberId
      if (loanProductId) where.loanProductId = loanProductId

      const [loans, total] = await Promise.all([
        fastify.prisma.loan.findMany({
          where, skip, take: l,
          orderBy: { createdAt: 'desc' },
          include: {
            member: { include: { user: { select: { fullName: true, fullNameBn: true, phone: true } } } },
            loanProduct: { select: { name: true, nameBn: true, interestType: true } },
          },
        }),
        fastify.prisma.loan.count({ where }),
      ])

      const data = loans.map(l => ({
        id: l.id, loanNo: l.loanNo, status: l.status,
        memberId: l.memberId,
        memberName: l.member.user.fullName,
        memberNameBn: l.member.user.fullNameBn,
        memberPhone: l.member.user.phone,
        loanProductName: l.loanProduct.nameBn ?? l.loanProduct.name,
        interestType: l.loanProduct.interestType,
        principalAmount: l.principalAmount,
        emiAmount: l.emiAmount,
        totalPayable: l.totalPayable,
        paidAmount: l.paidAmount,
        outstandingAmount: l.outstandingAmount,
        interestRate: l.interestRate,
        tenureMonths: l.tenureMonths,
        disbursedAt: l.disbursedAt?.toISOString() ?? null,
        createdAt: l.createdAt.toISOString(),
      }))

      return sendPaginated(reply, data, total, p, l)
    }
  )

  // POST /api/loans  (apply)
  fastify.post('/', { preHandler: [authenticate, requirePermission('loans:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const body = applyLoanSchema.parse(req.body)

      const product = await fastify.prisma.loanProduct.findUnique({ where: { id: body.loanProductId } })
      if (!product || !product.isActive) return sendError(reply, 'Loan product not found', 'ঋণ পণ্য পাওয়া যায়নি', 404)

      // Validate amount & tenure
      if (product.minAmount && body.principalAmount < product.minAmount)
        return sendError(reply, 'Below minimum amount', `সর্বনিম্ন পরিমাণ ${product.minAmount / 100} টাকা`)
      if (product.maxAmount && body.principalAmount > product.maxAmount)
        return sendError(reply, 'Exceeds maximum amount', `সর্বোচ্চ পরিমাণ ${product.maxAmount / 100} টাকা`)
      if (body.tenureMonths < product.minTenureMonths || body.tenureMonths > product.maxTenureMonths)
        return sendError(reply, 'Invalid tenure', `মেয়াদ ${product.minTenureMonths}–${product.maxTenureMonths} মাসের মধ্যে হতে হবে`)

      const { emi, totalPayable } = calcLoan(body.principalAmount, product.interestRate, body.tenureMonths, product.interestType as 'FLAT' | 'REDUCING')
      const loanNo = await generateLoanNo(fastify.prisma)

      const loan = await fastify.prisma.loan.create({
        data: {
          loanNo,
          memberId: body.memberId,
          loanProductId: body.loanProductId,
          principalAmount: body.principalAmount,
          interestRate: product.interestRate,
          interestType: product.interestType,
          tenureMonths: body.tenureMonths,
          emiAmount: emi,
          totalPayable,
          outstandingAmount: totalPayable,
          purpose: body.purpose,
          collateral: body.collateral,
          guarantorName: body.guarantorName,
          guarantorPhone: body.guarantorPhone,
          guarantorNid: body.guarantorNid,
          status: 'APPLIED',
        },
      })

      return sendSuccess(reply, { id: loan.id, loanNo: loan.loanNo }, 'Loan application submitted', 'ঋণের আবেদন জমা হয়েছে', 201)
    }
  )

  // GET /api/loans/:id  (detail)
  fastify.get('/:id', { preHandler: [authenticate, requirePermission('loans:read')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const loan = await fastify.prisma.loan.findUnique({
        where: { id: req.params.id },
        include: {
          member: { include: { user: { select: { fullName: true, fullNameBn: true, phone: true, email: true } } } },
          loanProduct: true,
          repayments: { orderBy: { installmentNo: 'asc' } },
          approvedBy: { select: { fullName: true } },
        },
      })
      if (!loan) return sendError(reply, 'Loan not found', 'ঋণ পাওয়া যায়নি', 404)

      const schedule = generateSchedule(
        loan.principalAmount, loan.interestRate, loan.tenureMonths,
        loan.interestType as 'FLAT' | 'REDUCING', loan.emiAmount, loan.firstEmiDate ?? undefined
      )

      return sendSuccess(reply, { ...loan, schedule })
    }
  )

  // GET /api/loans/:id/schedule
  fastify.get('/:id/schedule', { preHandler: [authenticate] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const loan = await fastify.prisma.loan.findUnique({ where: { id: req.params.id } })
      if (!loan) return sendError(reply, 'Loan not found', 'ঋণ পাওয়া যায়নি', 404)

      const schedule = generateSchedule(
        loan.principalAmount, loan.interestRate, loan.tenureMonths,
        loan.interestType as 'FLAT' | 'REDUCING', loan.emiAmount, loan.firstEmiDate ?? undefined
      )
      return sendSuccess(reply, schedule)
    }
  )

  // PATCH /api/loans/:id/review
  fastify.patch('/:id/review', { preHandler: [authenticate, requirePermission('loans:write')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const loan = await fastify.prisma.loan.findUnique({ where: { id: req.params.id } })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (loan.status !== 'APPLIED') return sendError(reply, 'Invalid status', 'শুধু আবেদনকৃত ঋণ পর্যালোচনায় নেওয়া যাবে')

      await fastify.prisma.loan.update({ where: { id: req.params.id }, data: { status: 'UNDER_REVIEW' } })
      return sendSuccess(reply, null, 'Under review', 'পর্যালোচনায় নেওয়া হয়েছে')
    }
  )

  // PATCH /api/loans/:id/approve
  fastify.patch('/:id/approve', { preHandler: [authenticate, requirePermission('loans:approve')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const loan = await fastify.prisma.loan.findUnique({
        where: { id: req.params.id },
        include: { member: { include: { user: true } } },
      })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (!['APPLIED', 'UNDER_REVIEW'].includes(loan.status))
        return sendError(reply, 'Invalid status', 'এই ঋণ এখন অনুমোদন করা যাবে না')

      await fastify.prisma.loan.update({
        where: { id: req.params.id },
        data: { status: 'APPROVED', approvedById: req.user.sub, approvedAt: new Date() },
      })

      // Notify member
      await createNotification(fastify.prisma, {
        userId: loan.member.userId,
        type: 'LOAN_APPROVED',
        title: 'Loan Approved',
        titleBn: 'ঋণ অনুমোদিত',
        body: `Your loan application ${loan.loanNo} has been approved.`,
        bodyBn: `আপনার ঋণের আবেদন ${loan.loanNo} অনুমোদিত হয়েছে।`,
      })

      return sendSuccess(reply, null, 'Loan approved', 'ঋণ অনুমোদিত হয়েছে')
    }
  )

  // PATCH /api/loans/:id/reject
  fastify.patch('/:id/reject', { preHandler: [authenticate, requirePermission('loans:approve')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { reason } = z.object({ reason: z.string().optional() }).parse(req.body)

      const loan = await fastify.prisma.loan.findUnique({
        where: { id: req.params.id },
        include: { member: { include: { user: true } } },
      })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (['DISBURSED', 'CLOSED', 'REJECTED'].includes(loan.status))
        return sendError(reply, 'Invalid status', 'এই ঋণ প্রত্যাখ্যান করা যাবে না')

      await fastify.prisma.loan.update({
        where: { id: req.params.id },
        data: { status: 'REJECTED', rejectedReason: reason },
      })

      await createNotification(fastify.prisma, {
        userId: loan.member.userId,
        type: 'GENERAL',
        title: 'Loan Application Rejected',
        titleBn: 'ঋণের আবেদন প্রত্যাখ্যাত',
        body: `Your loan application ${loan.loanNo} has been rejected.`,
        bodyBn: `আপনার ঋণের আবেদন ${loan.loanNo} প্রত্যাখ্যাত হয়েছে।${reason ? ` কারণ: ${reason}` : ''}`,
      })

      return sendSuccess(reply, null, 'Loan rejected', 'ঋণ প্রত্যাখ্যাত হয়েছে')
    }
  )

  // PATCH /api/loans/:id/disburse
  fastify.patch('/:id/disburse', { preHandler: [authenticate, requirePermission('loans:approve')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { disbursedAt, firstEmiDate } = z.object({
        disbursedAt: z.string().optional(),
        firstEmiDate: z.string().optional(),
      }).parse(req.body)

      const loan = await fastify.prisma.loan.findUnique({
        where: { id: req.params.id },
        include: { member: { include: { user: true } } },
      })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (loan.status !== 'APPROVED') return sendError(reply, 'Invalid status', 'শুধু অনুমোদিত ঋণ বিতরণ করা যাবে')

      const disburseDate = disbursedAt ? new Date(disbursedAt) : new Date()
      const emiStart = firstEmiDate ? new Date(firstEmiDate) : (() => {
        const d = new Date(disburseDate)
        d.setMonth(d.getMonth() + 1)
        return d
      })()

      await fastify.prisma.loan.update({
        where: { id: req.params.id },
        data: { status: 'DISBURSED', disbursedAt: disburseDate, firstEmiDate: emiStart },
      })

      await createNotification(fastify.prisma, {
        userId: loan.member.userId,
        type: 'LOAN_DISBURSED',
        title: 'Loan Disbursed',
        titleBn: 'ঋণ বিতরণ হয়েছে',
        body: `Loan ${loan.loanNo} has been disbursed.`,
        bodyBn: `ঋণ ${loan.loanNo} বিতরণ করা হয়েছে। প্রথম কিস্তির তারিখ: ${emiStart.toLocaleDateString('bn-BD')}.`,
      })

      return sendSuccess(reply, null, 'Loan disbursed', 'ঋণ বিতরণ সম্পন্ন হয়েছে')
    }
  )

  // POST /api/loans/:id/repayments  (record a payment)
  fastify.post('/:id/repayments', { preHandler: [authenticate, requirePermission('loans:write')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const body = repaymentSchema.parse(req.body)

      const loan = await fastify.prisma.loan.findUnique({
        where: { id: req.params.id },
        include: { repayments: true, member: { include: { user: true } } },
      })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (loan.status !== 'DISBURSED') return sendError(reply, 'Loan not active', 'চলমান ঋণে কিস্তি যোগ করা যাবে')

      if (body.amount > loan.outstandingAmount)
        return sendError(reply, 'Overpayment', `বকেয়া পরিমাণের চেয়ে বেশি (বকেয়া: ${loan.outstandingAmount / 100} টাকা)`)

      // Calculate principal/interest split for this payment
      const monthlyRate = loan.interestRate / 12 / 100
      let interest: number
      if (loan.interestType === 'FLAT') {
        interest = Math.min(
          Math.round((loan.principalAmount * loan.interestRate) / 12 / 100),
          body.amount
        )
      } else {
        interest = Math.min(Math.round(loan.outstandingAmount * monthlyRate), body.amount)
      }
      const principal = body.amount - interest
      const balanceAfter = loan.outstandingAmount - body.amount
      const installmentNo = loan.repayments.length + 1

      const [repayment] = await fastify.prisma.$transaction([
        fastify.prisma.loanRepayment.create({
          data: {
            loanId: loan.id,
            installmentNo,
            amount: body.amount,
            principal,
            interest,
            balanceAfter,
            paidDate: body.paidDate ? new Date(body.paidDate) : new Date(),
            paymentMethod: body.paymentMethod as never,
            referenceNo: body.referenceNo,
            note: body.note,
            createdById: req.user.sub,
          },
        }),
        fastify.prisma.loan.update({
          where: { id: loan.id },
          data: {
            paidAmount: { increment: body.amount },
            outstandingAmount: balanceAfter,
            ...(balanceAfter <= 0 ? { status: 'CLOSED', closedAt: new Date() } : {}),
          },
        }),
      ])

      if (balanceAfter <= 0) {
        await createNotification(fastify.prisma, {
          userId: loan.member.userId,
          type: 'LOAN_REPAYMENT',
          title: 'Loan Fully Repaid',
          titleBn: 'ঋণ সম্পূর্ণ পরিশোধ',
          bodyBn: `আপনার ঋণ ${loan.loanNo} সম্পূর্ণ পরিশোধ হয়েছে। অভিনন্দন!`,
        })
      }

      return sendSuccess(reply, { id: repayment.id, installmentNo, balanceAfter }, 'Repayment recorded', 'কিস্তি যোগ হয়েছে', 201)
    }
  )

  // PATCH /api/loans/:id/default
  fastify.patch('/:id/default', { preHandler: [authenticate, requirePermission('loans:approve')] },
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const loan = await fastify.prisma.loan.findUnique({ where: { id: req.params.id } })
      if (!loan) return sendError(reply, 'Not found', 'ঋণ পাওয়া যায়নি', 404)
      if (loan.status !== 'DISBURSED') return sendError(reply, 'Invalid status', 'চলমান ঋণকেই খেলাপি করা যাবে')

      await fastify.prisma.loan.update({ where: { id: req.params.id }, data: { status: 'DEFAULTED' } })
      return sendSuccess(reply, null, 'Marked as defaulted', 'খেলাপি চিহ্নিত হয়েছে')
    }
  )
}
