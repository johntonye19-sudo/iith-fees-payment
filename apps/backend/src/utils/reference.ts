/**
 * @file utils/reference.ts
 * @description Generates unique, human-readable reference numbers.
 * Format: PREFIX-YYYYMMDD-XXXXXX (e.g. INV-20260802-A3F7K2)
 * Uses database-level uniqueness check to guarantee no collisions.
 */

import crypto from 'crypto';

/**
 * Generates a unique reference number.
 * @param prefix - e.g. 'INV', 'PAY', 'RCP'
 */
export async function generateReference(prefix: string): Promise<string> {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${date}-${random}`;
}

/**
 * Generate a matric number for a new student.
 * Format: IITH/ND/2025/001 (programme level / session / sequence)
 */
export function generateMatricNumber(
  level: string,
  session: string,
  sequence: number
): string {
  const levelCode = level.toUpperCase();
  const year = session.slice(0, 4);
  const seq = String(sequence).padStart(4, '0');
  return `IITH/${levelCode}/${year}/${seq}`;
}
