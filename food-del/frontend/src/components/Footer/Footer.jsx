import React from 'react'
import './Footer.css'
import { assets } from '../../assets/assets'

const Footer = () => {
  return (
    <div className='footer' id='footer'>
      <div className="footer-content">
        <div className="footer-content-left">
            <img src={assets.logo} alt="" />
            <p>From a quick lunch for one to dinner for the whole family, Tomato brings your favorite dishes to your door. Browse the menu, place your order, and track it along the way.</p>
            <div className="footer-social-icons">
                <img src={assets.facebook_icon} alt="" />
                <img src={assets.twitter_icon} alt="" />
                <img src={assets.linkedin_icon} alt="" />
            </div>
        </div>
        <div className="footer-content-center">
            <h2>COMPANY</h2>
            <ul>
                <li>Home</li>
                <li>About us</li>
                <li>Delivery</li>
                <li>Privacy policy</li>
            </ul>
        </div>
        <div className="footer-content-right">
            <h2>GET IN TOUCH</h2>
            <ul>
                <li>+91 9759620881</li>
                <li>sushantakki11@gmail.com</li>
            </ul>
        </div>
      </div>
      <hr />
      <p className="footer-copyright">copyright 2025 © sushantAkki - All Right Reserved</p>
    </div>
  )
}

export default Footer
