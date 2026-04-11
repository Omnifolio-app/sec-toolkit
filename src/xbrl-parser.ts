/**
 * XBRL Parser for SEC Financial Filings
 *
 * Extracts structured financial data from 10-K, 10-Q, 20-F, and 6-K filings
 * using the SEC EDGAR company-facts API.
 *
 * Features:
 * - Parse US-GAAP and IFRS tags
 * - Support for foreign private issuers (20-F / 6-K forms)
 * - Extract income statement, balance sheet, cash flow data
 * - Handle multi-period data
 * - Calculate derived financial metrics (margins, ratios, coverage)
 * - Compare financials across periods
 *
 * @example
 * ```ts
 * import { XBRLParser, createSECClient } from '@omnifolio/sec-toolkit';
 *
 * const client = createSECClient({ userAgent: 'MyApp admin@myapp.com' });
 * const parser = new XBRLParser(client);
 *
 * const statements = await parser.parseFilingFinancials({
 *   cik: '0000320193',
 *   form: '10-K',
 *   // ...other SECFiling fields
 * });
 *
 * console.log(statements[0].incomeStatement.revenue);
 * console.log(statements[0].metrics.grossMargin);
 * ```
 *
 * @module
 */

import { XMLParser } from 'fast-xml-parser';
import type {
  SECClient,
  SECFiling,
  XBRLFact,
  ParsedFinancialStatement,
  IncomeStatementData,
  BalanceSheetData,
  CashFlowData,
  CalculatedMetrics,
} from './types';

// ==================== XBRL TAG MAPPINGS ====================

// Annual form types: 10-K (US domestic), 20-F (foreign private issuer annual)
const ANNUAL_FORMS = new Set(['10-K', '20-F']);
// Quarterly form types: 10-Q (US domestic), 6-K (foreign private issuer semi-annual/quarterly)
const QUARTERLY_FORMS = new Set(['10-Q', '6-K']);

const INCOME_STATEMENT_TAGS: Record<string, keyof IncomeStatementData> = {
  // Revenue
  'Revenues': 'revenue',
  'RevenueFromContractWithCustomerExcludingAssessedTax': 'revenue',
  'SalesRevenueNet': 'revenue',
  'SalesRevenueGoodsNet': 'revenue',
  'SalesRevenueServicesNet': 'revenue',
  'RevenueFromContractWithCustomerIncludingAssessedTax': 'revenue',

  // Cost of Revenue
  'CostOfRevenue': 'costOfRevenue',
  'CostOfGoodsAndServicesSold': 'costOfRevenue',
  'CostOfGoodsSold': 'costOfRevenue',

  // Gross Profit
  'GrossProfit': 'grossProfit',

  // Operating Expenses
  'ResearchAndDevelopmentExpense': 'researchAndDevelopment',
  'SellingGeneralAndAdministrativeExpense': 'sellingGeneralAdmin',
  'OperatingExpenses': 'operatingExpenses',

  // Operating Income
  'OperatingIncomeLoss': 'operatingIncome',

  // Other Income/Expense
  'InterestExpense': 'interestExpense',
  'InterestIncome': 'interestIncome',
  'InterestIncomeExpenseNet': 'interestIncome',
  'OtherNonoperatingIncomeExpense': 'otherIncome',

  // Income Before Tax
  'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments': 'incomeBeforeTax',
  'IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest': 'incomeBeforeTax',

  // Tax
  'IncomeTaxExpenseBenefit': 'incomeTaxExpense',

  // Net Income
  'NetIncomeLoss': 'netIncome',
  'ProfitLoss': 'netIncome',
  'NetIncomeLossAvailableToCommonStockholdersBasic': 'netIncomeToCommon',

  // EPS
  'EarningsPerShareBasic': 'basicEPS',
  'EarningsPerShareDiluted': 'dilutedEPS',

  // Shares Outstanding
  'WeightedAverageNumberOfSharesOutstandingBasic': 'basicSharesOutstanding',
  'WeightedAverageNumberOfDilutedSharesOutstanding': 'dilutedSharesOutstanding',

  // Dividends
  'CommonStockDividendsPerShareDeclared': 'dividendPerShare',
};

