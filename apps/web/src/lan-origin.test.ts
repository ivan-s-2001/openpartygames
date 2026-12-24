import { describe, expect, it } from "vitest";
import { isLoopbackHost, localJoinOrigin, LocalLanConfig } from "./lan-origin";

describe("local QR origin", () => {
  it("uses the PC's LAN IP but preserves scheme and port", () => {
    expect(localJoinOrigin("192.168.1.123", "http://127.0.0.1:8787")).toBe("http://192.168.1.123:8787");
    expect(localJoinOrigin("10.0.0.5", "https://localhost:8443")).toBe("https://10.0.0.5:8443");
    expect(localJoinOrigin("172.16.0.2", "http://[::1]:8787")).toBe("http://172.16.0.2:8787");
  });
  it("never redirects a real LAN or hosted page", () => {
    expect(localJoinOrigin("192.168.1.123", "http://192.168.8.1:8787")).toBeNull();
    expect(localJoinOrigin("192.168.1.123", "https://openpartygames.org")).toBeNull();
  });
  it("rejects malformed, public, loopback and link-local inputs", () => {
    for (const ip of ["127.0.0.1", "8.8.8.8", "192.168.3.999", "169.254.1.1", "192.168.1.2:9999", "evil.example"]) {
      expect(localJoinOrigin(ip, "http://localhost:8787")).toBeNull();
    }
    expect(LocalLanConfig.safeParse({ ip: null }).success).toBe(false);
    expect(LocalLanConfig.safeParse({ ip: 123 }).success).toBe(false);
    expect(isLoopbackHost("127.0.1.1")).toBe(true);
    expect(isLoopbackHost("localhost")).toBe(true);
    expect(isLoopbackHost("192.168.0.2")).toBe(false);
  });
});
