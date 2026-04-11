import { describe, it, expect, vi } from 'vitest';
import { XBRLParser, TAG_MAPS } from './xbrl-parser';
import type { SECClient, SECFiling, ParsedFinancialStatement } from './types';

// ── Mock client ──────────────────────────────────────────────────

function createMockClient(facts?: any): SECClient {
  return {
    getCompanyFacts: vi.fn(async () => facts ?? { facts: {} }),
  };
}

const baseFiling: SECFiling = {
  accessionNumber: '0000320193-23-000106',
  filingDate: '2023-11-03',
  form: '10-K',
  primaryDocument: 'aapl-20230930.htm',
  primaryDocumentUrl: 'https://www.sec.gov/Archives/edgar/data/0000320193/aapl-20230930.htm',
  filingDetailUrl: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0000320193',
  size: 1000000,
  cik: '0000320193',
  companyName: 'Apple Inc.',
};

describe('TAG_MAPS', () => {
  it('exports ANNUAL_FORMS with 10-K and 20-F', () => {
    expect(TAG_MAPS.ANNUAL_FORMS.has('10-K')).toBe(true);
    expect(TAG_MAPS.ANNUAL_FORMS.has('20-F')).toBe(true);
  });

  it('exports QUARTERLY_FORMS with 10-Q and 6-K', () => {
    expect(TAG_MAPS.QUARTERLY_FORMS.has('10-Q')).toBe(true);
    expect(TAG_MAPS.QUARTERLY_FORMS.has('6-K')).toBe(true);
  });

  it('exports income statement tag mappings', () => {
    expect(TAG_MAPS.INCOME_STATEMENT_TAGS).toHaveProperty('Revenues');
    expect(TAG_MAPS.INCOME_STATEMENT_TAGS['Revenues']).toBe('revenue');
  });

  it('exports IFRS tag mappings', () => {
    expect(TAG_MAPS.IFRS_INCOME_STATEMENT_TAGS).toHaveProperty('Revenue');
    expect(TAG_MAPS.IFRS_BALANCE_SHEET_TAGS).toHaveProperty('Assets');
  });
});

describe('XBRLParser', () => {
  it('returns empty array when no facts found', async () => {
    const client = createMockClient({ facts: {} });
    const parser = new XBRLParser(client);
    const result = await parser.parseFilingFinancials(baseFiling);
    expect(result).toEqual([]);
  });

  it('returns empty array when client throws', async () => {
    const client = createMockClient();
    client.getCompanyFacts = vi.fn(async () => { throw new Error('network'); });
    const parser = new XBRLParser(client);
    const result = await parser.parseFilingFinancials(baseFiling);
    expect(result).toEqual([]);
  });

  it('parses US-GAAP revenue data', async () => {
    const facts = {
      facts: {
        'us-gaap': {
          Revenues: {
            units: {
              USD: [
                { end: '2023-09-30', val: 383_285_000_000, form: '10-K', fy: 2023, fp: 'FY' },
                { end: '2022-09-24', val: 394_328_000_000, form: '10-K', fy: 2022, fp: 'FY' },
              ],
            },
          },
        },
      },
    };

    const client = createMockClient(facts);
    const parser = new XBRLParser(client);
    const result = await parser.parseFilingFinancials(baseFiling);

    expect(result.length).toBe(2);
    expect(result[0].incomeStatement.revenue).toBe(383_285_000_000);
    expect(result[0].periodType).toBe('annual');
    expect(result[0].fiscalYear).toBe(2023);
  });

  it('calculates metrics correctly', () => {
    const client = createMockClient();
    const parser = new XBRLParser(client);

    const income = {
      revenue: 1_000_000,
      grossProfit: 400_000,
      operatingIncome: 200_000,
      netIncome: 150_000,
      interestExpense: 50_000,
    };
    const balance = {
      totalAssets: 2_000_000,
      totalCurrentAssets: 500_000,
      totalCurrentLiabilities: 250_000,
      totalStockholdersEquity: 1_000_000,
      cashAndEquivalents: 300_000,
      inventory: 100_000,
      shortTermDebt: 50_000,
      longTermDebt: 200_000,
    };
    const cashFlow = {
      netCashFromOperating: 300_000,
      capitalExpenditures: -100_000,
    };

    const metrics = parser.calculateMetrics(income, balance, cashFlow);

    expect(metrics.grossMargin).toBeCloseTo(40);
    expect(metrics.operatingMargin).toBeCloseTo(20);
    expect(metrics.netMargin).toBeCloseTo(15);
    expect(metrics.returnOnAssets).toBeCloseTo(7.5);
    expect(metrics.returnOnEquity).toBeCloseTo(15);
    expect(metrics.currentRatio).toBeCloseTo(2);
    expect(metrics.cashRatio).toBeCloseTo(1.2);
    expect(metrics.debtToEquity).toBeCloseTo(0.25);
    expect(metrics.interestCoverage).toBeCloseTo(4);
    expect(metrics.assetTurnover).toBeCloseTo(0.5);
  });

  it('compareFinancials computes changes', () => {
    const client = createMockClient();
    const parser = new XBRLParser(client);

    const current: ParsedFinancialStatement = {
      periodEndDate: '2023-09-30',
      periodType: 'annual',
      fiscalYear: 2023,
      incomeStatement: { revenue: 100, netIncome: 20 },
      balanceSheet: { totalAssets: 500 },
      cashFlow: {},
      metrics: {},
      rawFacts: [],
    };

    const previous: ParsedFinancialStatement = {
      periodEndDate: '2022-09-30',
      periodType: 'annual',
      fiscalYear: 2022,
      incomeStatement: { revenue: 80, netIncome: 15 },
      balanceSheet: { totalAssets: 400 },
      cashFlow: {},
      metrics: {},
      rawFacts: [],
    };

    const comparison = parser.compareFinancials(current, previous);
    expect(comparison.revenue.change).toBe(20);
    expect(comparison.revenue.percentChange).toBe(25);
    expect(comparison.totalAssets.change).toBe(100);
  });
});
