import { describe, it, expect } from 'vitest';
import {
  rupeesToPaise,
  paiseToRupees,
  formatPaise,
  distributePaise,
  distributeWeightedPaise,
} from '../core/money';

describe('money.ts - Integer Paise Math & Formatting', () => {
  describe('rupeesToPaise & paiseToRupees', () => {
    it('accurately converts rupees to paise without floating-point artifacts', () => {
      expect(rupeesToPaise(10)).toBe(1000);
      expect(rupeesToPaise(10.5)).toBe(1050);
      expect(rupeesToPaise(19.99)).toBe(1999);
      expect(rupeesToPaise('120.50')).toBe(12050);
      expect(rupeesToPaise(' 1,250.75 ')).toBe(125075);
      expect(rupeesToPaise('0')).toBe(0);
      expect(rupeesToPaise('invalid')).toBe(0);
    });

    it('accurately converts paise to rupees', () => {
      expect(paiseToRupees(1000)).toBe(10);
      expect(paiseToRupees(1050)).toBe(10.5);
      expect(paiseToRupees(1999)).toBe(19.99);
      expect(paiseToRupees(0)).toBe(0);
    });
  });

  describe('formatPaise with Indian numbering system', () => {
    it('formats amounts with Indian grouping: 3 digits then groups of 2', () => {
      expect(formatPaise(10000000)).toBe('₹1,00,000.00'); // 1 Lakh
      expect(formatPaise(1000000000)).toBe('₹1,00,00,000.00'); // 1 Crore
      expect(formatPaise(125050)).toBe('₹1,250.50');
      expect(formatPaise(50000)).toBe('₹500.00');
      expect(formatPaise(50)).toBe('₹0.50');
    });

    it('handles negative amounts correctly', () => {
      expect(formatPaise(-125000)).toBe('-₹1,250.00');
      expect(formatPaise(-5000)).toBe('-₹50.00');
    });

    it('supports options like showSign, showZeroAsDash, and compact formatting', () => {
      expect(formatPaise(25000, 'INR', { showSign: true })).toBe('+₹250.00');
      expect(formatPaise(0, 'INR', { showZeroAsDash: true })).toBe('—');
      expect(formatPaise(25000000, 'INR', { compact: true })).toBe('₹2.5 L');
      expect(formatPaise(1500000000, 'INR', { compact: true })).toBe('₹1.5 Cr');
    });

    it('formats foreign currencies with standard separators', () => {
      expect(formatPaise(125050, 'USD')).toBe('$1,250.50');
      expect(formatPaise(125050, 'EUR')).toBe('€1,250.50');
      expect(formatPaise(125050, 'GBP')).toBe('£1,250.50');
    });
  });

  describe('distributePaise (Equal splits with deterministic remainder)', () => {
    it('distributes 100 paise among 3 parts as [34, 33, 33]', () => {
      const parts = distributePaise(100, 3);
      expect(parts).toEqual([34, 33, 33]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
    });

    it('distributes 1000 paise among 4 parts as [250, 250, 250, 250]', () => {
      const parts = distributePaise(1000, 4);
      expect(parts).toEqual([250, 250, 250, 250]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(1000);
    });

    it('distributes 1 paise among 3 parts as [1, 0, 0]', () => {
      const parts = distributePaise(1, 3);
      expect(parts).toEqual([1, 0, 0]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(1);
    });

    it('handles edge cases: 0 parts or 1 part', () => {
      expect(distributePaise(500, 0)).toEqual([]);
      expect(distributePaise(500, 1)).toEqual([500]);
    });
  });

  describe('distributeWeightedPaise (Proportional splits with deterministic leftover)', () => {
    it('distributes proportionally: Family of 2 adults (1 each) and 1 child (0.5)', () => {
      // Total 10000 paise (₹100), weights: [1, 1, 0.5] (total weight = 2.5)
      // Adult 1: 4000, Adult 2: 4000, Child: 2000
      const parts = distributeWeightedPaise(10000, [1, 1, 0.5]);
      expect(parts).toEqual([4000, 4000, 2000]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(10000);
    });

    it('distributes with leftover paise deterministically by largest fraction', () => {
      // Total 100 paise among weights [1, 2] (1/3 and 2/3)
      // exact: 33.333... and 66.666...
      // floor: 33 and 66 (sum 99, 1 leftover given to highest fraction which is index 1)
      const parts = distributeWeightedPaise(100, [1, 2]);
      expect(parts).toEqual([33, 67]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
    });

    it('always preserves invariant sum === total for randomized weights', () => {
      for (let run = 0; run < 50; run++) {
        const total = Math.floor(Math.random() * 100000) + 1;
        const count = Math.floor(Math.random() * 8) + 2;
        const weights = Array.from({ length: count }, () => Math.random() * 5 + 0.5);
        const distributed = distributeWeightedPaise(total, weights);

        const sum = distributed.reduce((a, b) => a + b, 0);
        expect(sum).toBe(total);
      }
    });
  });
});