const BALANCE_SHEET_TAGS: Record<string, keyof BalanceSheetData> = {
  // Current Assets
  'CashAndCashEquivalentsAtCarryingValue': 'cashAndEquivalents',
  'Cash': 'cashAndEquivalents',
  'ShortTermInvestments': 'shortTermInvestments',
  'MarketableSecuritiesCurrent': 'shortTermInvestments',
  'AccountsReceivableNetCurrent': 'accountsReceivable',
  'AccountsReceivableNet': 'accountsReceivable',
  'InventoryNet': 'inventory',
  'Inventory': 'inventory',
  'OtherAssetsCurrent': 'otherCurrentAssets',
  'PrepaidExpenseAndOtherAssetsCurrent': 'otherCurrentAssets',
  'AssetsCurrent': 'totalCurrentAssets',

  // Non-Current Assets
  'PropertyPlantAndEquipmentNet': 'propertyPlantEquipment',
  'Goodwill': 'goodwill',
  'IntangibleAssetsNetExcludingGoodwill': 'intangibleAssets',
  'OtherAssetsNoncurrent': 'otherNonCurrentAssets',
  'Assets': 'totalAssets',

  // Current Liabilities
  'AccountsPayableCurrent': 'accountsPayable',
  'ShortTermBorrowings': 'shortTermDebt',
  'LongTermDebtCurrent': 'shortTermDebt',
  'AccruedLiabilitiesCurrent': 'accruedLiabilities',
  'DeferredRevenueCurrent': 'deferredRevenue',
  'ContractWithCustomerLiabilityCurrent': 'deferredRevenue',
  'OtherLiabilitiesCurrent': 'otherCurrentLiabilities',
  'LiabilitiesCurrent': 'totalCurrentLiabilities',

  // Non-Current Liabilities
  'LongTermDebtNoncurrent': 'longTermDebt',
  'LongTermDebt': 'longTermDebt',
  'DeferredIncomeTaxLiabilitiesNet': 'deferredTaxLiabilities',
  'OtherLiabilitiesNoncurrent': 'otherNonCurrentLiabilities',
  'Liabilities': 'totalLiabilities',

  // Equity
  'CommonStockValue': 'commonStock',
  'CommonStocksIncludingAdditionalPaidInCapital': 'commonStock',
  'RetainedEarningsAccumulatedDeficit': 'retainedEarnings',
  'AccumulatedOtherComprehensiveIncomeLossNetOfTax': 'accumulatedOtherComprehensiveIncome',
  'TreasuryStockValue': 'treasuryStock',
  'StockholdersEquity': 'totalStockholdersEquity',
  'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest': 'totalEquity',
  'MinorityInterest': 'nonControllingInterest',
};

const CASH_FLOW_TAGS: Record<string, keyof CashFlowData> = {
  // Operating Activities
  'NetIncomeLoss': 'netIncome',
  'DepreciationDepletionAndAmortization': 'depreciation',
  'Depreciation': 'depreciation',
  'AmortizationOfIntangibleAssets': 'amortization',
  'ShareBasedCompensation': 'stockBasedCompensation',
  'DeferredIncomeTaxExpenseBenefit': 'deferredTaxes',
  'IncreaseDecreaseInAccountsReceivable': 'changeInReceivables',
  'IncreaseDecreaseInInventories': 'changeInInventory',
  'IncreaseDecreaseInAccountsPayable': 'changeInPayables',
  'OtherOperatingActivitiesCashFlowStatement': 'otherOperatingActivities',
  'NetCashProvidedByUsedInOperatingActivities': 'netCashFromOperating',

  // Investing Activities
  'PaymentsToAcquirePropertyPlantAndEquipment': 'capitalExpenditures',
  'PaymentsToAcquireBusinessesNetOfCashAcquired': 'acquisitions',
  'PaymentsToAcquireInvestments': 'investmentPurchases',
  'PaymentsToAcquireMarketableSecurities': 'investmentPurchases',
  'ProceedsFromSaleOfInvestments': 'investmentSales',
  'ProceedsFromSaleAndMaturityOfMarketableSecurities': 'investmentSales',
  'NetCashProvidedByUsedInInvestingActivities': 'netCashFromInvesting',

  // Financing Activities
  'ProceedsFromIssuanceOfLongTermDebt': 'debtIssuance',
  'RepaymentsOfLongTermDebt': 'debtRepayment',
  'ProceedsFromIssuanceOfCommonStock': 'stockIssuance',
  'PaymentsForRepurchaseOfCommonStock': 'stockRepurchase',
  'PaymentsOfDividends': 'dividendsPaid',
  'PaymentsOfDividendsCommonStock': 'dividendsPaid',
  'NetCashProvidedByUsedInFinancingActivities': 'netCashFromFinancing',

  // Net Change
  'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsPeriodIncreaseDecreaseIncludingExchangeRateEffect': 'netChangeInCash',
  'CashAndCashEquivalentsAtCarryingValue': 'cashAtEnd',
};

