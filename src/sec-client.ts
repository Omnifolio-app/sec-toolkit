/**
 * Built-in SEC EDGAR client with rate limiting.
 *
 * Uses native fetch — no external HTTP dependencies.
 * Respects SEC Fair Access Policy (~10 req/s, we default to 4).
 *
 * @example
 * ```ts
 * import { createSECClient } from '@omnifolio/sec-toolkit';
 *
 * const client = createSECClient({
 *   userAgent: 'MyApp admin@myapp.com',
 * });
 *
 * const facts = await client.getCompanyFacts('0000320193'); // Apple
 * ```
 */

import type { SECClient, SECClientOptions } from './types';

class SECEdgarClient implements SECClient {
  private readonly userAgent: string;
  private readonly minInterval: number;
  private lastRequestTime = 0;

  constructor(options: SECClientOptions) {
    if (!options.userAgent || !options.userAgent.includes('@')) {
      throw new Error(
        'SEC requires a User-Agent with contact info. ' +
        'Format: "Company Name admin@company.com"'
      );
    }
    this.userAgent = options.userAgent;
    this.minInterval = options.minRequestInterval ?? 250;
  }

  async getCompanyFacts(cik: string): Promise<any> {
    await this.throttle();

    const paddedCik = cik.padStart(10, '0');
    const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${paddedCik}.json`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': this.userAgent,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(
        `SEC EDGAR API error: ${response.status} ${response.statusText} for CIK ${cik}`
      );
    }

    return response.json();
  }

  private async throttle(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;

    if (elapsed < this.minInterval) {
      await new Promise((resolve) => setTimeout(resolve, this.minInterval - elapsed));
    }

    this.lastRequestTime = Date.now();
  }
}

/**
 * Create a built-in SEC EDGAR client with rate limiting.
 */
export function createSECClient(options: SECClientOptions): SECClient {
  return new SECEdgarClient(options);
}
