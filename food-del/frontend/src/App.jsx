import React, { useState } from 'react'
import Home from './pages/Home/Home'
import Footer from './components/Footer/Footer'
import Navbar from './components/Navbar/Navbar'
import { Route, Routes } from 'react-router-dom'
import Cart from './pages/Cart/Cart'
import LoginPopup from './components/LoginPopup/LoginPopup'
import PlaceOrder from './pages/PlaceOrder/PlaceOrder'
import MyOrders from './pages/MyOrders/MyOrders'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {StoreContext} from './Context/StoreContext'

const App = () => {

  const {loading,error}=React.useContext(StoreContext)
  const [showLogin,setShowLogin] = useState(false);

  return (
    <>
    <ToastContainer/>
    {showLogin?<LoginPopup setShowLogin={setShowLogin}/>:<></>}
      <div className='app'>
        <Navbar setShowLogin={setShowLogin}/>
        {loading ? <p style={{margin:"60px 0"}}>Loading the live menu... This can take a minute.</p> : error ? <button onClick={()=>location.reload()}>Could not load the menu. Try again</button> : <Routes>
          <Route path='/' element={<Home />}/>
          <Route path='/cart' element={<Cart signIn={()=>setShowLogin(true)} />}/>
          <Route path='/order' element={<PlaceOrder />}/>
          <Route path='/myorders' element={<MyOrders />}/>
        </Routes>}
      </div>
      <Footer />
    </>
  )
}

export default App