// ==================== IFRS TAG MAPPINGS ====================
// These cover foreign private issuers filing 20-F / 6-K (e.g. NIO, BABA, TSM)

const IFRS_INCOME_STATEMENT_TAGS: Record<string, keyof IncomeStatementData> = {
  'Revenue': 'revenue',
  'RevenueFromContractsWithCustomers': 'revenue',
  'CostOfSales': 'costOfRevenue',
  'GrossProfit': 'grossProfit',
  'AdministrativeExpense': 'sellingGeneralAdmin',
  'SellingExpense': 'sellingGeneralAdmin',
  'ProfitLossFromOperatingActivities': 'operatingIncome',
  'InterestExpense': 'interestExpense',
  'InterestRevenue': 'interestIncome',
  'IncomeTaxExpenseContinuingOperations': 'incomeTaxExpense',
  'ProfitLoss': 'netIncome',
  'ProfitLossAttributableToOwnersOfParent': 'netIncomeToCommon',
  'BasicEarningsLossPerShare': 'basicEPS',
  'DilutedEarningsLossPerShare': 'dilutedEPS',
  'WeightedAverageShares': 'basicSharesOutstanding',
};

const IFRS_BALANCE_SHEET_TAGS: Record<string, keyof BalanceSheetData> = {
  'CashAndCashEquivalents': 'cashAndEquivalents',
  'TradeAndOtherCurrentReceivables': 'accountsReceivable',
  'Inventories': 'inventory',
  'CurrentAssets': 'totalCurrentAssets',
  'PropertyPlantAndEquipment': 'propertyPlantEquipment',
  'Goodwill': 'goodwill',
  'IntangibleAssetsOtherThanGoodwill': 'intangibleAssets',
  'Assets': 'totalAssets',
  'TradeAndOtherCurrentPayables': 'accountsPayable',
  'CurrentLiabilities': 'totalCurrentLiabilities',
  'NoncurrentLiabilities': 'longTermDebt',
  'Liabilities': 'totalLiabilities',
  'Equity': 'totalEquity',
  'EquityAttributableToOwnersOfParent': 'totalStockholdersEquity',
  'NoncontrollingInterests': 'nonControllingInterest',
  'IssuedCapital': 'commonStock',
  'RetainedEarnings': 'retainedEarnings',
};

const IFRS_CASH_FLOW_TAGS: Record<string, keyof CashFlowData> = {
  'ProfitLoss': 'netIncome',
  'DepreciationAndAmortisationExpense': 'depreciation',
  'CashFlowsFromUsedInOperatingActivities': 'netCashFromOperating',
  'PurchaseOfPropertyPlantAndEquipment': 'capitalExpenditures',
  'CashFlowsFromUsedInInvestingActivities': 'netCashFromInvesting',
  'DividendsPaid': 'dividendsPaid',
  'CashFlowsFromUsedInFinancingActivities': 'netCashFromFinancing',
  'IncreaseDecreaseInCashAndCashEquivalents': 'netChangeInCash',
};

// ==================== EXPORTED TAG MAPS ====================

/**
 * All US-GAAP XBRL tag → field mappings, exported for advanced users
 * who want to extend or customize parsing behavior.
 */
export const TAG_MAPS = {
  ANNUAL_FORMS,
  QUARTERLY_FORMS,
  INCOME_STATEMENT_TAGS,
  BALANCE_SHEET_TAGS,
  CASH_FLOW_TAGS,
  IFRS_INCOME_STATEMENT_TAGS,
  IFRS_BALANCE_SHEET_TAGS,
  IFRS_CASH_FLOW_TAGS,
} as const;

