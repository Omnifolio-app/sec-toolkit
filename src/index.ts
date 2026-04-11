/**
 * @omnifolio/sec-toolkit
 *
 * Production-grade SEC EDGAR toolkit for parsing XBRL financials,
 * extracting filing text, and analyzing SEC data.
 *
 * Built and maintained by the team at https://omnifolio.app
 *
 * @packageDocumentation
 */

// ==================== Types ====================
export type {
  // Core
  SECFiling,
  FilingType,
  XBRLFinancials,
  FilingTextSection,

  // SEC Client
  SECClient,
  SECClientOptions,

  // XBRL Parser
  XBRLContext,
  XBRLFact,
  ParsedFinancialStatement,
  IncomeStatementData,
  BalanceSheetData,
  CashFlowData,
  CalculatedMetrics,

  // Text Extractor
  ExtractedSection,
  KeywordResult,
  SentimentResult,
  TextDiff,
  DiffChange,
  FilingComparison,
} from './types';

// ==================== Classes ====================
export { XBRLParser, TAG_MAPS } from './xbrl-parser';
export { SECTextExtractor, KEYWORD_SETS } from './text-extractor';
export type { TextExtractorOptions } from './text-extractor';

// ==================== Client ====================
export { createSECClient } from './sec-client';

// ==================== Formatters ====================
export { formatCurrency, formatLargeNumber, formatPercentage } from './formatters';
