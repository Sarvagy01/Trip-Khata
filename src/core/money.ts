export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'THB' | 'SGD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  subUnitName: string;
  rateToINR: number; // 1 Foreign = X INR
}

export const CURRENCY_CONFIGS: Record<CurrencyCode, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', subUnitName: 'Paise', rateToINR: 1 },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', subUnitName: 'Cents', rateToINR: 87.5 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', subUnitName: 'Cents', rateToINR: 91.2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', subUnitName: 'Pence', rateToINR: 110.0 },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', subUnitName: 'Fils', rateToINR: 23.8 },
  THB: { code: 'THB', symbol: '฿', name: 'Thai Baht', subUnitName: 'Satang', rateToINR: 2.55 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', subUnitName: 'Cents', rateToINR: 65.5 },
};

/**
 * Converts float or string currency amount (e.g. 120.50) to integer paise (12050).
 * Prevents floating point inaccuracy by using Math.round.
 */
export function rupeesToPaise(amount: number | string): number {
  if (typeof amount === 'string') {
    const cleaned = amount.trim().replace(/,/g, '');
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed)) return 0;
    return Math.round(parsed * 100);
  }
  if (isNaN(amount) || !isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

/**
 * Converts integer paise back to numeric major currency units (e.g. 12050 -> 120.5).
 */
export function paiseToRupees(paise: number): number {
  if (isNaN(paise) || !isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

/**
 * Formats a number with Indian comma grouping (e.g. 1,25,000.50).
 * Indian numbering system: 3 digits for hundreds, then groups of 2 digits.
 */
function formatIndianNumber(numStr: string): string {
  const [integerPart, decimalPart] = numStr.split('.');
  if (integerPart.length <= 3) {
    return decimalPart !== undefined ? `${integerPart}.${decimalPart}` : integerPart;
  }
  const lastThree = integerPart.slice(-3);
  const otherNumbers = integerPart.slice(0, -3);
  const formattedOther = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const result = `${formattedOther},${lastThree}`;
  return decimalPart !== undefined ? `${result}.${decimalPart}` : result;
}

/**
 * Formats integer paise into a localized currency string.
 * Default formatting uses Indian numbering system for INR: e.g. ₹1,25,000.00
 */
export function formatPaise(
  paise: number,
  currency: CurrencyCode = 'INR',
  options?: {
    showSign?: boolean;
    showZeroAsDash?: boolean;
    compact?: boolean;
    includeSymbol?: boolean;
    hideDecimalsIfZero?: boolean;
  }
): string {
  const {
    showSign = false,
    showZeroAsDash = false,
    compact = false,
    includeSymbol = true,
    hideDecimalsIfZero = false,
  } = options || {};

  if (paise === 0 && showZeroAsDash) {
    return '—';
  }

  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const majorUnits = absPaise / 100;
  const config = CURRENCY_CONFIGS[currency] || CURRENCY_CONFIGS.INR;
  const symbol = includeSymbol ? config.symbol : '';

  let numberStr: string;

  if (compact && majorUnits >= 10000000) {
    // 1 Crore or more
    const cr = (majorUnits / 10000000).toFixed(2).replace(/\.00$/, '').replace(/(\.[1-9])0$/, '$1');
    numberStr = `${cr} Cr`;
  } else if (compact && majorUnits >= 100000) {
    // 1 Lakh or more
    const lk = (majorUnits / 100000).toFixed(2).replace(/\.00$/, '').replace(/(\.[1-9])0$/, '$1');
    numberStr = `${lk} L`;
  } else if (compact && majorUnits >= 1000) {
    const k = (majorUnits / 1000).toFixed(1).replace(/\.0$/, '');
    numberStr = `${k}k`;
  } else {
    const rawFixed = majorUnits.toFixed(2);
    if (currency === 'INR') {
      numberStr = formatIndianNumber(rawFixed);
    } else {
      numberStr = majorUnits.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }

    if (hideDecimalsIfZero && numberStr.endsWith('.00')) {
      numberStr = numberStr.slice(0, -3);
    }
  }

  const sign = isNegative ? '-' : showSign && paise > 0 ? '+' : '';
  const spacer = symbol && symbol.length > 1 ? ' ' : '';

  return `${sign}${symbol}${spacer}${numberStr}`;
}

/**
 * Formats integer paise specifically for INR currency.
 */
export function formatINR(
  paise: number,
  options?: Parameters<typeof formatPaise>[2]
): string {
  return formatPaise(paise, 'INR', options);
}

/**
 * Distributes a total amount in paise equally among N parts.
 * Remainder paise are deterministically added to the first R parts.
 * Invariant: sum(results) === totalPaise.
 */
export function distributePaise(totalPaise: number, parts: number): number[] {
  if (parts <= 0) return [];
  if (parts === 1) return [totalPaise];

  const base = Math.floor(totalPaise / parts);
  const remainder = totalPaise % parts;

  const result: number[] = new Array(parts).fill(base);
  for (let i = 0; i < remainder; i++) {
    result[i] += 1;
  }
  return result;
}

/**
 * Distributes totalPaise proportionally based on an array of arbitrary positive weights.
 * Uses the Largest Remainder Method (Hamilton-Hare method) to deterministically distribute leftover paise.
 * Invariant: sum(results) === totalPaise.
 */
export function distributeWeightedPaise(totalPaise: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (weights.length === 1) return [totalPaise];

  const sumWeights = weights.reduce((acc, w) => acc + (w > 0 ? w : 0), 0);
  if (sumWeights <= 0) {
    return distributePaise(totalPaise, weights.length);
  }

  // Calculate unrounded exact allocations and integer floors
  const allocations: { index: number; floorPaise: number; remainderFraction: number }[] = [];
  let sumFloors = 0;

  for (let i = 0; i < weights.length; i++) {
    const weight = weights[i] > 0 ? weights[i] : 0;
    const exactPaise = (totalPaise * weight) / sumWeights;
    const floorPaise = Math.floor(exactPaise);
    const remainderFraction = exactPaise - floorPaise;
    allocations.push({ index: i, floorPaise, remainderFraction });
    sumFloors += floorPaise;
  }

  let leftover = totalPaise - sumFloors;

  // Sort by remainder fraction descending, breaking ties by index
  allocations.sort((a, b) => {
    if (Math.abs(b.remainderFraction - a.remainderFraction) > 0.0000001) {
      return b.remainderFraction - a.remainderFraction;
    }
    return a.index - b.index;
  });

  // Distribute leftover paise one by one to largest remainder slots
  for (let i = 0; i < leftover && i < allocations.length; i++) {
    allocations[i].floorPaise += 1;
  }

  // Restore original ordering
  allocations.sort((a, b) => a.index - b.index);
  return allocations.map((a) => a.floorPaise);
}
