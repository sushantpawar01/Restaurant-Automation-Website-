import React from 'react'
import './Navbar.css'
import { assets } from '../../assets/assets'

const Navbar = ({logout}) => {
  return (
    <div className='navbar'>
      <img className='logo' src={assets.logo} alt="" />
      <button onClick={logout}>Sign out</button>
    </div>
  )
}

export default Navbar
