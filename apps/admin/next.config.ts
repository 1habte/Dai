import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Avatar photos are served from Supabase Storage's public bucket URLs.
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
};

export default nextConfig;
