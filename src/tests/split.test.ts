import { describe, it, expect } from 'vitest';
import { calculateSplits, validateSplit } from '../core/split';

describe('split.ts - Split Engine', () => {
  describe('EQUAL splits', () => {
    it('splits equally with deterministic leftover paise', () => {
      const items = [
        { memberId: 'm1' },
        { memberId: 'm2' },
        { memberId: 'm3' },
      ];
      const splits = calculateSplits(10000, 'EQUAL', items); // ₹100
      expect(splits).toHaveLength(3);
      expect(splits[0].amountPaise).toBe(3334);
      expect(splits[1].amountPaise).toBe(3333);
      expect(splits[2].amountPaise).toBe(3333);
      expect(splits.reduce((sum, s) => sum + s.amountPaise, 0)).toBe(10000);
    });

    it('respects isIncluded flag and allocates 0 to excluded members', () => {
      const items = [
        { memberId: 'm1', isIncluded: true },
        { memberId: 'm2', isIncluded: false },
        { memberId: 'm3', isIncluded: true },
      ];
      const splits = calculateSplits(5000, 'EQUAL', items);
      expect(splits[0].amountPaise).toBe(2500);
      expect(splits[1].amountPaise).toBe(0);
      expect(splits[2].amountPaise).toBe(2500);
      expect(splits.reduce((sum, s) => sum + s.amountPaise, 0)).toBe(5000);
    });
  });

  describe('SHARES / Weights splits', () => {
    it('splits by shares (e.g. 2 adults, 1 child at 0.5 share)', () => {
      const items = [
        { memberId: 'dad', weight: 1.0 },
        { memberId: 'mom', weight: 1.0 },
        { memberId: 'kid', weight: 0.5 },
      ];
      const splits = calculateSplits(25000, 'SHARES', items); // ₹250
      expect(splits[0].amountPaise).toBe(10000);
      expect(splits[1].amountPaise).toBe(10000);
      expect(splits[2].amountPaise).toBe(5000);
      expect(splits.reduce((sum, s) => sum + s.amountPaise, 0)).toBe(25000);
    });
  });

  describe('EXACT amounts splits', () => {
    it('allocates exact amounts specified per member', () => {
      const items = [
        { memberId: 'm1', exactPaise: 4000 },
        { memberId: 'm2', exactPaise: 6000 },
      ];
      const splits = calculateSplits(10000, 'EXACT', items);
      expect(splits[0].amountPaise).toBe(4000);
      expect(splits[1].amountPaise).toBe(6000);
    });
  });

  describe('PERCENT splits', () => {
    it('splits by specified percentages and distributes rounding difference', () => {
      const items = [
        { memberId: 'm1', percentage: 50 },
        { memberId: 'm2', percentage: 30 },
        { memberId: 'm3', percentage: 20 },
      ];
      const splits = calculateSplits(10000, 'PERCENT', items);
      expect(splits[0].amountPaise).toBe(5000);
      expect(splits[1].amountPaise).toBe(3000);
      expect(splits[2].amountPaise).toBe(2000);
      expect(splits.reduce((sum, s) => sum + s.amountPaise, 0)).toBe(10000);
    });
  });

  describe('validateSplit', () => {
    it('passes when allocated equals total', () => {
      const result = validateSplit(10000, 'EXACT', [
        { amountPaise: 6000, isIncluded: true },
        { amountPaise: 4000, isIncluded: true },
      ]);
      expect(result.isValid).toBe(true);
      expect(result.remainingPaise).toBe(0);
    });

    it('fails when under-allocated', () => {
      const result = validateSplit(10000, 'EXACT', [
        { amountPaise: 5000, isIncluded: true },
        { amountPaise: 3000, isIncluded: true },
      ]);
      expect(result.isValid).toBe(false);
      expect(result.remainingPaise).toBe(2000);
      expect(result.errorMessage).toContain('remaining to allocate');
    });

    it('fails when over-allocated', () => {
      const result = validateSplit(10000, 'EXACT', [
        { amountPaise: 7000, isIncluded: true },
        { amountPaise: 4000, isIncluded: true },
      ]);
      expect(result.isValid).toBe(false);
      expect(result.remainingPaise).toBe(-1000);
      expect(result.errorMessage).toContain('Over-allocated');
    });

    it('validates 100% check for PERCENT splits', () => {
      const result = validateSplit(10000, 'PERCENT', [
        { amountPaise: 5000, percentage: 50, isIncluded: true },
        { amountPaise: 4000, percentage: 40, isIncluded: true },
      ]);
      expect(result.isValid).toBe(false);
      expect(result.errorMessage).toContain('Total percentage must equal 100%');
    });
  });
});
