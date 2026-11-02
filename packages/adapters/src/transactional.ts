/**
 * Transactional sends that must happen inside the request (OTP, password reset).
 * They bypass the queue on purpose: queue payloads may not carry phone numbers or emails
 * (data-residency rule), and OTPs must not wait behind bulk traffic.
 *
 * Modes: `log` (local dev, prints a masked line), `sandbox` (staging; only allow-listed
 * recipients), `live` (production). Provider calls are plain fetch (no Node SDKs).
 */
export type DeliveryMode = 'log' | 'sandbox' | 'live';

export interface TransactionalConfig {
  mode: DeliveryMode;
  msg91?: { authKey: string; otpTemplateId: string; senderId?: string };
  resend?: { apiKey: string; from: string };
  sandboxAllow?: string[];
  fetch?: typeof fetch;
  /** Test hook: receives what would have been sent in log mode. */
  onLog?: (entry: { channel: 'sms' | 'email'; to: string; text: string }) => void;
}

export const maskPhone = (p: string) => p.replace(/^(\+\d{2})\d{6}(\d{4})$/, '$1******$2');
export const maskEmail = (e: string) => e.replace(/^(.).*(@.*)$/, '$1***$2');

export function transactional(cfg: TransactionalConfig) {
  const f = cfg.fetch ?? fetch;
  const allowed = (to: string) => cfg.mode !== 'sandbox' || (cfg.sandboxAllow ?? []).includes(to);

  return {
    /** MSG91 OTP API with a DLT-approved OTP template (template id from the registry). */
    async sendOtp(phone: string, code: string): Promise<void> {
      if (cfg.mode === 'log' || !allowed(phone)) {
        cfg.onLog?.({ channel: 'sms', to: phone, text: code });
        console.log(
          JSON.stringify({
            level: 'info',
            msg: 'otp (not sent)',
            to: maskPhone(phone),
            mode: cfg.mode,
          }),
        );
        return;
      }
      if (!cfg.msg91) throw new Error('MSG91 is not configured');
      const res = await f('https://control.msg91.com/api/v5/otp', {
        method: 'POST',
        headers: { authkey: cfg.msg91.authKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          template_id: cfg.msg91.otpTemplateId,
          mobile: phone.replace(/^\+/, ''),
          otp: code,
        }),
      });
      if (!res.ok) throw new Error(`MSG91 OTP failed: ${res.status}`);
    },

    async sendEmail(to: string, subject: string, html: string): Promise<void> {
      if (cfg.mode === 'log' || !allowed(to)) {
        cfg.onLog?.({ channel: 'email', to, text: subject });
        console.log(
          JSON.stringify({
            level: 'info',
            msg: 'email (not sent)',
            to: maskEmail(to),
            subject,
            mode: cfg.mode,
          }),
        );
        return;
      }
      if (!cfg.resend) throw new Error('Resend is not configured');
      const res = await f('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${cfg.resend.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ from: cfg.resend.from, to: [to], subject, html }),
      });
      if (!res.ok) throw new Error(`Resend failed: ${res.status}`);
    },
  };
}

export type Transactional = ReturnType<typeof transactional>;
