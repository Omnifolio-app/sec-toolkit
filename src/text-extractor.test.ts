import { describe, it, expect } from 'vitest';
import { SECTextExtractor, KEYWORD_SETS } from './text-extractor';

describe('SECTextExtractor constructor', () => {
  it('throws if userAgent lacks contact info', () => {
    expect(() => new SECTextExtractor({ userAgent: 'NoContact' })).toThrow('User-Agent');
  });

  it('creates extractor with valid userAgent', () => {
    const ext = new SECTextExtractor({ userAgent: 'TestApp admin@test.com' });
    expect(ext).toBeDefined();
  });
});

describe('SECTextExtractor methods', () => {
  const extractor = new SECTextExtractor({ userAgent: 'Test admin@test.com' });

  it('cleanHtml strips scripts, styles, comments, XBRL tags', () => {
    const html = `
      <script>alert("xss")</script>
      <style>.x { color: red }</style>
      <!-- comment -->
      <ix:nonfraction>123</ix:nonfraction>
      <p>Hello World</p>
    `;
    const clean = extractor.cleanHtml(html);
    expect(clean).not.toContain('alert');
    expect(clean).not.toContain('color: red');
    expect(clean).not.toContain('comment');
    expect(clean).not.toContain('<ix:');
    expect(clean).toContain('123');
    expect(clean).toContain('Hello World');
  });

  it('htmlToPlainText converts tags to whitespace', () => {
    const result = extractor.htmlToPlainText('<p>Hello</p><div>World</div>');
    expect(result).toContain('Hello');
    expect(result).toContain('World');
    expect(result).not.toContain('<p>');
  });

  it('htmlToPlainText decodes HTML entities', () => {
    const result = extractor.htmlToPlainText('&amp; &lt; &gt; &quot; &#39;');
    expect(result).toContain('&');
    expect(result).toContain('<');
    expect(result).toContain('>');
    expect(result).toContain('"');
    expect(result).toContain("'");
  });

  it('extractSentences filters short strings', () => {
    const sentences = extractor.extractSentences('Short. This is a longer sentence that should be kept. A.');
    expect(sentences.length).toBe(1);
    expect(sentences[0]).toContain('longer sentence');
  });

  it('extractParagraphs filters short paragraphs', () => {
    const text = 'Short para.\n\nThis is a much longer paragraph that contains enough text to pass the fifty character threshold for extraction. It has real content here.';
    const paragraphs = extractor.extractParagraphs(text);
    expect(paragraphs.length).toBe(1);
    expect(paragraphs[0]).toContain('much longer paragraph');
  });

  it('extractKeywords categorizes risk words', () => {
    const text = 'The risk risk risk of litigation and regulatory compliance is adverse. Growth opportunities are increasing.';
    const keywords = extractor.extractKeywords(text);

    const riskKeyword = keywords.find(k => k.word === 'risk');
    expect(riskKeyword).toBeDefined();
    expect(riskKeyword?.category).toBe('risk');
    expect(riskKeyword?.count).toBe(3);
  });

  it('extractKeywords returns sorted by count descending', () => {
    const text = 'revenue revenue revenue income income growth';
    const keywords = extractor.extractKeywords(text);
    expect(keywords[0].word).toBe('revenue');
    expect(keywords[0].count).toBe(3);
  });

  it('analyzeSentiment returns positive for optimistic text', () => {
    const text = 'Strong growth with excellent performance. Record revenue and successful launch. Best quarter with outstanding results.';
    const sentiment = extractor.analyzeSentiment(text);
    expect(sentiment.label).toBe('positive');
    expect(sentiment.score).toBeGreaterThan(0);
    expect(sentiment.positiveWords.length).toBeGreaterThan(0);
  });

  it('analyzeSentiment returns negative for pessimistic text', () => {
    const text = 'Significant decline with adverse conditions. Loss and impairment concerns. Failed restructuring and litigation risks.';
    const sentiment = extractor.analyzeSentiment(text);
    expect(sentiment.label).toBe('negative');
    expect(sentiment.score).toBeLessThan(0);
    expect(sentiment.negativeWords.length).toBeGreaterThan(0);
  });

  it('analyzeSentiment returns neutral for balanced text', () => {
    const text = 'The company reported quarterly earnings results with no significant changes to operations.';
    const sentiment = extractor.analyzeSentiment(text);
    expect(sentiment.label).toBe('neutral');
  });
});

describe('KEYWORD_SETS', () => {
  it('exports expected keyword categories', () => {
    expect(KEYWORD_SETS.RISK_KEYWORDS.has('risk')).toBe(true);
    expect(KEYWORD_SETS.GROWTH_KEYWORDS.has('growth')).toBe(true);
    expect(KEYWORD_SETS.FINANCIAL_KEYWORDS.has('revenue')).toBe(true);
    expect(KEYWORD_SETS.LEGAL_KEYWORDS.has('lawsuit')).toBe(true);
    expect(KEYWORD_SETS.POSITIVE_WORDS.has('strong')).toBe(true);
    expect(KEYWORD_SETS.NEGATIVE_WORDS.has('decline')).toBe(true);
  });
});
