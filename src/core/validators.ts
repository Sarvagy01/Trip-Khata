/**
 * Pure validation functions for Trip Khata entities.
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates member names: non-empty, 1-50 chars, duplicate prevention.
 */
export function validateMemberName(name: string, existingNames: string[] = []): ValidationResult {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Name is required' };
  }
  if (trimmed.length > 50) {
    return { isValid: false, error: 'Name must be 50 characters or fewer' };
  }
  const isDuplicate = existingNames.some(
    (existing) => existing.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (isDuplicate) {
    return { isValid: false, error: `A member named "${trimmed}" already exists` };
  }
  return { isValid: true };
}

/**
 * Validates trip title & destination.
 */
export function validateTripDetails(name: string, destination: string): ValidationResult {
  const trimmedName = name.trim();
  const trimmedDest = destination.trim();

  if (!trimmedName) {
    return { isValid: false, error: 'Trip name is required' };
  }
  if (trimmedName.length > 60) {
    return { isValid: false, error: 'Trip name must be 60 characters or fewer' };
  }
  if (!trimmedDest) {
    return { isValid: false, error: 'Destination is required' };
  }
  if (trimmedDest.length > 60) {
    return { isValid: false, error: 'Destination must be 60 characters or fewer' };
  }
  return { isValid: true };
}

/**
 * Validates trip dates: valid ISO dates and endDate >= startDate.
 */
export function validateTripDates(startDate: string, endDate: string): ValidationResult {
  if (!startDate) {
    return { isValid: false, error: 'Start date is required' };
  }
  if (!endDate) {
    return { isValid: false, error: 'End date is required' };
  }
  if (endDate < startDate) {
    return { isValid: false, error: 'End date cannot be earlier than start date' };
  }
  return { isValid: true };
}

/**
 * Validates currency expense amount in paise.
 */
export function validateAmountPaise(amountPaise: number): ValidationResult {
  if (isNaN(amountPaise) || !isFinite(amountPaise)) {
    return { isValid: false, error: 'Amount must be a valid number' };
  }
  if (amountPaise <= 0) {
    return { isValid: false, error: 'Amount must be greater than zero' };
  }
  // Max cap ₹10 Crore (100,000,000 INR = 10,000,000,000 paise)
  if (amountPaise > 10000000000) {
    return { isValid: false, error: 'Amount exceeds maximum allowable limit' };
  }
  return { isValid: true };
}

/**
 * Validates UPI ID format (e.g. user@okaxis, 9876543210@paytm, name@upi).
 */
export function validateUpiId(upiId?: string): ValidationResult {
  if (!upiId || !upiId.trim()) {
    return { isValid: true }; // Optional field
  }
  const trimmed = upiId.trim();
  // Standard UPI regex: alphanumeric, dots, hyphens followed by '@' and bank handle
  const upiRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
  if (!upiRegex.test(trimmed)) {
    return {
      isValid: false,
      error: 'Invalid UPI ID format (e.g., name@okicici, mobile@paytm)',
    };
  }
  return { isValid: true };
}
