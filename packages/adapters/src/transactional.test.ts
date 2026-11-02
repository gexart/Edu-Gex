import { describe, expect, it } from 'vitest';
import { maskEmail, maskPhone, transactional } from './transactional';

describe('transactional sends', () => {
  it('masks recipients in logs', () => {
    expect(maskPhone('+919830012345')).toBe('+91******2345');
    expect(maskEmail('principal@school.in')).toBe('p***@school.in');
  });

  it('log mode never calls a provider', async () => {
    const calls: string[] = [];
    const log: string[] = [];
    const t = transactional({
      mode: 'log',
      fetch: (async (u: string) => (calls.push(u), new Response('{}'))) as unknown as typeof fetch,
      onLog: (e) => log.push(e.to),
    });
    await t.sendOtp('+919830012345', '123456');
    expect(calls).toEqual([]);
    expect(log).toEqual(['+919830012345']);
  });

  it('sandbox mode only sends to allow-listed recipients', async () => {
    const calls: string[] = [];
    const t = transactional({
      mode: 'sandbox',
      sandboxAllow: ['+919830000001'],
      msg91: { authKey: 'k', otpTemplateId: 'tpl' },
      fetch: (async (u: string) => (calls.push(u), new Response('{}'))) as unknown as typeof fetch,
    });
    await t.sendOtp('+919830099999', '1');
    await t.sendOtp('+919830000001', '2');
    expect(calls).toEqual(['https://control.msg91.com/api/v5/otp']);
  });

  it('live mode surfaces provider failures', async () => {
    const t = transactional({
      mode: 'live',
      msg91: { authKey: 'k', otpTemplateId: 'tpl' },
      fetch: (async () => new Response('no', { status: 401 })) as unknown as typeof fetch,
    });
    await expect(t.sendOtp('+919830000001', '1')).rejects.toThrow(/401/);
  });
});
