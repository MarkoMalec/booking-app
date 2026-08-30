/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  outputFileTracingRoot: process.cwd(),
  eslint: {
    ignoreDuringBuilds: true,
  },
  async redirects() {
    return [
      // `salon` assumed every customer was one. The segment is now
      // industry-neutral; keep the old links working.
      {
        source:
          "/admin/:businessSlug/:locationSlug/postavke/salon/:path*",
        destination:
          "/admin/:businessSlug/:locationSlug/postavke/poslovanje/:path*",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default config;
