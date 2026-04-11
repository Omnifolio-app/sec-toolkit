/**
 * Financial formatting utilities.
 *
 * @example
 * ```ts
 * import { formatCurrency, formatLargeNumber, formatPercentage } from '@omnifolio/sec-toolkit';
 *
 * formatCurrency(1234567);       // "$1,234,567"
 * formatLargeNumber(1234567890); // "$1.23B"
 * formatPercentage(25.5);        // "+25.50%"
 * formatPercentage(-3.2);        // "-3.20%"
 * ```
 *
 * @module
 */

/**
 * Format a number as USD currency.
 *
 * @param value - The numeric value (returns "N/A" if undefined)
 * @param options - Override any Intl.NumberFormatOptions
 */
export function formatCurrency(value: number | undefined, options: Intl.NumberFormatOptions = {}): string {
  if (value === undefined) return 'N/A';

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
    ...options,
  }).format(value);
}

/**
 * Format large numbers with abbreviations ($1.23T, $4.56B, $7.89M, $1.23K).
 *
 * @param value - The numeric value (returns "N/A" if undefined)
 */
export function formatLargeNumber(value: number | undefined): string {
  if (value === undefined) return 'N/A';

  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (absValue >= 1e12) {
    return `${sign}$${(absValue / 1e12).toFixed(2)}T`;
  } else if (absValue >= 1e9) {
    return `${sign}$${(absValue / 1e9).toFixed(2)}B`;
  } else if (absValue >= 1e6) {
    return `${sign}$${(absValue / 1e6).toFixed(2)}M`;
  } else if (absValue >= 1e3) {
    return `${sign}$${(absValue / 1e3).toFixed(2)}K`;
  }

  return formatCurrency(value);
}

/**
 * Format a percentage value with +/- sign.
 *
 * @param value - The percentage number (returns "N/A" if undefined)
 * @param decimals - Decimal places (default: 2)
 */
export function formatPercentage(value: number | undefined, decimals: number = 2): string {
  if (value === undefined) return 'N/A';
  return `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}
