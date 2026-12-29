import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { connectDB } from './config/db.js'
import { listFood } from './controllers/foodController.js'

import shop, { prepareShop } from './shop.js'

const app = express()
app.set('trust proxy', 1)
const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
app.use(cors({ origin: origins }))
app.use((req,res,next) => req.path === '/api/food/add' ? next() : express.json()(req,res,next))
app.get('/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1
  res.status(connected ? 200 : 503).json({ connected, checkout:'cod' })
})
app.get('/api/food/list', listFood)
app.use(shop)
app.use('/images', express.static('uploads', { index: false }))

try {
  await connectDB()
  await prepareShop()
  app.listen(process.env.PORT || 4000, '0.0.0.0')
} catch (error) {
  console.error('Catalog database connection failed', error.name)
  process.exit(1)
}
