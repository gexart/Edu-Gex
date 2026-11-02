import { phoneNumberClient, twoFactorClient, usernameClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  basePath: '/auth',
  plugins: [
    phoneNumberClient(),
    twoFactorClient({ onTwoFactorRedirect: () => window.location.assign('/two-factor') }),
    usernameClient(),
  ],
});
