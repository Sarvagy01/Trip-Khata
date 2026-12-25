import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { generateInitials, generateInviteCode } from '../lib/auth.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { serializeExpense, serializePayment, serializeTrip } from '../lib/serializers.js';
import {
  requireAuth,
  requireTripMember,
  requireTripOwner,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

export const tripsRouter = Router();

const currencyEnum = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'THB', 'SGD']);

const memberInputSchema = z.object({
  name: z.string().trim().min(1).max(50),
  avatarColor: z.string().trim().max(20).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  upiId: z.string().trim().max(120).optional(),
  upiQrImage: z.string().max(7_000_000).optional(),
});

const createTripSchema = z
  .object({
    name: z.string().trim().min(1, 'Trip name is required').max(60),
    destination: z.string().trim().min(1).max(60).default('Exciting Destination'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid startDate'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid endDate'),
    baseCurrency: currencyEnum.default('INR'),
    budgetPaise: z.number().int().positive().max(10_000_000_000).optional(),
    coverGradient: z.string().trim().max(120).optional(),
    members: z.array(memberInputSchema).max(50).optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'End date cannot be earlier than start date',
    path: ['endDate'],
  });

const updateTripSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  destination: z.string().trim().min(1).max(60).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  baseCurrency: currencyEnum.optional(),
  budgetPaise: z.number().int().positive().max(10_000_000_000).nullable().optional(),
  coverGradient: z.string().trim().max(120).optional(),
});

const updateMemberSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  avatarColor: z.string().trim().max(20).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  upiId: z.string().trim().max(120).nullable().optional(),
  upiQrImage: z.string().max(7_000_000).nullable().optional(),
});

const createFamilyGroupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  memberIds: z.array(z.string().min(1)).min(2, 'Select at least 2 members'),
});

const AVATAR_COLORS = [
  '#0D9488',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#E11D48',
  '#6366F1',
];

tripsRouter.use(requireAuth);

// List all trips accessible to the authenticated user (with expenses & payments for fast hydration)
tripsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const trips = await prisma.trip.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      include: {
        members: { orderBy: { createdAt: 'asc' } },
        familyGroups: { orderBy: { createdAt: 'asc' } },
        expenses: {
          include: { payers: true, splits: true },
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        },
        payments: {
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      trips: trips.map(serializeTrip),
      expenses: trips.flatMap((t) => t.expenses.map(serializeExpense)),
      payments: trips.flatMap((t) => t.payments.map(serializePayment)),
    });
  } catch (err) {
    next(err);
  }
});

// Create a new trip
tripsRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const data = createTripSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');

    const inputMembers = data.members && data.members.length > 0 ? data.members : [];
    const hasOwnerInList = inputMembers.some(
      (m) => m.email?.toLowerCase() === user.email.toLowerCase()
    );

    const membersToCreate = [
      ...(hasOwnerInList
        ? []
        : [
            {
              userId: user.id,
              name: user.name,
              avatarColor: user.avatarColor,
              initials: generateInitials(user.name),
              email: user.email,
              upiId: user.upiId,
              role: 'OWNER',
            },
          ]),
      ...inputMembers.map((m, idx) => {
        const isOwner =
          hasOwnerInList && m.email?.toLowerCase() === user.email.toLowerCase();
        return {
          userId: isOwner ? user.id : null,
          name: m.name,
          avatarColor: m.avatarColor || AVATAR_COLORS[(idx + 1) % AVATAR_COLORS.length],
          initials: generateInitials(m.name),
          phone: m.phone || null,
          email: m.email || null,
          upiId: m.upiId || null,
          upiQrImage: m.upiQrImage || null,
          role: isOwner ? 'OWNER' : 'MEMBER',
        };
      }),
    ];

    const trip = await prisma.trip.create({
      data: {
        name: data.name,
        destination: data.destination,
        startDate: data.startDate,
        endDate: data.endDate,
        baseCurrency: data.baseCurrency,
        budgetPaise: data.budgetPaise ?? null,
        coverGradient:
          data.coverGradient || 'from-emerald-600 via-teal-600 to-cyan-700',
        inviteCode: generateInviteCode(),
        ownerId: userId,
        members: {
          create: membersToCreate,
        },
      },
      include: {
        members: { orderBy: { createdAt: 'asc' } },
        familyGroups: true,
      },
    });

    res.status(201).json({ trip: serializeTrip(trip) });
  } catch (err) {
    next(err);
  }
});

