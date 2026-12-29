import {createContext, useEffect, useRef, useState} from 'react'
import {menu_list} from '../assets/assets'
import axios from 'axios'
import {toast} from 'react-toastify'

export const StoreContext = createContext(null)
const url = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const tokenKey = 'tomato-customer'
const guestKey = 'tomato-guest-cart'

export default function StoreContextProvider({children}) {
    const [food_list,setFoodList] = useState([])
    const [cartItems,setCartItems] = useState({})
    const [token,setToken] = useState('')
    const [preview,setPreview] = useState(false)
    const [loading,setLoading] = useState(true)
    const [error,setError] = useState(false)
    const queue = useRef(Promise.resolve())
    const cart = useRef({})

    function replaceCart(items) {
        cart.current = items
        setCartItems(items)
    }
    function logout() {
        if (token) axios.post(url+'/api/logout',{}, {headers:{token}}).catch(()=>{})
        localStorage.removeItem(tokenKey)
        setToken('')
        replaceCart({})
    }
    function save(items, session) {
        if (!session) {
            localStorage.setItem(guestKey,JSON.stringify(items))
            return
        }
        queue.current = queue.current.then(async()=>{
            const r = await axios.post(url+'/api/cart/save',{cart:items},{headers:{token:session}})
            if (!r.data.success) throw Error()
        }).catch(err=>{
            if (err.response?.status===401) logout()
            toast.error('Cart could not be saved. Please sign in again.')
        })
        return queue.current
    }
    async function signIn(session, menu=food_list) {
        const {data} = await axios.post(url+'/api/cart/get',{}, {headers:{token:session}})
        if (!data.success) throw Error()
        const merged = {}
        for (const {_id} of menu) {
            const n = (data.cartData[_id]||0)+(cart.current[_id]||0)
            if (n>0) merged[_id]=Math.min(n,99)
        }
        const guest = Object.keys(cart.current).length>0
        replaceCart(merged)
        localStorage.setItem(tokenKey,session)
        localStorage.removeItem(guestKey)
        setToken(session)
        if (guest) await save(merged,session)
    }
    useEffect(()=>{
        async function start() {
            try {
                const [{data},health] = await Promise.all([
                    axios.get(url+'/api/food/list',{timeout:90000}),
                    axios.get(url+'/health',{timeout:90000})
                ])
                const ready = health.data.checkout === 'cod'
                setPreview(!ready)
                if (!data.success) throw Error()
                setFoodList(data.data)
                const session = localStorage.getItem(tokenKey)
                if (ready && session) {
                    try { await signIn(session,data.data) }
                    catch (err) {
                        if (err.response?.status!==401) throw err
                        localStorage.removeItem(tokenKey)
                        toast.info('Please sign in again.')
                    }
                } else {
                    const guest = JSON.parse(localStorage.getItem(guestKey)||'{}')
                    replaceCart(Object.fromEntries(data.data.filter(i=>Number.isInteger(guest[i._id]) && guest[i._id]>0)
                        .map(i=>[i._id,Math.min(guest[i._id],99)])))
                }
            } catch { setError(true) }
            finally { setLoading(false) }
        }
        start()
    },[])
    useEffect(()=>{
        if (!preview) return
        const timer = setInterval(async()=>{
            if (document.hidden || location.pathname==='/order') return
            const health = await axios.get(url+'/health',{timeout:15000}).catch(()=>null)
            if (health?.data?.checkout==='cod') setPreview(false)
        },30000)
        return ()=>clearInterval(timer)
    },[preview])
    function change(id,delta) {
        const items = {...cart.current}
        const n = (items[id]||0)+delta
        if(n>99) return toast.info('Maximum 99 per dish.')
        if(n>0) items[id]=n
        else delete items[id]
        replaceCart(items)
        save(items,token)
    }
    const getTotalCartAmount = () => food_list.reduce((sum,i)=>sum+i.price*(cartItems[i._id]||0),0)
    return <StoreContext.Provider value={{url,food_list,menu_list,cartItems,token,signIn,logout,preview,loading,error,
        addToCart:id=>change(id,1),removeFromCart:id=>change(id,-1),getTotalCartAmount,
        waitForCart:()=>queue.current, clearCart:()=>{localStorage.removeItem(guestKey);replaceCart({})}}}>
        {children}
    </StoreContext.Provider>
}
