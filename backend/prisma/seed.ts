import { prisma } from '../src/lib/prisma.js';
import { hashPassword, generateInviteCode } from '../src/lib/auth.js';

async function main() {
  const demoEmail = 'rohit@tripkhata.app';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('Seed skipped: demo user already exists.');
    return;
  }

  const passwordHash = await hashPassword('tripkhata123');
  const user = await prisma.user.create({
    data: {
      name: 'Rohit Verma',
      email: demoEmail,
      passwordHash,
      upiId: 'rohit.v@okhdfcbank',
      avatarColor: '#0D9488',
    },
  });

  const trip = await prisma.trip.create({
    data: {
      name: 'Goa Monsoon Road Trip 🌴',
      destination: 'North & South Goa, India',
      startDate: '2026-10-24',
      endDate: '2026-10-29',
      baseCurrency: 'INR',
      budgetPaise: 6500000,
      coverGradient: 'from-emerald-600 via-teal-600 to-cyan-700',
      inviteCode: generateInviteCode(),
      ownerId: user.id,
    },
  });

  const fg = await prisma.familyGroup.create({
    data: { tripId: trip.id, name: 'Rohit & Priya (Couple)' },
  });

  const m1 = await prisma.member.create({
    data: {
      tripId: trip.id,
      userId: user.id,
      name: 'Rohit Verma',
      avatarColor: '#0D9488',
      initials: 'RV',
      email: demoEmail,
      upiId: 'rohit.v@okhdfcbank',
      role: 'OWNER',
      familyGroupId: fg.id,
    },
  });
  const m2 = await prisma.member.create({
    data: {
      tripId: trip.id,
      name: 'Priya Sharma',
      avatarColor: '#EC4899',
      initials: 'PS',
      upiId: 'priya.sharma@paytm',
      familyGroupId: fg.id,
    },
  });
  const m3 = await prisma.member.create({
    data: {
      tripId: trip.id,
      name: 'Aman Gupta',
      avatarColor: '#3B82F6',
      initials: 'AG',
      upiId: 'aman.gupta@okaxis',
    },
  });
  const m4 = await prisma.member.create({
    data: {
      tripId: trip.id,
      name: 'Sneha Patel',
      avatarColor: '#8B5CF6',
      initials: 'SP',
      upiId: 'sneha@upi',
    },
  });

  const allIds = [m1.id, m2.id, m3.id, m4.id];

  await prisma.expense.create({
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
      createdById: user.id,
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

  await prisma.payment.create({
    data: {
      tripId: trip.id,
      fromMemberId: m2.id,
      toMemberId: m1.id,
      amountPaise: 200000,
      date: '2026-10-26',
      paymentMethod: 'UPI',
      notes: 'Partial villa share',
      createdById: user.id,
    },
  });

  console.log(`Seeded demo account: ${demoEmail} / tripkhata123 (Invite: ${trip.inviteCode})`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
