import express from 'express'
import bcrypt from 'bcrypt'
import validator from 'validator'
import { createHash, randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import Food from './models/foodModel.js'
import User from './models/userModel.js'
import Order from './models/orderModel.js'

const shop = express.Router()
const db = name => mongoose.connection.collection(name)
const digest = value => createHash('sha256').update(value).digest('hex')
const id = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value)
const field = (value, max=100) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const fail = (res, message) => res.json({success:false, message})
const route = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next)

export async function prepareShop() {
  await Promise.all([
    User.init(), Order.init(),
    db('shopSessions').createIndex({expires:1}, {expireAfterSeconds:0}),
    db('shopLimits').createIndex({expires:1}, {expireAfterSeconds:0})
  ])
}

shop.use('/api', (req,res,next) => {
  res.set('Cache-Control','no-store')
  next()
})
const limit = (group, max) => route(async (req,res,next) => {
  const bucket = Math.floor(Date.now()/600000)
  const key = digest(group + ':' + req.ip + ':' + bucket)
  const result = await db('shopLimits').findOneAndUpdate({_id:key},
    {$inc:{count:1}, $setOnInsert:{expires:new Date((bucket+1)*600000)}},
    {upsert:true,returnDocument:'after',includeResultMetadata:false})
  if (result.count > max) return fail(res,'Too many attempts. Try again in 10 minutes.')
  next()
})

async function signIn(res, role, userId) {
  const token = randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + (role === 'admin' ? 8 : 168)*3600000)
  await db('shopSessions').insertOne({_id:digest(token),role,userId,expires})
  res.json({success:true,token})
}
const requireRole = role => route(async (req,res,next) => {
  const token = req.get('token') || ''
  const session = /^[a-f0-9]{64}$/.test(token) && await db('shopSessions').findOne({
    _id:digest(token),role,expires:{$gt:new Date()}
  })
  if (!session) return res.status(401).json({success:false,message:'Please sign in again.'})
  req.session = session
  next()
})
const admin = requireRole('admin')
const customer = requireRole('customer')

shop.post('/api/admin/login',limit('admin',12),route(async (req,res) => {
  const {password} = req.body
  const account = await db('shopAdmins').findOne({_id:'owner'})
  if (!account || !field(password,72) || !await bcrypt.compare(password,account.password))
    return fail(res,'Invalid admin password.')
  await signIn(res,'admin','owner')
}))
shop.get('/api/admin/session',admin,(req,res)=>res.json({success:true}))
shop.post('/api/logout',route(async (req,res) => {
  await db('shopSessions').deleteOne({_id:digest(req.get('token') || '')})
  res.json({success:true})
}))

shop.post(['/api/user/register','/api/user/login'],limit('customer',30),route(async (req,res) => {
  const {name,password} = req.body
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  if (!validator.isEmail(email) || !field(password,72) || password.length<8 || Buffer.byteLength(password)>72)
    return fail(res,'Enter a valid email and a password of 8 to 72 bytes.')
  let user = await User.findOne({email})
  if (req.path.endsWith('/register')) {
    if (user || !field(name)) return fail(res,'Check your name or sign in with your existing account.')
    user = await User.create({name:name.trim(),email,password:await bcrypt.hash(password,12)})
  } else if (!user || !await bcrypt.compare(password,user.password)) {
    return fail(res,'Incorrect email or password.')
  }
  await signIn(res,'customer',String(user._id))
}))

shop.post('/api/cart/get',customer,route(async (req,res) => {
  const user = await User.findById(req.session.userId)
  res.json({success:true,cartData:user.cartData || {}})
}))
shop.post('/api/cart/save',customer,route(async (req,res) => {
  const cart = req.body.cart
  if (!cart || typeof cart !== 'object' || Array.isArray(cart) || Object.keys(cart).length>100 ||
      !Object.entries(cart).every(([key,n])=>id(key)&&Number.isInteger(n)&&n>0&&n<=99))
    return fail(res,'Invalid cart.')
  await User.updateOne({_id:req.session.userId},{$set:{cartData:cart}})
  res.json({success:true})
}))