// Seed sample Goa & Manali trips for the logged-in user
tripsRouter.post('/seed-sample', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');

    const createdTrip = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.create({
        data: {
          name: 'Goa Monsoon Road Trip 🌴',
          destination: 'North & South Goa, India',
          startDate: '2026-10-24',
          endDate: '2026-10-29',
          baseCurrency: 'INR',
          budgetPaise: 6500000,
          coverGradient: 'from-emerald-600 via-teal-600 to-cyan-700',
          inviteCode: generateInviteCode(),
          ownerId: userId,
        },
      });

      const fg = await tx.familyGroup.create({
        data: { tripId: trip.id, name: `${user.name} & Priya (Couple)` },
      });

      const m1 = await tx.member.create({
        data: {
          tripId: trip.id,
          userId: user.id,
          name: user.name,
          avatarColor: '#0D9488',
          initials: generateInitials(user.name),
          email: user.email,
          upiId: user.upiId || 'rohit.v@okhdfcbank',
          role: 'OWNER',
          familyGroupId: fg.id,
        },
      });
      const m2 = await tx.member.create({
        data: {
          tripId: trip.id,
          name: 'Priya Sharma',
          avatarColor: '#EC4899',
          initials: 'PS',
          upiId: 'priya.sharma@paytm',
          familyGroupId: fg.id,
        },
      });
      const m3 = await tx.member.create({
        data: {
          tripId: trip.id,
          name: 'Aman Gupta',
          avatarColor: '#3B82F6',
          initials: 'AG',
          upiId: 'aman.gupta@okaxis',
        },
      });
      const m4 = await tx.member.create({
        data: {
          tripId: trip.id,
          name: 'Sneha Patel',
          avatarColor: '#8B5CF6',
          initials: 'SP',
          upiId: 'sneha@upi',
        },
      });

      const allIds = [m1.id, m2.id, m3.id, m4.id];

      await tx.expense.create({
        data: {
          tripId: trip.id,
          description: 'Cliffside Villa Airbnb (3 Nights)',
          category: 'stay',
          totalPaise: 2400000,
          originalCurrency: 'INR',
          originalAmount: 24000,
          exchangeRateToINR: 1,
          date: '2026-10-24',
          splitType: 'EQUAL',
          createdById: userId,
          payers: { create: [{ memberId: m1.id, amountPaise: 2400000 }] },
          splits: {
            create: allIds.map((id) => ({
              memberId: id,
              amountPaise: 600000,
              isIncluded: true,
              percentage: 25,
            })),
          },
        },
      });

      await tx.expense.create({
        data: {
          tripId: trip.id,
          description: 'Thalassa Greek Dinner & Cocktails',
          category: 'food',
          totalPaise: 720000,
          originalCurrency: 'INR',
          originalAmount: 7200,
          exchangeRateToINR: 1,
          date: '2026-10-25',
          splitType: 'EQUAL',
          createdById: userId,
          payers: { create: [{ memberId: m3.id, amountPaise: 720000 }] },
          splits: {
            create: allIds.map((id) => ({
              memberId: id,
              amountPaise: 180000,
              isIncluded: true,
              percentage: 25,
            })),
          },
        },
      });

      await tx.payment.create({
        data: {
          tripId: trip.id,
          fromMemberId: m2.id,
          toMemberId: m1.id,
          amountPaise: 200000,
          date: '2026-10-26',
          paymentMethod: 'UPI',
          notes: 'Partial villa share',
          createdById: userId,
        },
      });

      return tx.trip.findUniqueOrThrow({
        where: { id: trip.id },
        include: {
          members: { orderBy: { createdAt: 'asc' } },
          familyGroups: true,
          expenses: { include: { payers: true, splits: true } },
          payments: true,
        },
      });
    });

    res.status(201).json({
      trip: serializeTrip(createdTrip),
      expenses: createdTrip.expenses.map(serializeExpense),
      payments: createdTrip.payments.map(serializePayment),
    });
  } catch (err) {
    next(err);
  }
});

