/**
 * @omnifolio/sec-toolkit — Type Definitions
 *
 * Standalone types for SEC EDGAR filings.
 * These are decoupled from any internal API gateway — use them freely.
 */

// ==================== CORE TYPES ====================

/** SEC filing metadata returned by EDGAR full-text search & submissions API */
export interface SECFiling {
  accessionNumber: string;
  filingDate: string;
  form: string;
  primaryDocument: string;
  primaryDocumentUrl: string;
  filingDetailUrl: string;
  size: number;
  cik: string;
  ticker?: string;
  companyName: string;
}

/** SEC filing form types */
export type FilingType =
  | '10-K'
  | '10-Q'
  | '8-K'
  | '4'
  | '13F-HR'
  | '13F-NT'
  | 'DEF 14A'
  | 'S-1'
  | 'DEFA14A'
  | '20-F'
  | '6-K';

/** High-level XBRL financial summary (simplified) */
export interface XBRLFinancials {
  // Income Statement
  revenue?: number;
  costOfRevenue?: number;
  grossProfit?: number;
  operatingExpenses?: number;
  operatingIncome?: number;
  netIncome?: number;
  earningsPerShareBasic?: number;
  earningsPerShareDiluted?: number;

  // Balance Sheet
  totalAssets?: number;
  totalLiabilities?: number;
  totalEquity?: number;
  cash?: number;
  shortTermInvestments?: number;
  accountsReceivable?: number;
  inventory?: number;
  currentAssets?: number;
  currentLiabilities?: number;
  longTermDebt?: number;

  // Cash Flow
  operatingCashFlow?: number;
  investingCashFlow?: number;
  financingCashFlow?: number;
  freeCashFlow?: number;
  capitalExpenditures?: number;
  dividendsPaid?: number;

  // Metadata
  periodEndDate?: string;
  fiscalYear?: string;
  fiscalPeriod?: string;
  documentType?: string;

  // Raw data for additional analysis
  rawTags?: Record<string, number | string>;
}

/** A section of text extracted from a filing */
export interface FilingTextSection {
  sectionName: string;
  sectionNumber?: string;
  content: string;
  wordCount: number;
}

// ==================== SEC API CLIENT INTERFACE ====================

/**
 * Minimal interface for fetching data from SEC EDGAR.
 *
 * Users can provide their own implementation (e.g. using axios, got, etc.)
 * or use the built-in `createSECClient()` which uses native fetch.
 */
export interface SECClient {
  /**
   * Fetch company facts JSON from the SEC data API.
   * Endpoint: https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json
   */
  getCompanyFacts(cik: string): Promise<any>;
}

/** Options for creating the built-in SEC client */
export interface SECClientOptions {
  /**
   * User-Agent header — required by SEC Fair Access Policy.
   * Format: "Company Name admin@company.com"
   * @see https://www.sec.gov/os/webmaster-faq#code-support
   */
  userAgent: string;

  /**
   * Minimum delay between requests in ms. Default: 250 (4 req/sec).
   * SEC allows ~10/s but recommends staying well under.
   */
  minRequestInterval?: number;
}

// ==================== XBRL PARSER TYPES ====================

export interface XBRLContext {
  id: string;
  entity: string;
  startDate?: string;
  endDate?: string;
  instant?: string;
  segment?: Record<string, string>;
}

export interface XBRLFact {
  concept: string;
  namespace: string;
  value: number | string;
  unit?: string;
  decimals?: number;
  contextRef: string;
  context?: XBRLContext;
}

export interface ParsedFinancialStatement {
  periodEndDate: string;
  periodType: 'annual' | 'quarterly' | 'instant';
  fiscalYear?: number;
  fiscalQuarter?: number;
  incomeStatement: IncomeStatementData;
  balanceSheet: BalanceSheetData;
  cashFlow: CashFlowData;
  metrics: CalculatedMetrics;
  rawFacts: XBRLFact[];
}

export interface IncomeStatementData {
  revenue?: number;
  costOfRevenue?: number;
  grossProfit?: number;
  researchAndDevelopment?: number;
  sellingGeneralAdmin?: number;
  operatingExpenses?: number;
  operatingIncome?: number;
  interestExpense?: number;
  interestIncome?: number;
  otherIncome?: number;
  incomeBeforeTax?: number;
  incomeTaxExpense?: number;
  netIncome?: number;
  netIncomeToCommon?: number;
  basicEPS?: number;
  dilutedEPS?: number;
  basicSharesOutstanding?: number;
  dilutedSharesOutstanding?: number;
  dividendPerShare?: number;
}

