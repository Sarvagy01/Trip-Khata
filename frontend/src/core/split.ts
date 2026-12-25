import { distributePaise, distributeWeightedPaise } from './money';

export type SplitType = 'EQUAL' | 'SHARES' | 'EXACT' | 'PERCENT';

export interface SplitInputItem {
  memberId: string;
  isIncluded?: boolean; // Default true
  weight?: number; // Used in SHARES (default 1)
  exactPaise?: number; // Used in EXACT
  percentage?: number; // Used in PERCENT (0 - 100)
}

export interface SplitResultItem {
  memberId: string;
  amountPaise: number;
  percentage?: number;
  weight?: number;
  isIncluded: boolean;
}

export interface SplitValidationResult {
  isValid: boolean;
  totalAllocatedPaise: number;
  remainingPaise: number;
  errorMessage?: string;
}

/**
 * Calculates itemized split amounts in integer paise according to the specified split type.
 * Invariants:
 * - When valid, sum(results.amountPaise) === totalPaise.
 * - Non-included members receive 0 paise.
 */
export function calculateSplits(
  totalPaise: number,
  splitType: SplitType,
  items: SplitInputItem[]
): SplitResultItem[] {
  if (items.length === 0) return [];
  if (totalPaise <= 0) {
    return items.map((item) => ({
      memberId: item.memberId,
      amountPaise: 0,
      weight: item.weight ?? 1,
      percentage: item.percentage ?? 0,
      isIncluded: item.isIncluded ?? true,
    }));
  }

  // Determine active included members
  const includedIndices: number[] = [];
  items.forEach((item, index) => {
    if (item.isIncluded !== false) {
      includedIndices.push(index);
    }
  });

  // If no members are included, return 0 for everyone
  if (includedIndices.length === 0) {
    return items.map((item) => ({
      memberId: item.memberId,
      amountPaise: 0,
      weight: item.weight ?? 1,
      percentage: item.percentage ?? 0,
      isIncluded: false,
    }));
  }

  const results: SplitResultItem[] = items.map((item) => ({
    memberId: item.memberId,
    amountPaise: 0,
    weight: item.weight ?? 1,
    percentage: item.percentage ?? 0,
    isIncluded: item.isIncluded !== false,
  }));

  switch (splitType) {
    case 'EQUAL': {
      const distributed = distributePaise(totalPaise, includedIndices.length);
      includedIndices.forEach((itemIdx, distIdx) => {
        results[itemIdx].amountPaise = distributed[distIdx];
        results[itemIdx].percentage = Math.round((distributed[distIdx] / totalPaise) * 1000) / 10;
      });
      break;
    }

    case 'SHARES': {
      const weights = includedIndices.map((idx) => {
        const w = items[idx].weight;
        return typeof w === 'number' && w > 0 ? w : 1;
      });
      const distributed = distributeWeightedPaise(totalPaise, weights);
      includedIndices.forEach((itemIdx, distIdx) => {
        results[itemIdx].amountPaise = distributed[distIdx];
        results[itemIdx].weight = weights[distIdx];
        results[itemIdx].percentage = Math.round((distributed[distIdx] / totalPaise) * 1000) / 10;
      });
      break;
    }

    case 'EXACT': {
      let allocatedSum = 0;
      includedIndices.forEach((idx) => {
        const exact = Math.round(items[idx].exactPaise ?? 0);
        results[idx].amountPaise = exact;
        allocatedSum += exact;
        results[idx].percentage = totalPaise > 0 ? Math.round((exact / totalPaise) * 1000) / 10 : 0;
      });
      break;
    }

    case 'PERCENT': {
      const percentages = includedIndices.map((idx) => items[idx].percentage ?? 0);
      const totalPercent = percentages.reduce((acc, p) => acc + p, 0);

      // If percentages are normalized to ~100%, distribute based on percentages as weights
      if (totalPercent > 0) {
        const distributed = distributeWeightedPaise(totalPaise, percentages);
        includedIndices.forEach((itemIdx, distIdx) => {
          results[itemIdx].amountPaise = distributed[distIdx];
          results[itemIdx].percentage = items[itemIdx].percentage;
        });
      } else {
        // Fallback to equal split if all percentages are zero
        const distributed = distributePaise(totalPaise, includedIndices.length);
        includedIndices.forEach((itemIdx, distIdx) => {
          results[itemIdx].amountPaise = distributed[distIdx];
        });
      }
      break;
    }
  }

  return results;
}

/**
 * Validates whether the allocated split matches the target totalPaise exactly.
 */
export function validateSplit(
  totalPaise: number,
  splitType: SplitType,
  splits: { amountPaise: number; isIncluded?: boolean; percentage?: number }[]
): SplitValidationResult {
  const activeSplits = splits.filter((s) => s.isIncluded !== false);

  if (activeSplits.length === 0) {
    return {
      isValid: false,
      totalAllocatedPaise: 0,
      remainingPaise: totalPaise,
      errorMessage: 'At least one member must be included in the split.',
    };
  }

  if (splitType === 'PERCENT') {
    const totalPercent = Math.round(
      activeSplits.reduce((acc, s) => acc + (s.percentage ?? 0), 0) * 100
    ) / 100;
    if (Math.abs(totalPercent - 100) > 0.01) {
      return {
        isValid: false,
        totalAllocatedPaise: activeSplits.reduce((acc, s) => acc + s.amountPaise, 0),
        remainingPaise: 0,
        errorMessage: `Total percentage must equal 100%. Currently: ${totalPercent}%.`,
      };
    }
  }

  const allocated = activeSplits.reduce((acc, s) => acc + Math.round(s.amountPaise), 0);
  const remaining = totalPaise - allocated;

  if (remaining !== 0) {
    return {
      isValid: false,
      totalAllocatedPaise: allocated,
      remainingPaise: remaining,
      errorMessage:
        remaining > 0
          ? `₹${(remaining / 100).toFixed(2)} remaining to allocate.`
          : `Over-allocated by ₹${(Math.abs(remaining) / 100).toFixed(2)}.`,
    };
  }

  return {
    isValid: true,
    totalAllocatedPaise: allocated,
    remainingPaise: 0,
  };
}

export const validateSplits = validateSplit;