// Preview an invite before joining
tripsRouter.get('/join/:inviteCode', async (req, res, next) => {
  try {
    const inviteCode = String(req.params.inviteCode || '').trim().toUpperCase();
    const trip = await prisma.trip.findUnique({
      where: { inviteCode },
      include: { members: { orderBy: { createdAt: 'asc' } } },
    });
    if (!trip) throw new NotFoundError('Invalid or expired invite code');

    res.json({
      trip: {
        id: trip.id,
        name: trip.name,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        members: trip.members.map((m) => ({
          id: m.id,
          name: m.name,
          initials: m.initials,
          avatarColor: m.avatarColor,
          isClaimed: Boolean(m.userId),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Join a trip using an invite code
tripsRouter.post('/join/:inviteCode', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const inviteCode = String(req.params.inviteCode || '').trim().toUpperCase();
    const claimMemberId =
      typeof req.body?.claimMemberId === 'string' ? req.body.claimMemberId : undefined;

    const trip = await prisma.trip.findUnique({
      where: { inviteCode },
      include: { members: true, familyGroups: true },
    });
    if (!trip) throw new NotFoundError('Invalid or expired invite code');

    const alreadyMember = trip.members.find((m) => m.userId === userId);
    if (alreadyMember) {
      res.json({ trip: serializeTrip(trip) });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');

    if (claimMemberId) {
      const target = trip.members.find((m) => m.id === claimMemberId);
      if (!target) throw new BadRequestError('Selected member not found in this trip');
      if (target.userId && target.userId !== userId) {
        throw new BadRequestError('This member slot is already linked to another account');
      }
      await prisma.member.update({
        where: { id: target.id },
        data: { userId, email: target.email || user.email },
      });
    } else {
      await prisma.member.create({
        data: {
          tripId: trip.id,
          userId,
          name: user.name,
          avatarColor: user.avatarColor,
          initials: generateInitials(user.name),
          email: user.email,
          upiId: user.upiId,
          role: 'MEMBER',
        },
      });
    }

    const updated = await prisma.trip.findUniqueOrThrow({
      where: { id: trip.id },
      include: {
        members: { orderBy: { createdAt: 'asc' } },
        familyGroups: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ trip: serializeTrip(updated) });
  } catch (err) {
    next(err);
  }
});

// Update trip
tripsRouter.patch('/:tripId', requireTripMember, async (req, res, next) => {
  try {
    const tripId = String(req.params.tripId);
    const data = updateTripSchema.parse(req.body);
    const updated = await prisma.trip.update({
      where: { id: tripId },
      data,
      include: {
        members: { orderBy: { createdAt: 'asc' } },
        familyGroups: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ trip: serializeTrip(updated) });
  } catch (err) {
    next(err);
  }
});

// Delete trip (owner only)
tripsRouter.delete('/:tripId', requireTripOwner, async (req, res, next) => {
  try {
    await prisma.trip.delete({ where: { id: String(req.params.tripId) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Regenerate invite code (owner only)
tripsRouter.post(
  '/:tripId/invite/regenerate',
  requireTripOwner,
  async (req, res, next) => {
    try {
      const updated = await prisma.trip.update({
        where: { id: String(req.params.tripId) },
        data: { inviteCode: generateInviteCode() },
        select: { id: true, inviteCode: true },
      });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// Add member
tripsRouter.post('/:tripId/members', requireTripMember, async (req, res, next) => {
  try {
    const tripId = String(req.params.tripId);
    const data = memberInputSchema.parse(req.body);
    const count = await prisma.member.count({ where: { tripId } });

    const member = await prisma.member.create({
      data: {
        tripId,
        name: data.name,
        avatarColor: data.avatarColor || AVATAR_COLORS[count % AVATAR_COLORS.length],
        initials: generateInitials(data.name),
        phone: data.phone || null,
        email: data.email || null,
        upiId: data.upiId || null,
        upiQrImage: data.upiQrImage || null,
      },
    });

    res.status(201).json({
      member: {
        id: member.id,
        userId: member.userId ?? undefined,
        name: member.name,
        avatarColor: member.avatarColor,
        initials: member.initials,
        phone: member.phone ?? undefined,
        email: member.email ?? undefined,
        upiId: member.upiId ?? undefined,
        upiQrImage: member.upiQrImage ?? undefined,
        role: member.role,
        familyGroupId: member.familyGroupId ?? undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Update member
tripsRouter.patch(
  '/:tripId/members/:memberId',
  requireTripMember,
  async (req, res, next) => {
    try {
      const tripId = String(req.params.tripId);
      const memberId = String(req.params.memberId);
      const data = updateMemberSchema.parse(req.body);

      const existing = await prisma.member.findFirst({
        where: { id: memberId, tripId },
      });
      if (!existing) throw new NotFoundError('Member not found in this trip');

      const updated = await prisma.member.update({
        where: { id: memberId },
        data: {
          ...(data.name !== undefined
            ? { name: data.name, initials: generateInitials(data.name) }
            : {}),
          ...(data.avatarColor !== undefined ? { avatarColor: data.avatarColor } : {}),
          ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
          ...(data.email !== undefined ? { email: data.email || null } : {}),
          ...(data.upiId !== undefined ? { upiId: data.upiId || null } : {}),
          ...(data.upiQrImage !== undefined
            ? { upiQrImage: data.upiQrImage || null }
            : {}),
        },
      });

      res.json({
        member: {
          id: updated.id,
          userId: updated.userId ?? undefined,
          name: updated.name,
          avatarColor: updated.avatarColor,
          initials: updated.initials,
          phone: updated.phone ?? undefined,
          email: updated.email ?? undefined,
          upiId: updated.upiId ?? undefined,
          upiQrImage: updated.upiQrImage ?? undefined,
          role: updated.role,
          familyGroupId: updated.familyGroupId ?? undefined,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Delete member
tripsRouter.delete(
  '/:tripId/members/:memberId',
  requireTripMember,
  async (req, res, next) => {
    try {
      const tripId = String(req.params.tripId);
      const memberId = String(req.params.memberId);

      const totalMembers = await prisma.member.count({ where: { tripId } });
      if (totalMembers <= 1) {
        throw new BadRequestError('Cannot remove the last member of a trip');
      }

      const existing = await prisma.member.findFirst({
        where: { id: memberId, tripId },
      });
      if (!existing) throw new NotFoundError('Member not found in this trip');

      await prisma.member.delete({ where: { id: memberId } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Create family / couple group
tripsRouter.post(
  '/:tripId/family-groups',
  requireTripMember,
  async (req, res, next) => {
    try {
      const tripId = String(req.params.tripId);
      const data = createFamilyGroupSchema.parse(req.body);

      const validMembers = await prisma.member.findMany({
        where: { tripId, id: { in: data.memberIds } },
        select: { id: true },
      });
      if (validMembers.length !== data.memberIds.length) {
        throw new BadRequestError('All selected members must belong to this trip');
      }

      const group = await prisma.$transaction(async (tx) => {
        const created = await tx.familyGroup.create({
          data: { tripId, name: data.name },
        });
        await tx.member.updateMany({
          where: { tripId, id: { in: data.memberIds } },
          data: { familyGroupId: created.id },
        });
        return created;
      });

      res.status(201).json({
        familyGroup: {
          id: group.id,
          name: group.name,
          memberIds: data.memberIds,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Delete family group
tripsRouter.delete(
  '/:tripId/family-groups/:groupId',
  requireTripMember,
  async (req, res, next) => {
    try {
      const tripId = String(req.params.tripId);
      const groupId = String(req.params.groupId);

      const existing = await prisma.familyGroup.findFirst({
        where: { id: groupId, tripId },
      });
      if (!existing) throw new NotFoundError('Family group not found');

      await prisma.familyGroup.delete({ where: { id: groupId } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);
