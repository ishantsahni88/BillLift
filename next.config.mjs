const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        // Uploaded files are user-controlled content: never let browsers
        // sniff them into HTML/JS execution.
        source: '/uploads/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Content-Security-Policy', value: "default-src 'none'; sandbox" },
        ],
      },
    ]
  },
}

export default nextConfig
