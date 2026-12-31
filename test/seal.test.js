import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Keypair } from '@solana/web3.js';
import { fingerprint, hashFromTransaction, memoFor, readSeal } from '../site/js/seal.js';
import { sealTransaction } from '../scripts/seal.mjs';

const bytes = (text) => new TextEncoder().encode(text);
const txWith = (memo, err = null) => ({
  blockTime: 1, meta: { err }, transaction: { message: { instructions: [{ program: 'spl-memo', parsed: memo }] } },
});

test('fingerprint is SHA-256, and one changed character changes it', async () => {
  assert.equal(await fingerprint(bytes('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.notEqual(await fingerprint(bytes('10:01')), await fingerprint(bytes('10:02')));
});

test('a memo round-trips; failed and foreign transactions are rejected', () => {
  assert.equal(hashFromTransaction(txWith(memoFor('f00d'))), 'f00d');
  assert.equal(hashFromTransaction(txWith(memoFor('f00d'), { InstructionError: [] })), null);
  assert.equal(hashFromTransaction(txWith('hello')), null);
  assert.equal(hashFromTransaction(null), null);
});

test('readSeal reports a missing transaction, a found one and an RPC failure', async () => {
  const answer = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 429, json: async () => body });
  const seal = { rpc: 'x', signature: 'y' };
  assert.equal(await readSeal(seal, answer({ result: null })), null);
  assert.deepEqual(await readSeal(seal, answer({ result: txWith(memoFor('f00d')) })), { hash: 'f00d', blockTime: 1 });
  await assert.rejects(readSeal(seal, answer({}, false)), /429/);
});

test('the seal transaction signs, serialises and carries the memo', () => {
  const wallet = Keypair.generate();
  const tx = sealTransaction('f00d', wallet.publicKey);
  tx.recentBlockhash = Keypair.generate().publicKey.toBase58();
  tx.feePayer = wallet.publicKey;
  tx.sign(wallet);
  assert.ok(tx.verifySignatures());
  assert.equal(tx.instructions[0].data.toString(), memoFor('f00d'));
  assert.ok(tx.serialize().length < 1232);
});
