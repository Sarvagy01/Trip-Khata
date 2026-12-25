import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { serializePayment } from '../lib/serializers.js';
import {
  requireAuth,
  requireTripMember,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

export const paymentsRouter = Router({ mergeParams: true });

const createPaymentSchema = z
  .object({
    fromMemberId: z.string().min(1),
    toMemberId: z.string().min(1),
    amountPaise: z.number().int().positive().max(10_000_000_000),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    notes: z.string().trim().max(300).optional(),
    paymentMethod: z
      .enum(['BANK_TRANSFER', 'CASH', 'CARD', 'NET_BANKING', 'UPI', 'OTHER'])
      .default('BANK_TRANSFER'),
  })
  .refine((d) => d.fromMemberId !== d.toMemberId, {
    message: 'Payer and recipient cannot be the same member',
    path: ['toMemberId'],
  });

paymentsRouter.use(requireAuth, requireTripMember);

paymentsRouter.get('/', async (req, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const payments = await prisma.payment.findMany({
      where: { tripId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ payments: payments.map(serializePayment) });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const data = createPaymentSchema.parse(req.body);

    const validMembers = await prisma.member.findMany({
      where: { tripId, id: { in: [data.fromMemberId, data.toMemberId] } },
      select: { id: true },
    });
    if (validMembers.length !== 2) {
      throw new BadRequestError('Both payer and recipient must belong to this trip');
    }

    const payment = await prisma.payment.create({
      data: {
        tripId,
        fromMemberId: data.fromMemberId,
        toMemberId: data.toMemberId,
        amountPaise: data.amountPaise,
        date: data.date,
        notes: data.notes || null,
        paymentMethod: data.paymentMethod,
        createdById: req.user!.sub,
      },
    });

    res.status(201).json({ payment: serializePayment(payment) });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.delete('/:paymentId', async (req, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const paymentId = String(req.params.paymentId);

    const existing = await prisma.payment.findFirst({
      where: { id: paymentId, tripId },
    });
    if (!existing) throw new NotFoundError('Payment not found in this trip');

    await prisma.payment.delete({ where: { id: paymentId } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
