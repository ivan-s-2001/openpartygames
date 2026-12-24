import { z } from "zod";

const PrivateLanIp = z.ipv4().refine((ip) => {
  const [a, b] = ip.split(".").map(Number);
  if (a === 10) return true;
  if (b === undefined) return false;
  const ranges = { 172: [16, 31], 192: [168, 168], 100: [64, 127] };
  return Object.entries(ranges).some(([first, range]) => Number(first) === a && b >= (range[0] ?? 256) && b <= (range[1] ?? -1));
});
export const LocalLanConfig = z.object({ ip: PrivateLanIp });

/** A loopback link sends each player to their own phone, not to the host PC. */
export function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "[::1]" || hostname.startsWith("127.");
}

/** The local launcher records its physical IPv4 address, never an arbitrary redirect. */
export function localJoinOrigin(ip: string, currentOrigin: string): string | null {
  const parsed = PrivateLanIp.safeParse(ip);
  if (!parsed.success) return null;
  try {
    const url = new URL(currentOrigin);
    if (!isLoopbackHost(url.hostname)) return null;
    url.hostname = parsed.data;
    return url.origin;
  } catch {
    return null;
  }
}

/** Resolve once before a lobby can paint a QR. No external lookup or test-time network. */
export async function initializeJoinOrigin(): Promise<void> {
  const { origin, hostname } = window.location;
  if (!isLoopbackHost(hostname)) return;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 1200);
  try {
    const response = await fetch("/lan-config.json", { signal: controller.signal, cache: "no-store" });
    if (!response.ok) return;
    const config = LocalLanConfig.safeParse(await response.json());
    if (!config.success) return;
    const resolved = localJoinOrigin(config.data.ip, origin);
    if (resolved !== null) document.documentElement.dataset.joinOrigin = resolved;
  } catch {
    // An ordinary deployment or dev gallery has no generated local configuration.
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getJoinOrigin(): string {
  return document.documentElement.dataset.joinOrigin ?? window.location.origin;
}
