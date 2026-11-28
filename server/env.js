// Loads a local .env file in development. Production values come from the host's environment.
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(process.cwd(), '.env');
if (fs.existsSync(file)) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export const config = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  isProd: process.env.NODE_ENV === 'production',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  whatsappToken: process.env.WHATSAPP_TOKEN || '',
  whatsappPhoneId: process.env.WHATSAPP_PHONE_ID || '',
  apple: {
    passTypeId: process.env.APPLE_PASS_TYPE_ID || '',
    teamId: process.env.APPLE_TEAM_ID || '',
    certPem: process.env.APPLE_PASS_CERT_PEM || '',
    keyPem: process.env.APPLE_PASS_KEY_PEM || '',
    wwdrPem: process.env.APPLE_WWDR_PEM || ''
  },
  google: {
    issuerId: process.env.GOOGLE_WALLET_ISSUER_ID || '',
    serviceAccountJson: process.env.GOOGLE_WALLET_SA_JSON || ''
  }
};

if (config.isProd && config.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('WARNING: JWT_SECRET is not set. Set it in the host environment.');
}
