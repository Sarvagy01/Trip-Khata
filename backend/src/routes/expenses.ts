import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { serializeExpense } from '../lib/serializers.js';
import {
  requireAuth,
  requireTripMember,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

export const expensesRouter = Router({ mergeParams: true });

const categoryEnum = z.enum([
  'food',
  'travel',
  'stay',
  'activities',
  'shopping',
  'fuel',
  'drinks',
  'groceries',
  'other',
]);

const splitTypeEnum = z.enum(['EQUAL', 'SHARES', 'EXACT', 'PERCENT']);
const currencyEnum = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'THB', 'SGD']);

const expenseInputSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(120),
  category: categoryEnum.default('other'),
  totalPaise: z.number().int().positive().max(10_000_000_000),
  originalCurrency: currencyEnum.default('INR'),
  originalAmount: z.number().positive(),
  exchangeRateToINR: z.number().positive().default(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format YYYY-MM-DD'),
  notes: z.string().trim().max(500).optional(),
  splitType: splitTypeEnum.default('EQUAL'),
  payers: z
    .array(
      z.object({
        memberId: z.string().min(1),
        amountPaise: z.number().int().positive(),
      })
    )
    .min(1, 'At least one payer is required'),
  splits: z
    .array(
      z.object({
        memberId: z.string().min(1),
        amountPaise: z.number().int().nonnegative(),
        isIncluded: z.boolean().optional().default(true),
        weight: z.number().positive().optional(),
        percentage: z.number().nonnegative().max(100).optional(),
      })
    )
    .min(1, 'At least one split item is required'),
});

async function assertExpenseInvariants(
  tripId: string,
  data: z.infer<typeof expenseInputSchema>
) {
  const payerSum = data.payers.reduce((acc, p) => acc + p.amountPaise, 0);
  if (payerSum !== data.totalPaise) {
    throw new BadRequestError(
      `Payer amounts (${payerSum} paise) must equal total expense (${data.totalPaise} paise)`
    );
  }

  const includedSplits = data.splits.filter((s) => s.isIncluded !== false);
  if (includedSplits.length === 0) {
    throw new BadRequestError('At least one member must be included in the split');
  }

  const splitSum = includedSplits.reduce((acc, s) => acc + s.amountPaise, 0);
  if (splitSum !== data.totalPaise) {
    throw new BadRequestError(
      `Split amounts (${splitSum} paise) must equal total expense (${data.totalPaise} paise)`
    );
  }

  const memberIds = Array.from(
    new Set([
      ...data.payers.map((p) => p.memberId),
      ...data.splits.map((s) => s.memberId),
    ])
  );
  const validMembers = await prisma.member.findMany({
    where: { tripId, id: { in: memberIds } },
    select: { id: true },
  });
  if (validMembers.length !== memberIds.length) {
    throw new BadRequestError('All payers and split members must belong to this trip');
  }
}

expensesRouter.use(requireAuth, requireTripMember);

expensesRouter.get('/', async (req, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const expenses = await prisma.expense.findMany({
      where: { tripId },
      include: { payers: true, splits: true },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ expenses: expenses.map(serializeExpense) });
  } catch (err) {
    next(err);
  }
});

expensesRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const data = expenseInputSchema.parse(req.body);
    await assertExpenseInvariants(tripId, data);

    const created = await prisma.expense.create({
      data: {
        tripId,
        description: data.description,
        category: data.category,
        totalPaise: data.totalPaise,
        originalCurrency: data.originalCurrency,
        originalAmount: data.originalAmount,
        exchangeRateToINR: data.exchangeRateToINR,
        date: data.date,
        notes: data.notes || null,
        splitType: data.splitType,
        createdById: req.user!.sub,
        payers: {
          create: data.payers.map((p) => ({
            memberId: p.memberId,
            amountPaise: p.amountPaise,
          })),
        },
        splits: {
          create: data.splits.map((s) => ({
            memberId: s.memberId,
            amountPaise: s.isIncluded === false ? 0 : s.amountPaise,
            isIncluded: s.isIncluded !== false,
            weight: s.weight ?? null,
            percentage: s.percentage ?? null,
          })),
        },
      },
      include: { payers: true, splits: true },
    });

    res.status(201).json({ expense: serializeExpense(created) });
  } catch (err) {
    next(err);
  }
});

expensesRouter.patch('/:expenseId', async (req, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const expenseId = String(req.params.expenseId);

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId },
    });
    if (!existing) throw new NotFoundError('Expense not found in this trip');

    const data = expenseInputSchema.parse(req.body);
    await assertExpenseInvariants(tripId, data);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.expensePayer.deleteMany({ where: { expenseId } });
      await tx.expenseSplit.deleteMany({ where: { expenseId } });

      return tx.expense.update({
        where: { id: expenseId },
        data: {
          description: data.description,
          category: data.category,
          totalPaise: data.totalPaise,
          originalCurrency: data.originalCurrency,
          originalAmount: data.originalAmount,
          exchangeRateToINR: data.exchangeRateToINR,
          date: data.date,
          notes: data.notes || null,
          splitType: data.splitType,
          payers: {
            create: data.payers.map((p) => ({
              memberId: p.memberId,
              amountPaise: p.amountPaise,
            })),
          },
          splits: {
            create: data.splits.map((s) => ({
              memberId: s.memberId,
              amountPaise: s.isIncluded === false ? 0 : s.amountPaise,
              isIncluded: s.isIncluded !== false,
              weight: s.weight ?? null,
              percentage: s.percentage ?? null,
            })),
          },
        },
        include: { payers: true, splits: true },
      });
    });

    res.json({ expense: serializeExpense(updated) });
  } catch (err) {
    next(err);
  }
});

expensesRouter.delete('/:expenseId', async (req, res, next) => {
  try {
    const tripId = String((req.params as Record<string, string>).tripId);
    const expenseId = String(req.params.expenseId);

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, tripId },
    });
    if (!existing) throw new NotFoundError('Expense not found in this trip');

    await prisma.expense.delete({ where: { id: expenseId } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
