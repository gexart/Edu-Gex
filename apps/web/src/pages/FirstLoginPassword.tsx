import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input, Field, Card } from '@edugex/ui';
import { Lock, ShieldAlert } from 'lucide-react';
import { api, ApiError } from '../lib/api';

export function FirstLoginPassword() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/first-login-password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });

      await qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      navigate({ to: '/' });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Failed to update password.');
      } else {
        setErrorMessage('An unexpected error occurred.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center p-6">
      <Card className="max-w-md w-full p-8 border border-[var(--hairline)]">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-[var(--radius-sm)] bg-[var(--brass-soft)] border border-[var(--brass)]/40 flex items-center justify-center text-[var(--brass)]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-medium text-[var(--ink)]">Change Temporary Password</h1>
            <p className="text-xs text-[var(--muted-ink)]">First-time login security verification</p>
          </div>
        </div>

        <div className="mb-6 p-3 bg-[var(--brass-soft)]/50 border border-[var(--brass)]/30 rounded-[var(--radius-sm)] text-xs text-[var(--ink)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--brass)] shrink-0 mt-0.5" />
          <span>
            Institutional policy requires you to change your temporary password on your first login before accessing school data.
          </span>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded-[var(--radius-sm)] text-xs text-[var(--oxblood)] font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="current-pw" label="Current Temporary Password" required>
            <Input
              id="current-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </Field>

          <Field id="new-pw" label="New Password (min 8 characters)" required>
            <Input
              id="new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </Field>

          <Field id="confirm-pw" label="Confirm New Password" required>
            <Input
              id="confirm-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </Field>

          <div className="pt-2">
            <Button type="submit" variant="primary" loading={loading} className="w-full">
              Update Password & Continue
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

