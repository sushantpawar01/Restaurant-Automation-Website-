import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { connectDB } from './config/db.js'
import { listFood } from './controllers/foodController.js'

// Keep the public catalog independent of the legacy admin and payment routes.
const app = express()
const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
app.use(cors({ origin: origins }))
app.get('/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1
  res.status(connected ? 200 : 503).json({ connected })
})
app.get('/api/food/list', listFood)
app.use('/images', express.static('uploads', { index: false }))

try {
  await connectDB()
  app.listen(process.env.PORT || 4000, '0.0.0.0')
} catch (error) {
  console.error('Catalog database connection failed', error.name)
  process.exit(1)
}
