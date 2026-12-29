import 'dotenv/config'
if (process.env.NODE_ENV !== 'production') {
  process.env.ALLOWED_ORIGINS ||= 'http://localhost:5173,http://localhost:5174'
}
await import('./catalog.js')
