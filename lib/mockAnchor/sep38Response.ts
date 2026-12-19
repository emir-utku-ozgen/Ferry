import { NextResponse } from "next/server";
import type { MockQuote } from "@/lib/mockAnchor/state";

/**
 * Serialises a stored quote as a SEP-38-compliant response: the reference-rate
 * provenance (source / as-of / rate) is moved into X-Reference-Rate-* headers
 * because the SEP-38 quote schema forbids additional body properties. The body
 * carries only protocol fields (id, expires_at, price, total_price, assets,
 * amounts, fee).
 */
export function sep38QuoteResponse(quote: MockQuote, status = 200): NextResponse {
  const { reference_rate, reference_rate_source, reference_rate_as_of, ...body } = quote;
  const headers: Record<string, string> = {};
  if (reference_rate) headers["X-Reference-Rate"] = reference_rate;
  if (reference_rate_source) headers["X-Reference-Rate-Source"] = reference_rate_source;
  if (reference_rate_as_of) headers["X-Reference-Rate-As-Of"] = reference_rate_as_of;
  return NextResponse.json(body, { status, headers });
}
