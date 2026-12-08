import { describe, expect, it } from 'vitest';
import { isAllowedSupabaseUrl } from '../supabase';

describe('isAllowedSupabaseUrl', () => {
  it('allows HTTPS in development and production', () => {
    expect(isAllowedSupabaseUrl('https://project.supabase.co', false)).toBe(true);
    expect(isAllowedSupabaseUrl('https://project.supabase.co', true)).toBe(true);
  });

  it('allows HTTP only for loopback during development', () => {
    expect(isAllowedSupabaseUrl('http://127.0.0.1:54321', true)).toBe(true);
    expect(isAllowedSupabaseUrl('http://localhost:54321', true)).toBe(true);
    expect(isAllowedSupabaseUrl('http://127.0.0.1:54321', false)).toBe(false);
    expect(isAllowedSupabaseUrl('http://example.com', true)).toBe(false);
  });

  it('rejects invalid URLs', () => {
    expect(isAllowedSupabaseUrl('not-a-url', true)).toBe(false);
  });
});
