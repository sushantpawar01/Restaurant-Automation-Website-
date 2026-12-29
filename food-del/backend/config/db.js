import mongoose from "mongoose";

export const  connectDB = async () =>{
    if (process.env.NODE_ENV === "production" && !process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is required in production")
    }
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/food-del", { dbName: "food-del" })
    console.log("DB Connected")
}
