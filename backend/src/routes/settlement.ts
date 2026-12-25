import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  computeNetBalances,
  computeRawDebts,
  computeSimplifiedDebts,
  rollupBalancesByGroup,
} from '../core/settle.js';
import { requireAuth, requireTripMember } from '../middleware/auth.js';

export const settlementRouter = Router({ mergeParams: true });

settlementRouter.use(requireAuth, requireTripMember);

settlementRouter.get('/', async (req, res, next) => {
  try {
    const { tripId } = req.params as { tripId: string };
    const trip = await prisma.trip.findUniqueOrThrow({
      where: { id: tripId },
      include: {
        members: true,
        familyGroups: true,
        expenses: { include: { payers: true, splits: true } },
        payments: true,
      },
    });

    const memberIds = trip.members.map((m) => m.id);
    const balanceMap = computeNetBalances(memberIds, trip.expenses, trip.payments);
    const simplifiedTransfers = computeSimplifiedDebts(balanceMap);
    const rawDebts = computeRawDebts(trip.expenses, trip.payments);
    const groups = trip.familyGroups.map((fg) => ({
      id: fg.id,
      name: fg.name,
      memberIds: trip.members
        .filter((m) => m.familyGroupId === fg.id)
        .map((m) => m.id),
    }));
    const rollups = rollupBalancesByGroup(balanceMap, groups);

    const totalSpentPaise = trip.expenses.reduce((sum, e) => sum + e.totalPaise, 0);
    const totalSettledPaise = trip.payments.reduce((sum, p) => sum + p.amountPaise, 0);

    res.json({
      tripId,
      totalSpentPaise,
      totalSettledPaise,
      balances: Array.from(balanceMap.values()),
      simplifiedTransfers,
      rawDebts,
      groupRollups: rollups.grouped,
    });
  } catch (err) {
    next(err);
  }
});
