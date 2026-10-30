export interface SettleExpensePayer {
  memberId: string;
  amountPaise: number;
}

export interface SettleExpenseSplit {
  memberId: string;
  amountPaise: number;
  isIncluded?: boolean;
  weight?: number;
  percentage?: number;
}

export interface SettleExpense {
  id: string;
  description: string;
  totalPaise: number;
  payers: SettleExpensePayer[];
  splits: SettleExpenseSplit[];
}

export interface SettlePayment {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export interface MemberNetBalance {
  memberId: string;
  netPaise: number; // >0 is owed money (creditor), <0 owes money (debtor), 0 is settled
  totalPaidPaise: number;
  totalOwedPaise: number;
}

export interface SettlementTransfer {
  fromMemberId: string; // Debtor
  toMemberId: string; // Creditor
  amountPaise: number;
}

export interface RawDebt {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
  expenseId?: string;
  expenseDescription?: string;
}

export interface GroupBalanceRollup {
  groupId: string;
  groupName: string;
  memberIds: string[];
  totalNetPaise: number;
  memberBalances: MemberNetBalance[];
}

/**
 * Computes net balances for all members across all expenses and recorded payments.
 * Invariant: sum(netPaise) === 0 (verified by test suite).
 */
export function computeNetBalances(
  allMemberIds: string[],
  expenses: SettleExpense[],
  payments: SettlePayment[]
): Map<string, MemberNetBalance> {
  const balanceMap = new Map<string, MemberNetBalance>();

  allMemberIds.forEach((id) => {
    balanceMap.set(id, {
      memberId: id,
      netPaise: 0,
      totalPaidPaise: 0,
      totalOwedPaise: 0,
    });
  });

  // 1. Process Expenses
  for (const exp of expenses) {
    // Process Payers
    for (const payer of exp.payers) {
      const current = balanceMap.get(payer.memberId);
      if (current) {
        current.totalPaidPaise += payer.amountPaise;
        current.netPaise += payer.amountPaise;
      }
    }

    // Process Splits
    for (const split of exp.splits) {
      if (split.isIncluded === false) continue;
      const current = balanceMap.get(split.memberId);
      if (current) {
        current.totalOwedPaise += split.amountPaise;
        current.netPaise -= split.amountPaise;
      }
    }
  }

  // 2. Process Payments (Settlements already made)
  // When A pays B ₹500, A's net balance increases (debt reduced), B's net balance decreases (credit redeemed).
  for (const payment of payments) {
    const fromMember = balanceMap.get(payment.fromMemberId);
    if (fromMember) {
      fromMember.netPaise += payment.amountPaise;
    }
    const toMember = balanceMap.get(payment.toMemberId);
    if (toMember) {
      toMember.netPaise -= payment.amountPaise;
    }
  }

  return balanceMap;
}

/**
 * Debt minimization algorithm:
 * Uses a greedy strategy matching the largest creditor with the largest debtor.
 * Returns the minimal set of settlement transfers to clear all balances.
 */
export function computeSimplifiedDebts(
  balanceMap: Map<string, MemberNetBalance>
): SettlementTransfer[] {
  interface Participant {
    memberId: string;
    amount: number; // positive for creditor, positive for debtor
  }

  const debtors: Participant[] = [];
  const creditors: Participant[] = [];

  for (const [, balance] of balanceMap) {
    if (balance.netPaise < 0) {
      debtors.push({ memberId: balance.memberId, amount: -balance.netPaise });
    } else if (balance.netPaise > 0) {
      creditors.push({ memberId: balance.memberId, amount: balance.netPaise });
    }
  }

  const transfers: SettlementTransfer[] = [];

  // Sort descending by amount
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    // Transfer minimum of what debtor owes and what creditor is owed
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountPaise: transferAmount,
      });

      debtor.amount -= transferAmount;
      creditor.amount -= transferAmount;
    }

    if (debtor.amount === 0) {
      dIdx++;
    }
    if (creditor.amount === 0) {
      cIdx++;
    }
  }

  return transfers;
}

/**
 * Computes raw pairwise debts directly derived from individual expenses.
 * Represents "who owes whom" directly per expense before debt simplification.
 */
