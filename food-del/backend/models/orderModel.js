import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    userId: {type:String,required:true},
    items: { type: Array, required:true},
    amount: { type: Number, required: true},
    address:{type:Object,required:true},
    status: {type:String,default:"Food Processing"},
    date: {type:Date,default:Date.now},
    requestId: String,
    paymentMethod: String,
    payment:{type:Boolean,default:false}
})

orderSchema.index({userId:1,requestId:1},{unique:true,partialFilterExpression:{requestId:{$type:'string'}}})
const orderModel = mongoose.models.order || mongoose.model("order", orderSchema);
export default orderModel;
