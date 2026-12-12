/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  outputFileTracingRoot: process.cwd(),
  async redirects() {
    return [
      // `salon` assumed every customer was one. The segment is now
      // industry-neutral; keep the old links working.
      {
        source: "/admin/:businessSlug/:locationSlug/postavke/salon/:path*",
        destination:
          "/admin/:businessSlug/:locationSlug/postavke/poslovanje/:path*",
        permanent: true,
      },
      // Settings moved behind one Postavke entry; services left it for the
      // sidebar. Old bookmarks and e-mailed links keep working.
      ...[
        ["ovlasti", "postavke/ovlasti"],
        ["lokacije", "postavke/lokacije"],
        ["postavke/poslovanje/identitet", "postavke/poslovanje/brend"],
        ["postavke/poslovanje/usluge", "usluge"],
      ].map(([from, to]) => ({
        source: `/admin/:businessSlug/:locationSlug/${from}`,
        destination: `/admin/:businessSlug/:locationSlug/${to}`,
        permanent: true,
      })),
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
