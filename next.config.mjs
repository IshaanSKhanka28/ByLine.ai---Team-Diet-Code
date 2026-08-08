/** @type {import('next').NextConfig} */
const nextConfig = {
  // pg is a native/server-only dependency; keep it out of any client bundling.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
