// Prints a new card signing key for the CARD_SIGNING_KEY environment variable (keep it secret),
// and a new pharmacy access code with its PHARMACY_CODES entry.
//   node scripts/card-keys.mjs                 # signing key
//   node scripts/card-keys.mjs "Grace Pharmacy" # access code for one pharmacy
//   node scripts/card-keys.mjs --throwaway      # one-run test key and code, as KEY=value lines (CI only)
import { generateKeyPairSync, randomBytes, createHash } from 'node:crypto';

const name = process.argv[2];
if (name === '--throwaway') {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const code = randomBytes(18).toString('base64url');
  console.log(`CARD_SIGNING_KEY=${JSON.stringify(privateKey.export({ format: 'jwk' }))}`);
  console.log(`PHARMACY_CODES=Smoke Test Pharmacy:${createHash('sha256').update(code).digest('hex')}`);
  console.log(`TEST_ACCESS=${code}`);
} else if (name) {
  const code = randomBytes(18).toString('base64url');
  const hash = createHash('sha256').update(code).digest('hex');
  console.log(`Give this access code to ${name} (shown once):\n  ${code}\n`);
  console.log(`Add this entry to PHARMACY_CODES (entries separated by ;):\n  ${name.replace(/[;:]/g, ' ')}:${hash}`);
} else {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  console.log('Set CARD_SIGNING_KEY to this value (keep it secret):');
  console.log(JSON.stringify(privateKey.export({ format: 'jwk' })));
}
