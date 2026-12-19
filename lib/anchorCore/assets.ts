/**
 * SEP-38 asset identifiers for the EUR(EURC) -> TRY corridor, shared by both
 * anchor deployments. The TRY issuer differs per deployment (each generates
 * its own Testnet issuer keypair), so every helper takes the issuer public
 * key rather than hard-coding one.
 */

/** On-chain Stellar asset identifier, e.g. `stellar:EURC:GB3Q...`. */
export function stellarAsset(code: string, issuer: string): string {
  return `stellar:${code}:${issuer}`;
}

/** Off-chain ISO-4217 fiat identifier, e.g. `iso4217:TRY`. */
export const TRY_OFFCHAIN_ASSET = "iso4217:TRY";

export function eurcAsset(eurcIssuer: string): string {
  return stellarAsset("EURC", eurcIssuer);
}

export function tryStellarAsset(tryIssuer: string): string {
  return stellarAsset("TRY", tryIssuer);
}

/**
 * True for either representation of TRY this anchor understands: the on-chain
 * `stellar:TRY:<issuer>` asset it settles in, or the off-chain `iso4217:TRY`
 * alias used in SEP-38 discovery. Lets the quote/price flow accept the same
 * buy asset the test suite and real clients send.
 */
export function isTryAsset(asset: string, tryIssuer: string): boolean {
  return asset === tryStellarAsset(tryIssuer) || asset === TRY_OFFCHAIN_ASSET;
}