shop.post('/api/order/place',customer,limit('orders',15),route(async (req,res) => {
  const {address,items,requestId,amount} = req.body
  const userId = req.session.userId
  const fields = ['firstName','lastName','email','street','city','state','zipcode','country','phone']
  if (!address || !fields.every(k=>field(address[k],200)) || !validator.isEmail(address.email)
      || !/^[+\d][\d ()-]{6,20}$/.test(address.phone) || !validator.isUUID(String(requestId),4))
    return fail(res,'Check your delivery details and phone number.')
  if (!Array.isArray(items) || !items.length || items.length>100 ||
      !items.every(i=>id(i?._id)&&Number.isInteger(i.quantity)&&i.quantity>0&&i.quantity<=99))
    return fail(res,'Invalid quantities. Check your cart.')
  const foods = await Food.find({_id:{$in:items.map(i=>i._id)}})
  if (foods.length!==items.length) return fail(res,'Menu changed. Refresh your cart.')
  const lines = foods.map(({_id,name,price})=>({_id,name,price,quantity:items.find(i=>i._id===String(_id)).quantity}))
  const total = lines.reduce((sum,item)=>sum+item.price*item.quantity,5)
  if (total!==amount) return fail(res,'Prices changed. Refresh your cart.')
  const order = await Order.findOneAndUpdate({userId,requestId},{$setOnInsert:{
    userId,requestId,items:lines,amount:total,date:new Date(),paymentMethod:'COD',
    address:Object.fromEntries(fields.map(k=>[k,address[k].trim()]))
  }},{upsert:true,new:true,runValidators:true})
  await User.updateOne({_id:userId},{$set:{cartData:{}}})
  res.json({success:true,orderId:order._id,amount:order.amount})
}))
shop.post('/api/order/userorders',customer,route(async (req,res)=>{
  const data = await Order.find({userId:req.session.userId}).select('-address').sort({date:-1})
  res.json({success:true,data})
}))
shop.get('/api/order/list',admin,route(async (req,res)=>{
  res.json({success:true,data:await Order.find().sort({date:-1})})
}))
shop.post('/api/order/status',admin,route(async (req,res)=>{
  const {orderId,status} = req.body
  if (!id(orderId) || !['Food Processing','Out for delivery','Delivered'].includes(status))
    return fail(res,'Invalid status.')
  const order = await Order.findByIdAndUpdate(orderId,{status})
  res.json({success:Boolean(order)})
}))

shop.post('/api/food/add',admin,express.json({limit:'3mb'}),route(async (req,res)=>{
  const {name,description,category,price,photo} = req.body
  if (!field(name)||!field(description,1000)||!field(category)||!Number.isSafeInteger(price)||price<1||price>100000)
    return fail(res,'Use a whole rupee price and complete all fields.')
  const data = Buffer.from(typeof photo==='string'?photo:'','base64')
  const png = data.subarray(0,8).toString('hex')==='89504e470d0a1a0a'
  const jpg = data.subarray(0,3).toString('hex')==='ffd8ff'
  if ((!png&&!jpg)||data.length>2097152) return fail(res,'Choose a PNG or JPEG under 2 MB.')
  const food = new Food({name,description,category,price,photo:data})
  food.image = String(food._id)+(png?'.png':'.jpg')
  await food.save()
  res.json({success:true,message:'Dish added.'})
}))
shop.get('/images/:image',route(async (req,res,next)=>{
  const image = req.params.image
  if (!/^[a-f0-9]{24}\.(png|jpg)$/.test(image)) return next()
  const food = await Food.findOne({image}).select('+photo')
  if (!food?.photo) return res.sendStatus(404)
  res.set('X-Content-Type-Options','nosniff').type(image.endsWith('.png')?'png':'jpg').send(Buffer.from(food.photo))
}))
shop.post('/api/food/remove',admin,route(async (req,res)=>{
  if (!id(req.body.id)) return fail(res,'Invalid dish.')
  const food = await Food.findByIdAndDelete(req.body.id)
  res.json({success:Boolean(food),message:food?'Dish removed.':'Dish unavailable.'})
}))
shop.use((err,req,res,next)=>{
  console.error('Shop request failed',err.name,err.code)
  res.status(err.status===413?413:500).json({success:false,message:'Request failed. Please try again.'})
})
export default shop