export interface BalanceSheetData {
  // Assets
  cashAndEquivalents?: number;
  shortTermInvestments?: number;
  accountsReceivable?: number;
  inventory?: number;
  otherCurrentAssets?: number;
  totalCurrentAssets?: number;
  propertyPlantEquipment?: number;
  goodwill?: number;
  intangibleAssets?: number;
  otherNonCurrentAssets?: number;
  totalAssets?: number;

  // Liabilities
  accountsPayable?: number;
  shortTermDebt?: number;
  accruedLiabilities?: number;
  deferredRevenue?: number;
  otherCurrentLiabilities?: number;
  totalCurrentLiabilities?: number;
  longTermDebt?: number;
  deferredTaxLiabilities?: number;
  otherNonCurrentLiabilities?: number;
  totalLiabilities?: number;

  // Equity
  commonStock?: number;
  retainedEarnings?: number;
  accumulatedOtherComprehensiveIncome?: number;
  treasuryStock?: number;
  totalStockholdersEquity?: number;
  nonControllingInterest?: number;
  totalEquity?: number;
}

export interface CashFlowData {
  // Operating Activities
  netIncome?: number;
  depreciation?: number;
  amortization?: number;
  stockBasedCompensation?: number;
  deferredTaxes?: number;
  changeInWorkingCapital?: number;
  changeInReceivables?: number;
  changeInInventory?: number;
  changeInPayables?: number;
  otherOperatingActivities?: number;
  netCashFromOperating?: number;

  // Investing Activities
  capitalExpenditures?: number;
  acquisitions?: number;
  investmentPurchases?: number;
  investmentSales?: number;
  otherInvestingActivities?: number;
  netCashFromInvesting?: number;

  // Financing Activities
  debtIssuance?: number;
  debtRepayment?: number;
  stockIssuance?: number;
  stockRepurchase?: number;
  dividendsPaid?: number;
  otherFinancingActivities?: number;
  netCashFromFinancing?: number;

  // Net Change
  netChangeInCash?: number;
  cashAtBeginning?: number;
  cashAtEnd?: number;
  freeCashFlow?: number;
}

export interface CalculatedMetrics {
  // Profitability
  grossMargin?: number;
  operatingMargin?: number;
  netMargin?: number;
  returnOnAssets?: number;
  returnOnEquity?: number;

  // Liquidity
  currentRatio?: number;
  quickRatio?: number;
  cashRatio?: number;

  // Leverage
  debtToEquity?: number;
  debtToAssets?: number;
  interestCoverage?: number;

  // Efficiency
  assetTurnover?: number;
  inventoryTurnover?: number;
  receivablesTurnover?: number;

  // Valuation
  priceToEarnings?: number;
  priceToBook?: number;
  enterpriseValue?: number;
  evToEbitda?: number;
}

// ==================== TEXT EXTRACTOR TYPES ====================

export interface ExtractedSection {
  name: string;
  number: string;
  title: string;
  content: string;
  plainText: string;
  wordCount: number;
  characterCount: number;
  sentences: string[];
  paragraphs: string[];
  keywords: KeywordResult[];
  sentiment?: SentimentResult;
}

export interface KeywordResult {
  word: string;
  count: number;
  tfidf?: number;
  category?: 'risk' | 'growth' | 'financial' | 'legal' | 'operational' | 'other';
}

export interface SentimentResult {
  score: number; // -1 to 1
  label: 'positive' | 'negative' | 'neutral';
  confidence: number;
  positiveWords: string[];
  negativeWords: string[];
}

export interface TextDiff {
  added: string[];
  removed: string[];
  modified: DiffChange[];
  similarity: number;
  summary: string;
}

export interface DiffChange {
  type: 'addition' | 'deletion' | 'modification';
  location: string;
  oldText?: string;
  newText?: string;
  significance: 'high' | 'medium' | 'low';
}

export interface FilingComparison {
  currentFiling: SECFiling;
  previousFiling: SECFiling;
  sections: Record<string, TextDiff>;
  overallSimilarity: number;
  significantChanges: DiffChange[];
  newRisks: string[];
  removedRisks: string[];
}
