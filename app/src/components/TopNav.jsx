import { NavLink } from 'react-router-dom'
import { useApp } from '../App'
import { STATE_META } from '../engine/RiskEngine'

export default function TopNav() {
    const { agency } = useApp()
    const meta = STATE_META[agency.state]

    return (
        <nav className="top-nav">
            <div className="logo">
                <div className="logo-icon">TG</div>
                <span>TravelGuard</span>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent-indigo)', letterSpacing: '1px', textTransform: 'uppercase', marginLeft: 4, padding: '2px 6px', borderRadius: 4, border: '1px solid rgba(99,102,241,.3)', background: 'rgba(99,102,241,.08)' }}>
                    RISK AI
                </span>
            </div>

            <ul className="nav-links">
                <li><NavLink to="/" className={({ isActive }) => isActive ? 'active' : ''}>Dashboard</NavLink></li>
                <li><NavLink to="/booking" className={({ isActive }) => isActive ? 'active' : ''}>Bookings</NavLink></li>
                <li><NavLink to="/risk-ops" className={({ isActive }) => isActive ? 'active' : ''}>Risk Ops</NavLink></li>
            </ul>

            <div className="nav-right">
                <div
                    className="status-badge"
                    style={{
                        background: `${meta.color}12`,
                        color: meta.color,
                        border: `1px solid ${meta.color}25`,
                    }}
                >
                    <span className="pulse" style={{ background: meta.color }} />
                    {meta.label}
                </div>
            </div>
        </nav>
    )
}
