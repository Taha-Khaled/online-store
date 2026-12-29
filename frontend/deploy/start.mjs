// Entry point on IIS: the ASP.NET Core Module starts `node start.mjs` and proxies to the port it
// passes in ASPNETCORE_PORT, while the Next.js standalone server listens on PORT.
process.env.PORT = process.env.ASPNETCORE_PORT ?? process.env.PORT ?? '3000'
process.env.HOSTNAME = '127.0.0.1'

await import('./server.js')
