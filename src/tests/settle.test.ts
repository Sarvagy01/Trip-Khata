import { describe, it, expect } from 'vitest';
import {
  computeNetBalances,
  computeSimplifiedDebts,
  computeRawDebts,
  rollupBalancesByGroup,
  type SettleExpense,
  type SettlePayment,
} from '../core/settle';
import { distributePaise } from '../core/money';

describe('settle.ts - Settle Engine & Debt Minimization', () => {
  const memberIds = ['alice', 'bob', 'charlie', 'david'];

  it('computes correct net balances for a single expense', () => {
    // Alice paid ₹120 (12000 paise) split equally among Alice, Bob, Charlie (4000 each)
    const expenses: SettleExpense[] = [
      {
        id: 'e1',
        description: 'Dinner',
        totalPaise: 12000,
        payers: [{ memberId: 'alice', amountPaise: 12000 }],
        splits: [
          { memberId: 'alice', amountPaise: 4000 },
          { memberId: 'bob', amountPaise: 4000 },
          { memberId: 'charlie', amountPaise: 4000 },
        ],
      },
    ];

    const balances = computeNetBalances(memberIds, expenses, []);
    expect(balances.get('alice')?.netPaise).toBe(8000); // 12000 paid - 4000 owed
    expect(balances.get('bob')?.netPaise).toBe(-4000); // 0 paid - 4000 owed
    expect(balances.get('charlie')?.netPaise).toBe(-4000); // 0 paid - 4000 owed
    expect(balances.get('david')?.netPaise).toBe(0);

    // INVARIANT: Sum of all balances === 0
    let totalNet = 0;
    balances.forEach((b) => (totalNet += b.netPaise));
    expect(totalNet).toBe(0);
  });

  it('updates balances when a settlement payment is recorded', () => {
    const expenses: SettleExpense[] = [
      {
        id: 'e1',
        description: 'Hotel',
        totalPaise: 6000,
        payers: [{ memberId: 'alice', amountPaise: 6000 }],
        splits: [
          { memberId: 'alice', amountPaise: 3000 },
          { memberId: 'bob', amountPaise: 3000 },
        ],
      },
    ];

    // Bob pays Alice ₹20 (2000 paise) partial payment
    const payments: SettlePayment[] = [
      {
        id: 'p1',
        fromMemberId: 'bob',
        toMemberId: 'alice',
        amountPaise: 2000,
      },
    ];

    const balances = computeNetBalances(['alice', 'bob'], expenses, payments);
    expect(balances.get('alice')?.netPaise).toBe(1000); // 3000 - 2000 = +1000
    expect(balances.get('bob')?.netPaise).toBe(-1000); // -3000 + 2000 = -1000
  });

  it('minimizes circular debt using greedy debt minimization', () => {
    // A owes B 100, B owes C 100, C owes A 100 -> Net should be 0, transfers should be empty!
    const balanceMap = new Map([
      ['a', { memberId: 'a', netPaise: 0, totalPaidPaise: 100, totalOwedPaise: 100 }],
      ['b', { memberId: 'b', netPaise: 0, totalPaidPaise: 100, totalOwedPaise: 100 }],
      ['c', { memberId: 'c', netPaise: 0, totalPaidPaise: 100, totalOwedPaise: 100 }],
    ]);

    const transfers = computeSimplifiedDebts(balanceMap);
    expect(transfers).toHaveLength(0);
  });

  it('matches largest creditor with largest debtor to create minimal transfers', () => {
    // A: +1000, B: +500, C: -800, D: -700
    const balanceMap = new Map([
      ['a', { memberId: 'a', netPaise: 1000, totalPaidPaise: 1000, totalOwedPaise: 0 }],
      ['b', { memberId: 'b', netPaise: 500, totalPaidPaise: 500, totalOwedPaise: 0 }],
      ['c', { memberId: 'c', netPaise: -800, totalPaidPaise: 0, totalOwedPaise: 800 }],
      ['d', { memberId: 'd', netPaise: -700, totalPaidPaise: 0, totalOwedPaise: 700 }],
    ]);

    const transfers = computeSimplifiedDebts(balanceMap);
    // Transfers should clear all debts
    expect(transfers.length).toBeLessThanOrEqual(3);

    // Sum of transfer amounts must equal total positive balance (1500)
    const transferSum = transfers.reduce((sum, t) => sum + t.amountPaise, 0);
    expect(transferSum).toBe(1500);
  });

  it('computes raw pairwise debts', () => {
    const expenses: SettleExpense[] = [
      {
        id: 'e1',
        description: 'Fuel',
        totalPaise: 2000,
        payers: [{ memberId: 'alice', amountPaise: 2000 }],
        splits: [
          { memberId: 'alice', amountPaise: 1000 },
          { memberId: 'bob', amountPaise: 1000 },
        ],
      },
    ];

    const rawDebts = computeRawDebts(expenses, []);
    expect(rawDebts).toHaveLength(1);
    expect(rawDebts[0]).toEqual({
      fromMemberId: 'bob',
      toMemberId: 'alice',
      amountPaise: 1000,
    });
  });

  it('rolls up individual balances into family/couple groups', () => {
    const balanceMap = new Map([
      ['dad', { memberId: 'dad', netPaise: 5000, totalPaidPaise: 5000, totalOwedPaise: 0 }],
      ['mom', { memberId: 'mom', netPaise: -2000, totalPaidPaise: 0, totalOwedPaise: 2000 }],
      ['friend', { memberId: 'friend', netPaise: -3000, totalPaidPaise: 0, totalOwedPaise: 3000 }],
    ]);

    const groups = [
      {
        id: 'g-family',
        name: 'The Parents',
        memberIds: ['dad', 'mom'],
      },
    ];

    const { grouped, ungrouped } = rollupBalancesByGroup(balanceMap, groups);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].totalNetPaise).toBe(3000); // 5000 + (-2000)
    expect(ungrouped).toHaveLength(1);
    expect(ungrouped[0].memberId).toBe('friend');
    expect(ungrouped[0].netPaise).toBe(-3000);
  });

  describe('Invariant Property-Based Testing (100 randomized scenarios)', () => {
    it('always preserves sum(netBalances) === 0 across 100 random multi-payer expenses', () => {
      const members = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'];

      for (let run = 0; run < 100; run++) {
        const numExpenses = Math.floor(Math.random() * 10) + 1;
        const expenses: SettleExpense[] = [];

        for (let e = 0; e < numExpenses; e++) {
          const totalPaise = Math.floor(Math.random() * 50000) + 100;

          // Random 1 to 3 payers
          const numPayers = Math.floor(Math.random() * 3) + 1;
          const shuffledMembers = [...members].sort(() => Math.random() - 0.5);
          const payerIds = shuffledMembers.slice(0, numPayers);
          const payerAmounts = distributePaise(totalPaise, numPayers);

          const payers = payerIds.map((id, idx) => ({
            memberId: id,
            amountPaise: payerAmounts[idx],
          }));

          // Random 2 to 5 splits
          const numSplits = Math.floor(Math.random() * 4) + 2;
          const splitIds = shuffledMembers.slice(0, numSplits);
          const splitAmounts = distributePaise(totalPaise, numSplits);

          const splits = splitIds.map((id, idx) => ({
            memberId: id,
            amountPaise: splitAmounts[idx],
          }));

          expenses.push({
            id: `exp-${run}-${e}`,
            description: `Expense ${e}`,
            totalPaise,
            payers,
            splits,
          });
        }

        const balanceMap = computeNetBalances(members, expenses, []);

        // Verify Invariant: sum of balances == 0
        let totalNet = 0;
        let totalPositive = 0;
        let totalNegative = 0;

        for (const [, b] of balanceMap) {
          totalNet += b.netPaise;
          if (b.netPaise > 0) totalPositive += b.netPaise;
          if (b.netPaise < 0) totalNegative += Math.abs(b.netPaise);
        }

        expect(totalNet).toBe(0);
        expect(totalPositive).toBe(totalNegative);

        // Verify that simplified debts clear all balances
        const simplifiedTransfers = computeSimplifiedDebts(balanceMap);
        const transferSum = simplifiedTransfers.reduce((acc, t) => acc + t.amountPaise, 0);
        expect(transferSum).toBe(totalPositive);

        // Simulate applying simplified transfers
        const testBalances = new Map<string, number>();
        members.forEach((m) => testBalances.set(m, balanceMap.get(m)!.netPaise));

        for (const transfer of simplifiedTransfers) {
          testBalances.set(
            transfer.fromMemberId,
            testBalances.get(transfer.fromMemberId)! + transfer.amountPaise
          );
          testBalances.set(
            transfer.toMemberId,
            testBalances.get(transfer.toMemberId)! - transfer.amountPaise
          );
        }

        for (const [, finalBalance] of testBalances) {
          expect(finalBalance).toBe(0);
        }
      }
    });
  });
});
