import { describe, it, expect } from 'vitest';
import { formatCurrency, formatLargeNumber, formatPercentage } from './formatters';

describe('formatCurrency', () => {
  it('formats a number as USD', () => {
    expect(formatCurrency(1234567)).toBe('$1,234,567');
  });

  it('returns N/A for undefined', () => {
    expect(formatCurrency(undefined)).toBe('N/A');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('$0');
  });

  it('formats negative values', () => {
    const result = formatCurrency(-500);
    expect(result).toContain('500');
    expect(result).toContain('-');
  });

  it('accepts Intl.NumberFormatOptions overrides', () => {
    const result = formatCurrency(1234.56, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    expect(result).toContain('1,234.56');
  });
});

describe('formatLargeNumber', () => {
  it('returns N/A for undefined', () => {
    expect(formatLargeNumber(undefined)).toBe('N/A');
  });

  it('formats trillions', () => {
    expect(formatLargeNumber(1.5e12)).toBe('$1.50T');
  });

  it('formats billions', () => {
    expect(formatLargeNumber(1234567890)).toBe('$1.23B');
  });

  it('formats millions', () => {
    expect(formatLargeNumber(7890000)).toBe('$7.89M');
  });

  it('formats thousands', () => {
    expect(formatLargeNumber(5600)).toBe('$5.60K');
  });

  it('falls back to formatCurrency for small numbers', () => {
    expect(formatLargeNumber(500)).toBe('$500');
  });

  it('handles negative values', () => {
    expect(formatLargeNumber(-2e9)).toBe('-$2.00B');
  });
});

describe('formatPercentage', () => {
  it('returns N/A for undefined', () => {
    expect(formatPercentage(undefined)).toBe('N/A');
  });

  it('formats positive with + sign', () => {
    expect(formatPercentage(25.5)).toBe('+25.50%');
  });

  it('formats negative with - sign', () => {
    expect(formatPercentage(-3.2)).toBe('-3.20%');
  });

  it('formats zero with + sign', () => {
    expect(formatPercentage(0)).toBe('+0.00%');
  });

  it('respects custom decimals', () => {
    expect(formatPercentage(12.3456, 1)).toBe('+12.3%');
    expect(formatPercentage(12.3456, 3)).toBe('+12.346%');
  });
});