// ==================== XBRL PARSER CLASS ====================

export class XBRLParser {
  private readonly xmlParser: XMLParser;
  private readonly client: SECClient;

  /**
   * Create a new XBRL parser.
   *
   * @param client - An SECClient instance (use `createSECClient()` or provide your own)
   */
  constructor(client: SECClient) {
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      parseTagValue: true,
      parseAttributeValue: true,
      trimValues: true,
      isArray: (tagName) => {
        return ['context', 'unit', 'fact'].includes(tagName.toLowerCase());
      },
    });
    this.client = client;
  }

  /**
   * Parse financial statements from a filing.
   *
   * Fetches company facts from the SEC data API and extracts
   * structured financial data for all available periods.
   */
  async parseFilingFinancials(filing: SECFiling): Promise<ParsedFinancialStatement[]> {
    try {
      const facts = await this.client.getCompanyFacts(filing.cik);
      return this.extractStatementsFromFacts(facts, filing);
    } catch (error) {
      console.error('[XBRL Parser] Failed to parse filing:', error);
      return [];
    }
  }

  /**
   * Extract financial statements from company facts
   */
  private extractStatementsFromFacts(facts: any, _filing: SECFiling): ParsedFinancialStatement[] {
    const statements: ParsedFinancialStatement[] = [];
    const usGaap = facts?.facts?.['us-gaap'];
    const ifrs = facts?.facts?.['ifrs-full'];

    if (!usGaap && !ifrs) return statements;

    // Group facts by period end date
    const periodData = new Map<string, {
      income: IncomeStatementData;
      balance: BalanceSheetData;
      cashFlow: CashFlowData;
      rawFacts: XBRLFact[];
      fiscalYear?: number;
      fiscalQuarter?: number;
      periodType: 'annual' | 'quarterly';
    }>();

    // Process US-GAAP tags first
    if (usGaap) {
      this.processTagGroup(usGaap, INCOME_STATEMENT_TAGS, periodData, 'income', 'us-gaap');
      this.processTagGroup(usGaap, BALANCE_SHEET_TAGS, periodData, 'balance', 'us-gaap');
      this.processTagGroup(usGaap, CASH_FLOW_TAGS, periodData, 'cashFlow', 'us-gaap');
    }

    // Process IFRS tags as fallback (fills in gaps not covered by US-GAAP)
    if (ifrs) {
      this.processTagGroup(ifrs, IFRS_INCOME_STATEMENT_TAGS, periodData, 'income', 'ifrs-full');
      this.processTagGroup(ifrs, IFRS_BALANCE_SHEET_TAGS, periodData, 'balance', 'ifrs-full');
      this.processTagGroup(ifrs, IFRS_CASH_FLOW_TAGS, periodData, 'cashFlow', 'ifrs-full');
    }

    // Convert to statements
    for (const [endDate, data] of periodData.entries()) {
      const metrics = this.calculateMetrics(data.income, data.balance, data.cashFlow);

      statements.push({
        periodEndDate: endDate,
        periodType: data.periodType,
        fiscalYear: data.fiscalYear,
        fiscalQuarter: data.fiscalQuarter,
        incomeStatement: data.income,
        balanceSheet: data.balance,
        cashFlow: data.cashFlow,
        metrics,
        rawFacts: data.rawFacts,
      });
    }

    // Sort by date descending
    statements.sort((a, b) => b.periodEndDate.localeCompare(a.periodEndDate));

    return statements;
  }

  /**
   * Process a group of tags and extract values
   */
  private processTagGroup(
    namespace: any,
    tagMapping: Record<string, string>,
    periodData: Map<string, any>,
    targetKey: 'income' | 'balance' | 'cashFlow',
    namespaceName: string = 'us-gaap'
  ): void {
    for (const [tag, field] of Object.entries(tagMapping)) {
      const tagData =
        namespace[tag]?.units?.USD ||
        namespace[tag]?.units?.shares ||
        namespace[tag]?.units?.pure ||
        namespace[tag]?.units?.['USD/shares'];
      if (!tagData) continue;

      for (const item of tagData) {
        const endDate = item.end || item.instant;
        if (!endDate) continue;

        // Determine period type — support both US domestic and foreign private issuer forms
        const isAnnual = ANNUAL_FORMS.has(item.form);
        const isQuarterly = QUARTERLY_FORMS.has(item.form);
        if (!isAnnual && !isQuarterly) continue;

        // Get or create period data
        if (!periodData.has(endDate)) {
          periodData.set(endDate, {
            income: {},
            balance: {},
            cashFlow: {},
            rawFacts: [],
            fiscalYear: item.fy,
            fiscalQuarter: item.fp === 'FY' ? undefined : parseInt(item.fp?.replace('Q', '') || '0'),
            periodType: isAnnual ? 'annual' : 'quarterly',
          });
        }

        const data = periodData.get(endDate)!;

        // Only set if not already populated (first namespace wins — us-gaap over ifrs)
        if (data[targetKey][field as keyof typeof data.income] === undefined) {
          if (isAnnual || data[targetKey][field as keyof typeof data.income] === undefined) {
            data[targetKey][field as keyof typeof data.income] = item.val;
            data.rawFacts.push({
              concept: tag,
              namespace: namespaceName,
              value: item.val,
              unit: 'USD',
              contextRef: `${item.fy}-${item.fp}`,
            });
          }
        }
      }
    }
  }

  /**
   * Calculate derived metrics from financial data.
   *
   * Computes profitability ratios (gross/operating/net margin, ROA, ROE),
   * liquidity ratios (current, quick, cash), leverage ratios (D/E, D/A,
   * interest coverage), and efficiency ratios (asset turnover).
   */
  calculateMetrics(
    income: IncomeStatementData,
    balance: BalanceSheetData,
    cashFlow: CashFlowData
  ): CalculatedMetrics {
    const metrics: CalculatedMetrics = {};

    // Profitability Ratios
    if (income.revenue && income.revenue !== 0) {
      if (income.grossProfit !== undefined) {
        metrics.grossMargin = (income.grossProfit / income.revenue) * 100;
      }
      if (income.operatingIncome !== undefined) {
        metrics.operatingMargin = (income.operatingIncome / income.revenue) * 100;
      }
      if (income.netIncome !== undefined) {
        metrics.netMargin = (income.netIncome / income.revenue) * 100;
      }
    }

    // Return on Assets
    if (income.netIncome && balance.totalAssets && balance.totalAssets !== 0) {
      metrics.returnOnAssets = (income.netIncome / balance.totalAssets) * 100;
    }

    // Return on Equity
    if (income.netIncome && balance.totalStockholdersEquity && balance.totalStockholdersEquity !== 0) {
      metrics.returnOnEquity = (income.netIncome / balance.totalStockholdersEquity) * 100;
    }

    // Liquidity Ratios
    if (balance.totalCurrentLiabilities && balance.totalCurrentLiabilities !== 0) {
      if (balance.totalCurrentAssets !== undefined) {
        metrics.currentRatio = balance.totalCurrentAssets / balance.totalCurrentLiabilities;
      }

      // Quick Ratio = (Current Assets - Inventory) / Current Liabilities
      if (balance.totalCurrentAssets !== undefined) {
        const quickAssets = balance.totalCurrentAssets - (balance.inventory || 0);
        metrics.quickRatio = quickAssets / balance.totalCurrentLiabilities;
      }

      // Cash Ratio
      if (balance.cashAndEquivalents !== undefined) {
        metrics.cashRatio = balance.cashAndEquivalents / balance.totalCurrentLiabilities;
      }
    }

    // Leverage Ratios
    if (balance.totalStockholdersEquity && balance.totalStockholdersEquity !== 0) {
      const totalDebt = (balance.shortTermDebt || 0) + (balance.longTermDebt || 0);
      metrics.debtToEquity = totalDebt / balance.totalStockholdersEquity;
    }

    if (balance.totalAssets && balance.totalAssets !== 0) {
      const totalDebt = (balance.shortTermDebt || 0) + (balance.longTermDebt || 0);
      metrics.debtToAssets = totalDebt / balance.totalAssets;
    }

    // Interest Coverage
    if (income.operatingIncome && income.interestExpense && income.interestExpense !== 0) {
      metrics.interestCoverage = income.operatingIncome / income.interestExpense;
    }

    // Efficiency Ratios
    if (income.revenue && balance.totalAssets && balance.totalAssets !== 0) {
      metrics.assetTurnover = income.revenue / balance.totalAssets;
    }

    // Calculate Free Cash Flow
    if (cashFlow.netCashFromOperating !== undefined && cashFlow.capitalExpenditures !== undefined) {
      cashFlow.freeCashFlow = cashFlow.netCashFromOperating - Math.abs(cashFlow.capitalExpenditures);
    }

    return metrics;
  }

  /**
   * Get specific financial metric history for a company.
   *
   * @param cik - SEC Central Index Key (e.g. "0000320193" for Apple)
   * @param concept - US-GAAP or IFRS concept name (e.g. "Revenues")
   * @param periods - Max number of data points to return (default: 20)
   */
  async getMetricHistory(
    cik: string,
    concept: string,
    periods: number = 20
  ): Promise<Array<{ date: string; value: number; period: string }>> {
    const facts = await this.client.getCompanyFacts(cik);
    const usGaap = facts?.facts?.['us-gaap'];
    const ifrs = facts?.facts?.['ifrs-full'];

    // Try us-gaap first, then ifrs-full
    const ns = usGaap?.[concept] ? usGaap : (ifrs?.[concept] ? ifrs : null);
    if (!ns || !ns[concept]) return [];

    const data = ns[concept].units?.USD || ns[concept].units?.shares || [];

    return data
      .filter((item: any) => ANNUAL_FORMS.has(item.form) || QUARTERLY_FORMS.has(item.form))
      .map((item: any) => ({
        date: item.end || item.instant,
        value: item.val,
        period: `${item.fy} ${item.fp}`,
      }))
      .slice(0, periods);
  }

  /**
   * Compare financials between two periods.
   * Returns change and percent-change for key metrics.
   */
  compareFinancials(
    current: ParsedFinancialStatement,
    previous: ParsedFinancialStatement
  ): Record<string, { current: number; previous: number; change: number; percentChange: number }> {
    const comparison: Record<string, { current: number; previous: number; change: number; percentChange: number }> = {};

    const keysToCompare: Array<{ source: 'incomeStatement' | 'balanceSheet' | 'cashFlow'; key: string }> = [
      { source: 'incomeStatement', key: 'revenue' },
      { source: 'incomeStatement', key: 'grossProfit' },
      { source: 'incomeStatement', key: 'operatingIncome' },
      { source: 'incomeStatement', key: 'netIncome' },
      { source: 'incomeStatement', key: 'basicEPS' },
      { source: 'balanceSheet', key: 'totalAssets' },
      { source: 'balanceSheet', key: 'totalLiabilities' },
      { source: 'balanceSheet', key: 'totalStockholdersEquity' },
      { source: 'balanceSheet', key: 'cashAndEquivalents' },
      { source: 'cashFlow', key: 'netCashFromOperating' },
      { source: 'cashFlow', key: 'freeCashFlow' },
    ];

    for (const { source, key } of keysToCompare) {
      const currentValue = (current[source] as any)[key];
      const previousValue = (previous[source] as any)[key];

      if (currentValue !== undefined && previousValue !== undefined) {
        const change = currentValue - previousValue;
        const percentChange = previousValue !== 0 ? (change / Math.abs(previousValue)) * 100 : 0;

        comparison[key] = {
          current: currentValue,
          previous: previousValue,
          change,
          percentChange,
        };
      }
    }

    return comparison;
  }

  /**
   * Get available XBRL concepts for a company (from both us-gaap and ifrs-full).
   */
  async getAvailableConcepts(cik: string): Promise<string[]> {
    const facts = await this.client.getCompanyFacts(cik);
    const usGaap = facts?.facts?.['us-gaap'];
    const ifrs = facts?.facts?.['ifrs-full'];

    const concepts: string[] = [];
    if (usGaap) concepts.push(...Object.keys(usGaap).map(k => `us-gaap:${k}`));
    if (ifrs) concepts.push(...Object.keys(ifrs).map(k => `ifrs-full:${k}`));

    return concepts;
  }
}
