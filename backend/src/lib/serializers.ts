import type {
  Expense,
  ExpensePayer,
  ExpenseSplit,
  FamilyGroup,
  Member,
  Payment,
  Trip,
} from '@prisma/client';

type TripWithRelations = Trip & {
  members: Member[];
  familyGroups: (FamilyGroup & { members?: { id: string }[] })[];
};

type ExpenseWithRelations = Expense & {
  payers: ExpensePayer[];
  splits: ExpenseSplit[];
};

export function serializeTrip(trip: TripWithRelations) {
  return {
    id: trip.id,
    name: trip.name,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    baseCurrency: trip.baseCurrency,
    budgetPaise: trip.budgetPaise ?? undefined,
    coverGradient: trip.coverGradient,
    inviteCode: trip.inviteCode,
    ownerId: trip.ownerId,
    createdAt: trip.createdAt.toISOString(),
    members: trip.members.map((m) => ({
      id: m.id,
      userId: m.userId ?? undefined,
      name: m.name,
      avatarColor: m.avatarColor,
      initials: m.initials,
      phone: m.phone ?? undefined,
      email: m.email ?? undefined,
      upiId: m.upiId ?? undefined,
      upiQrImage: m.upiQrImage ?? undefined,
      role: m.role,
      familyGroupId: m.familyGroupId ?? undefined,
    })),
    familyGroups: trip.familyGroups.map((fg) => ({
      id: fg.id,
      name: fg.name,
      memberIds: trip.members
        .filter((m) => m.familyGroupId === fg.id)
        .map((m) => m.id),
    })),
  };
}

export function serializeExpense(expense: ExpenseWithRelations) {
  return {
    id: expense.id,
    tripId: expense.tripId,
    description: expense.description,
    category: expense.category,
    totalPaise: expense.totalPaise,
    originalCurrency: expense.originalCurrency,
    originalAmount: expense.originalAmount,
    exchangeRateToINR: expense.exchangeRateToINR,
    date: expense.date,
    notes: expense.notes ?? undefined,
    splitType: expense.splitType,
    payers: expense.payers.map((p) => ({
      memberId: p.memberId,
      amountPaise: p.amountPaise,
    })),
    splits: expense.splits.map((s) => ({
      memberId: s.memberId,
      amountPaise: s.amountPaise,
      isIncluded: s.isIncluded,
      weight: s.weight ?? undefined,
      percentage: s.percentage ?? undefined,
    })),
    createdAt: expense.createdAt.toISOString(),
  };
}

export function serializePayment(payment: Payment) {
  return {
    id: payment.id,
    tripId: payment.tripId,
    fromMemberId: payment.fromMemberId,
    toMemberId: payment.toMemberId,
    amountPaise: payment.amountPaise,
    date: payment.date,
    notes: payment.notes ?? undefined,
    paymentMethod: payment.paymentMethod,
    createdAt: payment.createdAt.toISOString(),
  };
}
