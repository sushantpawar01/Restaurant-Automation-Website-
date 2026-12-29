import React, { useContext, useEffect, useState } from 'react'
import './PlaceOrder.css'
import { StoreContext } from '../../Context/StoreContext'

import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';

const PlaceOrder = () => {
    const {preview,food_list,cartItems,getTotalCartAmount,clearCart} = useContext(StoreContext)
    const [receipt,setReceipt] = useState(null)
    const navigate = useNavigate()
    if (!preview) return <Checkout/>
    return <section className="place-order">
        <div className="place-order-left">
            <h1>{receipt ? 'Demo checkout complete' : 'Demo checkout'}</h1>
            <p>No payment or delivery will be made.</p>
            {receipt ? <p>Demo total ₹{receipt}</p> : <p>Sample address: 12 Example Lane, New Delhi</p>}
            <button className="place-order-submit" onClick={()=>navigate('/')}>Back to menu</button>
        </div>
        {!receipt && getTotalCartAmount()>0 && <div className="place-order-right">
            <h2>Order summary</h2>
            {food_list.filter(i=>cartItems[i._id]).map(i=><p key={i._id}>{i.name} x {cartItems[i._id]} - ₹{i.price*cartItems[i._id]}</p>)}
            <p>Delivery fee ₹5</p><b>Total ₹{getTotalCartAmount()+5}</b><br/>
            <button className="place-order-submit" onClick={()=>{setReceipt(getTotalCartAmount()+5);clearCart()}}>Confirm demo order</button>
        </div>}
    </section>
}

const Checkout = () => {

    const [data, setData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        street: "",
        city: "",
        state: "",
        zipcode: "",
        country: "",
        phone: ""
    })

    const { getTotalCartAmount, token, food_list, cartItems, url, waitForCart, clearCart, logout } = useContext(StoreContext);

    const [sending,setSending] = useState(false)
    const [requestId] = useState(()=>crypto.randomUUID())
    const navigate = useNavigate();

    const onChangeHandler = (event) => {
        const name = event.target.name
        const value = event.target.value
        setData(data => ({ ...data, [name]: value }))
    }

    const placeOrder = async (e) => {
        e.preventDefault()
        if (sending) return
        setSending(true)
        try {
            await waitForCart()
            const items = food_list.filter(i=>cartItems[i._id]).map(({_id})=>({_id,quantity:cartItems[_id]}))
            const response = await axios.post(url+'/api/order/place',{
                requestId, items, address:data, amount:getTotalCartAmount()+5
            },{headers:{token}})
            if (!response.data.success) return toast.error(response.data.message)
            clearCart()
            toast.success('Order placed. Pay on delivery.')
            navigate('/myorders',{replace:true})
        } catch(err) {
            if (err.response?.status===401) {
                logout()
                toast.error('Sign in again to continue.')
            } else toast.error('Check My Orders before retrying if your connection was interrupted.')
        } finally { setSending(false) }
    }

    useEffect(() => {
        if (!token) {
            toast.error("to place an order sign in first")
            navigate('/cart')
        }
        else if (getTotalCartAmount() === 0) {
            navigate('/cart')
        }
    }, [token])

    return (
        <form onSubmit={placeOrder} className='place-order'>
            <div className="place-order-left">
                <p className='title'>Delivery Information</p>
                <div className="multi-field">
                    <input type="text" name='firstName' onChange={onChangeHandler} value={data.firstName} placeholder='First name' required />
                    <input type="text" name='lastName' onChange={onChangeHandler} value={data.lastName} placeholder='Last name' required />
                </div>
                <input type="email" name='email' onChange={onChangeHandler} value={data.email} placeholder='Email address' required />
                <input type="text" name='street' onChange={onChangeHandler} value={data.street} placeholder='Street' required />
                <div className="multi-field">
                    <input type="text" name='city' onChange={onChangeHandler} value={data.city} placeholder='City' required />
                    <input type="text" name='state' onChange={onChangeHandler} value={data.state} placeholder='State' required />
                </div>
                <div className="multi-field">
                    <input type="text" name='zipcode' onChange={onChangeHandler} value={data.zipcode} placeholder='Zip code' required />
                    <input type="text" name='country' onChange={onChangeHandler} value={data.country} placeholder='Country' required />
                </div>
                <input type="text" name='phone' onChange={onChangeHandler} value={data.phone} placeholder='Phone' required />
            </div>
            <div className="place-order-right">
                <div className="cart-total">
                    <h2>Cart Totals</h2>
                    <div>
                        <div className="cart-total-details"><p>Subtotal</p><p>₹{getTotalCartAmount()}</p></div>
                        <hr />
                        <div className="cart-total-details"><p>Delivery Fee</p><p>₹{getTotalCartAmount() === 0 ? 0 : 5}</p></div>
                        <hr />
                        <div className="cart-total-details"><b>Total</b><b>₹{getTotalCartAmount() === 0 ? 0 : getTotalCartAmount() + 5}</b></div>
                    </div>
                </div>
                <button className='place-order-submit' type='submit' disabled={sending}>{sending ? 'Placing order...' : 'Place Order - Cash on Delivery'}</button>
            </div>
        </form>
    )
}

export default PlaceOrder