export function computeRawDebts(
  expenses: SettleExpense[],
  payments: SettlePayment[]
): RawDebt[] {
  // Map of `${debtor}->${creditor}` to accumulated paise
  const pairwiseDebtMap = new Map<string, number>();

  for (const exp of expenses) {
    const totalPaid = exp.payers.reduce((acc, p) => acc + p.amountPaise, 0);
    if (totalPaid <= 0) continue;

    for (const split of exp.splits) {
      if (split.isIncluded === false || split.amountPaise <= 0) continue;

      // Each payer is owed proportionally to their contribution
      for (const payer of exp.payers) {
        if (payer.amountPaise <= 0 || payer.memberId === split.memberId) continue;

        // Owed by split.memberId to payer.memberId for this bill
        const sharePaidByThisPayer = Math.round(
          (split.amountPaise * payer.amountPaise) / totalPaid
        );

        if (sharePaidByThisPayer > 0) {
          const key = `${split.memberId}->${payer.memberId}`;
          const current = pairwiseDebtMap.get(key) ?? 0;
          pairwiseDebtMap.set(key, current + sharePaidByThisPayer);
        }
      }
    }
  }

  // Deduct direct payments
  for (const payment of payments) {
    const directKey = `${payment.fromMemberId}->${payment.toMemberId}`;
    const reverseKey = `${payment.toMemberId}->${payment.fromMemberId}`;

    const currentDebt = pairwiseDebtMap.get(directKey) ?? 0;
    if (currentDebt >= payment.amountPaise) {
      pairwiseDebtMap.set(directKey, currentDebt - payment.amountPaise);
    } else {
      pairwiseDebtMap.delete(directKey);
      const remainingPay = payment.amountPaise - currentDebt;
      const reverseDebt = pairwiseDebtMap.get(reverseKey) ?? 0;
      pairwiseDebtMap.set(reverseKey, reverseDebt - remainingPay);
    }
  }

  // Simplify bidirectional debts: if A owes B 100 and B owes A 40, net is A owes B 60
  const netPairMap = new Map<string, number>();
  const seenPairs = new Set<string>();

  for (const [key, amount] of pairwiseDebtMap) {
    if (amount <= 0) continue;
    const [from, to] = key.split('->');
    const pairId = [from, to].sort().join('<->');

    if (seenPairs.has(pairId)) continue;
    seenPairs.add(pairId);

    const fromToAmount = pairwiseDebtMap.get(`${from}->${to}`) ?? 0;
    const toFromAmount = pairwiseDebtMap.get(`${to}->${from}`) ?? 0;

    if (fromToAmount > toFromAmount) {
      netPairMap.set(`${from}->${to}`, fromToAmount - toFromAmount);
    } else if (toFromAmount > fromToAmount) {
      netPairMap.set(`${to}->${from}`, toFromAmount - fromToAmount);
    }
  }

  const result: RawDebt[] = [];
  for (const [key, amount] of netPairMap) {
    if (amount > 0) {
      const [from, to] = key.split('->');
      result.push({
        fromMemberId: from,
        toMemberId: to,
        amountPaise: amount,
      });
    }
  }

  return result;
}

/**
 * Rolls up individual member net balances into Couples, Families, or Custom Groups.
 */
export function rollupBalancesByGroup(
  balanceMap: Map<string, MemberNetBalance>,
  groups: { id: string; name: string; memberIds: string[] }[]
): {
  grouped: GroupBalanceRollup[];
  ungrouped: MemberNetBalance[];
} {
  const groupedMemberIds = new Set<string>();
  const grouped: GroupBalanceRollup[] = [];

  for (const group of groups) {
    let totalNet = 0;
    const members: MemberNetBalance[] = [];

    for (const memberId of group.memberIds) {
      groupedMemberIds.add(memberId);
      const bal = balanceMap.get(memberId);
      if (bal) {
        totalNet += bal.netPaise;
        members.push(bal);
      }
    }

    grouped.push({
      groupId: group.id,
      groupName: group.name,
      memberIds: group.memberIds,
      totalNetPaise: totalNet,
      memberBalances: members,
    });
  }

  const ungrouped: MemberNetBalance[] = [];
  for (const [id, bal] of balanceMap) {
    if (!groupedMemberIds.has(id)) {
      ungrouped.push(bal);
    }
  }

  return { grouped, ungrouped };
}

export const simplifyDebts = computeSimplifiedDebts;

export function rollupFamilyBalances(
  groups: { id: string; name: string; memberIds: string[] }[],
  balanceMap: Map<string, MemberNetBalance>
): GroupBalanceRollup[] {
  return rollupBalancesByGroup(balanceMap, groups).grouped;
}

