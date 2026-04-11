import { describe, it, expect, vi } from 'vitest';
import { createSECClient } from './sec-client';

describe('createSECClient', () => {
  it('throws if userAgent lacks email contact', () => {
    expect(() => createSECClient({ userAgent: 'NoContact' })).toThrow('User-Agent');
  });

  it('creates a client with valid userAgent', () => {
    const client = createSECClient({ userAgent: 'TestApp admin@test.com' });
    expect(client).toBeDefined();
    expect(typeof client.getCompanyFacts).toBe('function');
  });
});
