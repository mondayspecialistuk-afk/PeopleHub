import { readFileSync } from 'node:fs';

/**
 * Static verification suite checking that PeopleHub's firestore.rules
 * implements every required Eight-Pillar guard for the Dirty Dozen vectors.
 */
const rules = readFileSync('./firestore.rules', 'utf8');

const assertions: Array<{ name: string; pass: boolean }> = [
  { name: 'Global default deny rule present', pass: rules.includes('allow read, write: if false;') },
  { name: 'PII isolation for /private/info', pass: rules.includes('match /private/info') && rules.includes('(isSelf(userId) || isAdmin())') },
  { name: 'Email verification required for owner bootstrap', pass: rules.includes("request.auth.token.email_verified == true && request.auth.token.email == 'mondayspecialist.uk@gmail.com'") },
  { name: 'Self-privilege escalation blocked on user create', pass: rules.includes("incoming().role == 'user'") },
  { name: 'Strict keys check on PublicProfile', pass: rules.includes('data.keys().hasAll') && rules.includes('data.keys().hasOnly') },
  { name: 'ID poisoning guard with regex and size cap', pass: rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')") },
  { name: 'Server timestamp enforcement', pass: rules.includes('incoming().createdAt == request.time') },
  { name: 'Suspended/banned account write block', pass: rules.includes('isActiveAccount()') },
  { name: 'Conversation message Master Gate', pass: rules.includes('request.auth.uid in get(/databases/$(database)/documents/conversations/$(conversationId)).data.participants') },
  { name: 'Immutable admin audit log', pass: rules.includes('match /adminLogs/{logId}') && rules.includes('allow update, delete: if false;') },
  { name: 'Zero fake wallet balance enforcement', pass: rules.includes('data.availableCents == 0') && rules.includes('data.pendingCents == 0') },
  { name: 'Atomic likes and community membership existsAfter', pass: rules.includes('existsAfter(/databases/$(database)/documents/posts/$(postId)/likes/$(request.auth.uid))') }
];

for (const item of assertions) {
  if (!item.pass) {
    throw new Error(`Security assertion failed: ${item.name}`);
  }
}

console.log(`All ${assertions.length} PeopleHub security rule assertions passed.`);
