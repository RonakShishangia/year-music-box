// Seals site/data/year.json: writes its SHA-256 into a memo on Solana devnet.
// Devnet SOL is free test money with no value. The key in .wallet.json is made
// for this one job, is ignored by git, and must never hold real funds.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  Connection, Keypair, PublicKey, Transaction, TransactionInstruction, sendAndConfirmTransaction,
} from '@solana/web3.js';
import { fingerprint, memoFor } from '../site/js/seal.js';

const CLUSTER = 'devnet';
const RPC = 'https://api.devnet.solana.com';
const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const walletFile = new URL('../.wallet.json', import.meta.url);

export function sealTransaction(hash, signer) {
  return new Transaction().add(new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(memoFor(hash), 'utf8'),
  }));
}

function loadWallet() {
  if (existsSync(walletFile)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(walletFile, 'utf8'))));
  const wallet = Keypair.generate();
  writeFileSync(walletFile, JSON.stringify([...wallet.secretKey]), { mode: 0o600 });
  return wallet;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const hash = await fingerprint(readFileSync(new URL('../site/data/year.json', import.meta.url)));
  const wallet = loadWallet();
  const connection = new Connection(RPC, 'confirmed');
  if (!(await connection.getBalance(wallet.publicKey))) {
    console.error(`The seal costs 0.000005 test SOL. Get some free at https://faucet.solana.com for\n  ${wallet.publicKey}\nthen run this again.`);
    process.exit(1);
  }
  const signature = await sendAndConfirmTransaction(connection, sealTransaction(hash, wallet.publicKey), [wallet]);
  writeFileSync(
    new URL('../site/data/seal.json', import.meta.url),
    `${JSON.stringify({ cluster: CLUSTER, rpc: RPC, signature }, null, 1)}\n`,
  );
  console.log(`Sealed ${hash}\nhttps://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`);
}
