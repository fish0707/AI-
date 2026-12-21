import path from 'path'
import { fileURLToPath } from 'url'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Build the whole site as static HTML in /out, served for free by Cloudflare.
  output: 'export',
  images: { unoptimized: true },
  // This app lives in a subfolder of a repo that has its own lockfile.
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
}

export default nextConfig
