// The seal is a SHA-256 fingerprint of year.json, written to Solana in a memo.
// Shared by the page (which checks it) and scripts/seal.mjs (which writes it).

const PREFIX = 'year-music-box:v1:sha256:';

export async function fingerprint(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const memoFor = (hash) => PREFIX + hash;

/** Reads the fingerprint out of a jsonParsed getTransaction result, or null. */
export function hashFromTransaction(tx) {
  if (!tx || tx.meta?.err) return null;
  const memo = tx.transaction.message.instructions.find(
    (i) => i.program === 'spl-memo' && typeof i.parsed === 'string' && i.parsed.startsWith(PREFIX),
  );
  return memo ? memo.parsed.slice(PREFIX.length) : null;
}

export async function readSeal({ rpc, signature }, fetcher = fetch) {
  const res = await fetcher(rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'getTransaction',
      params: [signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }],
    }),
  });
  if (!res.ok) throw new Error(`Solana answered ${res.status}`);
  const { result, error } = await res.json();
  if (error) throw new Error(error.message);
  return result && { hash: hashFromTransaction(result), blockTime: result.blockTime };
}
