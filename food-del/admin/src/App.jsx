import {useEffect,useState} from 'react'
import Navbar from './components/Navbar/Navbar'
import Sidebar from './components/Sidebar/Sidebar'
import {Route, Routes, Navigate} from 'react-router-dom'
import Add from './pages/Add/Add'
import List from './pages/List/List'
import Orders from './pages/Orders/Orders'
import { ToastContainer,toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import axios from 'axios'
import {assets,url} from './assets/assets'

const key = 'tomato-admin'
axios.interceptors.request.use(config=>{
  if (config.url.startsWith(url+'/api/') && sessionStorage.getItem(key))
    config.headers.token = sessionStorage.getItem(key)
  return config
})
axios.interceptors.response.use(response=>response,error=>{
  if(error.response?.status===401){
    sessionStorage.removeItem(key)
    window.dispatchEvent(new Event('admin-expired'))
  }
  return {data:{success:false,message:'Unable to reach the service. Please try again.'}}
})

export default function App(){
  const [signedIn,setSignedIn] = useState(false)
  const [busy,setBusy] = useState(Boolean(sessionStorage.getItem(key)))
  useEffect(()=>{
    const expire=()=>setSignedIn(false)
    window.addEventListener('admin-expired',expire)
    if(sessionStorage.getItem(key)) axios.get(url+'/api/admin/session').then(({data})=>{
      setSignedIn(data.success)
      setBusy(false)
    })
    return ()=>window.removeEventListener('admin-expired',expire)
  },[])
  async function login(e){
    e.preventDefault()
    setBusy(true)
    const form = e.currentTarget
    const health = await axios.get(url+'/health')
    if (health.data.checkout !== 'cod') {
      setBusy(false)
      return toast.error('Admin service is starting. Please retry shortly.')
    }
    const password = new FormData(form).get('password')
    const {data} = await axios.post(url+'/api/admin/login',{password})
    if (data.success) {
      sessionStorage.setItem(key,data.token)
      setSignedIn(true)
    } else toast.error(data.message)
    setBusy(false)
  }
  async function logout(){
    await axios.post(url+'/api/logout',{})
    sessionStorage.removeItem(key)
    setSignedIn(false)
  }
  return <div className="app">
    <ToastContainer/>
    {!signedIn ? <form className="owner-login" onSubmit={login}>
      <img src={assets.logo} alt="Tomato" width="145"/>
      <h1>Admin sign in</h1>
      <label htmlFor="password">Admin password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required/>
      <button disabled={busy}>{busy?'Connecting…':'Sign in'}</button>
      <a href="/">Back to storefront</a>
    </form> : <>
      <Navbar logout={logout}/>
      <hr/>
      <div className="app-content">
        <Sidebar/>
        <Routes>
          <Route path="/add" element={<Add/>}/>
          <Route path="/list" element={<List/>}/>
          <Route path="/orders" element={<Orders/>}/>
          <Route path="*" element={<Navigate replace to="/orders"/>}/>
        </Routes>
      </div>
    </>}
  </div>
}
