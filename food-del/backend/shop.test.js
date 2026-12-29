import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import express from 'express'
import bcrypt from 'bcrypt'
import { randomUUID } from 'node:crypto'
import Food from './models/foodModel.js'
import shop, {prepareShop} from './shop.js'

test('customer, COD and owner workflow',async t=>{
  const dbName = 'shop_test_'+randomUUID()
  await mongoose.connect('mongodb://127.0.0.1:27017/'+dbName)
  const app = express()
  app.use(express.json(),shop)
  const server = app.listen(0,'127.0.0.1')
  t.after(async()=>{
    server.close()
    if(mongoose.connection.name===dbName) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  await prepareShop()
  const password = randomUUID()
  await mongoose.connection.collection('shopAdmins').insertOne({_id:'owner',password:await bcrypt.hash(password,10)})
  const call = async(path,body,token='')=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method:body?'POST':'GET',headers:{token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined
    })
    return r.json()
  }
  const owner=(await call('admin/login',{password})).token
  assert.ok(owner)
  const account={name:'Test',email:'buyer@example.com',password}
  assert.ok((await call('user/register',account)).success)
  const buyer=(await call('user/login',account)).token
  assert.ok(buyer)
  assert.equal((await call('order/list',null,buyer)).success,false)
  const dish={name:'Salad',category:'Salad',description:'Sample',price:120,photo:'iVBORw0KGgo='}
  assert.equal((await call('food/add',dish,buyer)).success,false)
  assert.ok((await call('food/add',dish,owner)).success)
  const food=await Food.findOne()
  assert.equal(food.photo,undefined)
  const cart={[food.id]:2}
  assert.ok((await call('cart/save',{cart},buyer)).success)
  assert.deepEqual((await call('cart/get',{},buyer)).cartData,cart)
  const address={firstName:'Test',lastName:'Buyer',email:account.email,street:'Example',city:'City',state:'State',zipcode:'110001',country:'India',phone:'1234567890'}
  const body={address,requestId:randomUUID(),items:[{_id:food.id,price:1,quantity:2}],amount:7}
  assert.equal((await call('order/place',body,buyer)).success,false)
  body.amount=245
  const receipt=await call('order/place',body,buyer)
  assert.ok(receipt.success)
  assert.equal((await call('order/place',body,buyer)).orderId,receipt.orderId)
  assert.deepEqual((await call('cart/get',{},buyer)).cartData,{})
  const orders=(await call('order/list',null,owner)).data
  assert.equal(orders.length,1)
  assert.equal(orders[0].amount,245)
  const update={orderId:receipt.orderId,status:'Delivered'}
  assert.equal((await call('order/status',update,buyer)).success,false)
  assert.ok((await call('order/status',update,owner)).success)
  assert.equal((await call('order/userorders',{},buyer)).data[0].status,'Delivered')
  const other=(await call('user/register',{...account,email:'other@example.com'})).token
  assert.deepEqual((await call('order/userorders',{},other)).data,[])
  assert.ok((await call('food/remove',{id:food.id},owner)).success)
  await call('logout',{},owner)
  assert.equal((await call('order/list',null,owner)).success,false)
})
