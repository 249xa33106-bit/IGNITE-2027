import QRCode from "qrcode";

/**
 * Build the verification URL embedded inside the QR code.
 * Contains ONLY an opaque signed pass token — zero PII.
 */
export function buildQrVerificationUrl(passToken: string): string {
  let rawBase =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3001");
  rawBase = rawBase.trim().replace(/\/$/, "");
  if (!/^https?:\/\//i.test(rawBase)) {
    rawBase = `https://${rawBase}`;
  }
  return `${rawBase}/verify-pass/${passToken}`;
}

/**
 * Generate a QR code as a Data URL (PNG base64) for UI display and PDF passes.
 */
export async function generateQrDataUrl(passToken: string): Promise<string> {
  const url = buildQrVerificationUrl(passToken);
  return QRCode.toDataURL(url, {
    width: 320,
    margin: 2,
    color: {
      dark: "#10213A",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "H",
  });
}

/**
 * Generate a QR code as a PNG Buffer for email attachments.
 */
export async function generateQrBuffer(passToken: string): Promise<Buffer> {
  const url = buildQrVerificationUrl(passToken);
  return QRCode.toBuffer(url, {
    width: 360,
    margin: 2,
    color: {
      dark: "#10213A",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "H",
  });
}
