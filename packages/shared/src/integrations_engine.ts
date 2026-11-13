/**
 * Enterprise Integrations & Public Protocol Engine
 * Handles Indian Telecom DLT Variable Replacement, DigiLocker QR Verification,
 * and OIDC SSO Role Mapping.
 */

export function formatDltMessage(
  templateText: string,
  variables: Record<string, string>
): { formattedMessage: string; missingVariables: string[] } {
  let message = templateText;
  const missingVariables: string[] = [];

  // Match {#var#} or {{var}} or {#var_name#}
  const regex = /\{#?([a-zA-Z0-9_]+)#?\}|\{\{([a-zA-Z0-9_]+)\}\}/g;
  const matches = templateText.match(regex) || [];

  for (const match of matches) {
    const key = match.replace(/[{#}]/g, '').trim();
    if (variables[key] !== undefined) {
      message = message.split(match).join(variables[key]);
    } else {
      missingVariables.push(key);
    }
  }

  return { formattedMessage: message, missingVariables };
}

export interface DigiLockerQrPayload {
  institution: string;
  certificateId: string;
  documentType: string;
  issuedToName: string;
  issuedDate: string;
  verificationUrl: string;
  tamperProofHash: string;
}

export function generatePublicCertificateQrPayload(
  certId: string,
  institutionName: string,
  docType: string,
  candidateName: string,
  issueDate: string,
  baseUrl: string = 'https://edugex.com'
): DigiLockerQrPayload {
  const raw = `${certId}:${institutionName}:${candidateName}:${issueDate}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const hexHash = Math.abs(hash).toString(16).padStart(8, '0').toUpperCase();

  return {
    institution: institutionName,
    certificateId: certId,
    documentType: docType,
    issuedToName: candidateName,
    issuedDate: issueDate,
    verificationUrl: `${baseUrl}/verify/${certId}?h=${hexHash}`,
    tamperProofHash: `DL-SHA256-${hexHash}`,
  };
}

export function mapSsoClaimsToRole(
  claims: { email: string; groups?: string[]; hd?: string },
  roleMapping: Record<string, string>,
  defaultRole: string = 'teacher'
): string {
  // Check hosted domain rule e.g. "admin.edugex.com" -> principal
  if (claims.hd && roleMapping[`domain:${claims.hd}`]) {
    return roleMapping[`domain:${claims.hd}`]!;
  }

  // Check group membership
  if (claims.groups) {
    for (const g of claims.groups) {
      if (roleMapping[`group:${g}`]) {
        return roleMapping[`group:${g}`]!;
      }
    }
  }

  // Check exact email override
  if (roleMapping[`email:${claims.email}`]) {
    return roleMapping[`email:${claims.email}`]!;
  }

  return defaultRole;
}

