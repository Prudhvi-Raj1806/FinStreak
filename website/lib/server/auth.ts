import { adminAuth } from "@/lib/server/firebase-admin";

export interface Identity {
  uid: string;
  /** True for guest (anonymous) sign-ins, which need no email or password. */
  anonymous: boolean;
}

/** Returns the signed-in user from a Firebase ID token, or null. */
export async function identityFromRequest(request: Request): Promise<Identity | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid, anonymous: decoded.firebase?.sign_in_provider === "anonymous" };
  } catch {
    return null;
  }
}

/** Returns the signed-in user's uid from a Firebase ID token, or null. */
export async function uidFromRequest(request: Request): Promise<string | null> {
  return (await identityFromRequest(request))?.uid ?? null;
}
