// ---------------------------------------------------------------------------
// SDP Compressor — shrinks SDP payloads for QR-code transmission
// ---------------------------------------------------------------------------
// Standard SDP offers are 1500-2500 chars. QR codes become unreliable above
// ~900 chars. This module uses line-prefix substitution + Base64 to shrink.
// ---------------------------------------------------------------------------

/** Map of SDP line prefixes (or full lines) to short codes. */
const LINE_PREFIXES: Record<string, string> = {
  'a=fingerprint:sha-256 ': 'F:',
  'a=extmap-allow-mixed':   'EX',
  'a=ice-options:trickle':  'IT',
  'a=candidate:':           'C:',
  'a=ice-ufrag:':           'U:',
  'a=ice-pwd:':             'P:',
  'a=setup:':               'S:',
  'a=mid:':                 'MI:',
  'a=sctp-port:':           'SP:',
  'a=max-message-size:':    'MM:',
  'a=group:BUNDLE ':        'GB:',
  'a=msid-semantic:':       'MS:',
  'm=application ':         'MA:',
  'c=IN IP4 ':              'CI:',
  's=-':                    'SD',
  't=0 0':                  'TZ'
};

const REVERSE_PREFIXES: Record<string, string> = Object.entries(LINE_PREFIXES)
  .reduce((acc, [original, short]) => {
    acc[short] = original;
    return acc;
  }, {} as Record<string, string>);

// Sort short codes by length descending to prevent partial prefix matches during decompression
const SHORT_CODES = Object.keys(REVERSE_PREFIXES).sort((a, b) => b.length - a.length);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function compressSDP(sdpJson: string): string {
  const parsed: RTCSessionDescriptionInit = JSON.parse(sdpJson);
  const typePrefix = parsed.type === 'offer' ? 'O:' : 'A:';
  const sdp = parsed.sdp ?? '';

  // Process line by line
  const lines = sdp.split('\r\n').filter(Boolean);
  const compressedLines = lines.map(line => {
    for (const [original, short] of Object.entries(LINE_PREFIXES)) {
      if (line.startsWith(original)) {
        return short + line.slice(original.length);
      }
    }
    return line; // no match, leave as is
  });

  const joined = compressedLines.join('|');
  // Use Base64 encoding to make it QR-safe
  return typePrefix + btoa(joined);
}

export function decompressSDP(compressed: string): RTCSessionDescriptionInit {
  compressed = compressed.trim();
  const typePrefix = compressed.slice(0, 2);
  const type: RTCSdpType = typePrefix === 'O:' ? 'offer' : 'answer';
  const encoded = compressed.slice(2);

  const joined = atob(encoded);
  const lines = joined.split('|');

  const decompressedLines = lines.map(line => {
    for (const short of SHORT_CODES) {
      if (line.startsWith(short)) {
        return REVERSE_PREFIXES[short] + line.slice(short.length);
      }
    }
    return line;
  });

  // Re-add the standard SDP line endings
  const sdp = decompressedLines.join('\r\n') + '\r\n';

  return { type, sdp };
}

export function estimateQRComplexity(
  str: string,
): 'low' | 'medium' | 'high' | 'too_large' {
  const len = str.length;
  if (len < 300) return 'low';
  if (len < 600) return 'medium';
  if (len < 900) return 'high';
  return 'too_large';
}
