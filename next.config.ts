import type { NextConfig } from "next";
import { API_BASE } from "./src/lib/api-base";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_BASE}/api/:path*` }];
  },
};

export default nextConfig;
