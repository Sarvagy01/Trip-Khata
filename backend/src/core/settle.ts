export interface SettleExpensePayer {
  memberId: string;
  amountPaise: number;
}

export interface SettleExpenseSplit {
  memberId: string;
  amountPaise: number;
  isIncluded?: boolean;
  weight?: number | null;
  percentage?: number | null;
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
  netPaise: number;
  totalPaidPaise: number;
  totalOwedPaise: number;
}

export interface SettlementTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export interface RawDebt {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export interface GroupBalanceRollup {
  groupId: string;
  groupName: string;
  memberIds: string[];
  totalNetPaise: number;
  memberBalances: MemberNetBalance[];
}

export function computeNetBalances(
  allMemberIds: string[],
  expenses: SettleExpense[],
  payments: SettlePayment[]
): Map<string, MemberNetBalance> {
  const balanceMap = new Map<string, MemberNetBalance>();

  for (const id of allMemberIds) {
    balanceMap.set(id, {
      memberId: id,
      netPaise: 0,
      totalPaidPaise: 0,
      totalOwedPaise: 0,
    });
  }

  for (const exp of expenses) {
    for (const payer of exp.payers) {
      const current = balanceMap.get(payer.memberId);
      if (current) {
        current.totalPaidPaise += payer.amountPaise;
        current.netPaise += payer.amountPaise;
      }
    }

    for (const split of exp.splits) {
      if (split.isIncluded === false) continue;
      const current = balanceMap.get(split.memberId);
      if (current) {
        current.totalOwedPaise += split.amountPaise;
        current.netPaise -= split.amountPaise;
      }
    }
  }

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

export function computeSimplifiedDebts(
  balanceMap: Map<string, MemberNetBalance>
): SettlementTransfer[] {
  const debtors: { memberId: string; amount: number }[] = [];
  const creditors: { memberId: string; amount: number }[] = [];

  for (const [, balance] of balanceMap) {
    if (balance.netPaise < 0) {
      debtors.push({ memberId: balance.memberId, amount: -balance.netPaise });
    } else if (balance.netPaise > 0) {
      creditors.push({ memberId: balance.memberId, amount: balance.netPaise });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];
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

    if (debtor.amount === 0) dIdx++;
    if (creditor.amount === 0) cIdx++;
  }

  return transfers;
}

export function computeRawDebts(
  expenses: SettleExpense[],
  payments: SettlePayment[]
): RawDebt[] {
  const pairwiseDebtMap = new Map<string, number>();

  for (const exp of expenses) {
    const totalPaid = exp.payers.reduce((acc, p) => acc + p.amountPaise, 0);
    if (totalPaid <= 0) continue;

    for (const split of exp.splits) {
      if (split.isIncluded === false || split.amountPaise <= 0) continue;

      for (const payer of exp.payers) {
        if (payer.amountPaise <= 0 || payer.memberId === split.memberId) continue;
        const sharePaidByThisPayer = Math.round(
          (split.amountPaise * payer.amountPaise) / totalPaid
        );
        if (sharePaidByThisPayer > 0) {
          const key = `${split.memberId}->${payer.memberId}`;
          pairwiseDebtMap.set(key, (pairwiseDebtMap.get(key) ?? 0) + sharePaidByThisPayer);
        }
      }
    }
  }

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
      result.push({ fromMemberId: from, toMemberId: to, amountPaise: amount });
    }
  }
  return result;
}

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
  for (const [, bal] of balanceMap) {
    if (!groupedMemberIds.has(bal.memberId)) {
      ungrouped.push(bal);
    }
  }

  return { grouped, ungrouped };
}
