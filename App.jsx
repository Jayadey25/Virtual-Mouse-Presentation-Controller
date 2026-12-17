import './App.css'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'

import Home from './pages/Home'
import VirtualMouse from './pages/VirtualMouse'
import Presentation from './pages/Presentation'
import About from './pages/About'

function App() {
  return (
    <BrowserRouter>
      <div className="app">

        <nav className="navbar">
          <h2>Virtual Control</h2>

          <div>
            <Link to="/">Home</Link>
            <Link to="/mouse">Virtual Mouse</Link>
            <Link to="/presentation">Presentation</Link>
            <Link to="/about">About</Link>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/mouse" element={<VirtualMouse />} />
          <Route path="/presentation" element={<Presentation />} />
          <Route path="/about" element={<About />} />
        </Routes>

      </div>
    </BrowserRouter>
  )
}

export default App