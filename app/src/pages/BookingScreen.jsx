import { useState } from 'react'
import { useApp } from '../App'
import { evaluateBooking, applyBooking, STATE_META } from '../engine/RiskEngine'

export default function BookingScreen() {
    const { agency, setAgency } = useApp()
    const [amount, setAmount] = useState('')
    const [result, setResult] = useState(null)
    const [showAgents, setShowAgents] = useState(false)

    function handleSubmit(e) {
        e.preventDefault()
        const val = parseInt(amount, 10)
        if (!val || val <= 0) return

        const evaluation = evaluateBooking(agency, val)
        setResult(evaluation)
        setShowAgents(false)

        if (evaluation.approved) {
            setAgency(prev => applyBooking(prev, val))
        }
    }

    function getResultStyle(action) {
        switch (action) {
            case 'APPROVE': return { cls: 'approved', icon: '✅', title: 'Booking Approved' }
            case 'EXPOSURE_CAP': return { cls: 'blocked', icon: '⚠️', title: 'Exposure Cap Hit' }
            case 'THROUGHPUT_CAP': return { cls: 'blocked', icon: '📊', title: 'Throughput Limit Reached' }
            case 'VARIANCE_SPIKE_FREEZE': return { cls: 'blocked', icon: '🔒', title: 'Variance Spike — Exposure Paused' }
            case 'STEP_UP_VERIFICATION': return { cls: 'info', icon: '🛡️', title: 'Identity Verification Required' }
            case 'HARD_FREEZE': return { cls: 'danger', icon: '🚫', title: 'Account Suspended' }
            default: return { cls: 'blocked', icon: '⚠️', title: 'Action Required' }
        }
    }

    function getVerdictColor(verdict) {
        if (['APPROVE', 'CLEAR', 'WITHIN_NORM', 'CONCUR'].includes(verdict)) return '#10b981'
        if (['CAP', 'VERIFY', 'FLAG', 'MONITOR', 'DEVIANT', 'CHALLENGE'].includes(verdict)) return '#f59e0b'
        return '#ef4444'
    }

    const meta = STATE_META[agency.state]

    return (
        <main className="page" style={{ maxWidth: 780 }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div>
                    <h1 className="page-title" style={{ marginBottom: 4 }}>Transaction Evaluation</h1>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        Bifurcated routing — Fast Path (&lt;50ms) or Contextual Swarm
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                    <span className="feature-tag ai">🧠 6-Agent Swarm</span>
                    <span className="feature-tag realtime">⚡ Sub-50ms Fast Path</span>
                </div>
            </div>

            {/* Quick stats */}
            <div className="card" style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px' }}>Available to Book</div>
                        <div style={{ fontSize: 36, fontWeight: 900, letterSpacing: -2, background: 'linear-gradient(135deg, #f1f5f9, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                            ${agency.availableToBook.toLocaleString()}
                        </div>
                    </div>
                    <div
                        className="status-badge"
                        style={{ background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}30` }}
                    >
                        <span className="pulse" style={{ background: meta.color }} />
                        {meta.label}
                    </div>
                </div>
            </div>

            {/* Booking form */}
            <div className="card" style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div className="card-title" style={{ marginBottom: 0 }}>New Booking</div>
                    <span className="feature-tag engine">Layer 4 — Orchestration</span>
                </div>
                <form onSubmit={handleSubmit}>
                    <label htmlFor="booking-amount">Booking Amount (USD)</label>
                    <input
                        id="booking-amount"
                        type="number"
                        placeholder="e.g. 5000"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        min="1"
                        style={{ marginBottom: 12 }}
                    />
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                        Evaluated against rolling exposure window, throughput cap (T_max),
                        and 3σ variance thresholds. Routes through Fast Path or Contextual Swarm based on confidence score.
                    </p>
                    <div className="modal-actions">
                        <button type="submit" className="btn btn-primary btn-lg btn-block">
                            🛫 Submit Booking
                        </button>
                    </div>
                </form>
            </div>

            {/* Result with Path Routing */}
            {result && (() => {
                const style = getResultStyle(result.action)
                return (
                    <div style={{ marginBottom: 24 }}>
                        {/* Path Routing Indicator */}
                        <div className="path-routing-bar">
                            <div className={`path-indicator ${result.path === 'FAST' ? 'fast' : 'slow'}`}>
                                <span className="path-icon">{result.path === 'FAST' ? '⚡' : '🧠'}</span>
                                <span className="path-label">
                                    {result.path === 'FAST' ? 'Fast Path' : 'Slow Path — Contextual Swarm'}
                                </span>
                                <span className="path-latency">{result.latency}ms</span>
                            </div>
                            <div className="path-detail">{result.pathReason}</div>
                            <div className="path-metrics">
                                <span>Confidence: <strong>{(result.confidence * 100).toFixed(0)}%</strong></span>
                                {result.agents && (
                                    <span>Agents: <strong>{result.agents.approveVotes}/6 concur</strong></span>
                                )}
                            </div>
                        </div>

                        {/* Decision Card */}
                        <div className={`result-card ${style.cls}`}>
                            <div className="result-icon">{style.icon}</div>
                            <h3>{style.title}</h3>
                            <p>{result.reason}</p>

                            {/* Decision Receipt */}
                            <div className="receipt" style={{ textAlign: 'left', marginTop: 20 }}>
                                <div style={{ fontWeight: 700, marginBottom: 10, fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    Policy-Carrying Decision Receipt
                                    <span className="feature-tag policy" style={{ fontSize: 9 }}>PCDM</span>
                                </div>
                                <div className="receipt-row"><span className="receipt-label">Action:</span><span>{result.action.replace(/_/g, ' ')}</span></div>
                                <div className="receipt-row"><span className="receipt-label">Amount:</span><span>${parseInt(amount, 10).toLocaleString()}</span></div>
                                <div className="receipt-row">
                                    <span className="receipt-label">Routing:</span>
                                    <span style={{ color: result.path === 'FAST' ? '#10b981' : '#8b5cf6', fontWeight: 700 }}>
                                        {result.path === 'FAST' ? '⚡ Fast Path (Sub-50ms)' : '🧠 Slow Path (Contextual Swarm)'}
                                    </span>
                                </div>
                                <div className="receipt-row"><span className="receipt-label">Latency:</span><span>{result.latency}ms</span></div>
                                <div className="receipt-row"><span className="receipt-label">Confidence:</span><span>{(result.confidence * 100).toFixed(0)}%</span></div>
                                <div className="receipt-row"><span className="receipt-label">State:</span><span>{result.newState}</span></div>
                                <div className="receipt-row"><span className="receipt-label">Timestamp:</span><span>{new Date().toLocaleString()}</span></div>
                            </div>

                            {/* Agent Swarm Toggle */}
                            {result.agents && (
                                <button className="btn btn-secondary" style={{ marginTop: 16 }} onClick={() => setShowAgents(!showAgents)}>
                                    {showAgents ? '▲ Hide Agent Reasoning' : '▼ View Agent Swarm Reasoning (6 Agents)'}
                                </button>
                            )}

                            <button className="btn btn-secondary" style={{ marginTop: 8 }} onClick={() => { setResult(null); setAmount('') }}>
                                New Booking
                            </button>
                        </div>

                        {/* Agent Swarm Panel */}
                        {result.agents && showAgents && (
                            <div className="agent-swarm-panel">
                                <div className="swarm-header">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                                        <h3 style={{ margin: 0 }}>Contextual Swarm Analysis</h3>
                                        <span className="feature-tag ai">Multi-Agent</span>
                                        <span className="feature-tag graph">Adversarial</span>
                                    </div>
                                    <div className="swarm-summary">
                                        <span className={`swarm-verdict ${result.agents.consensus.toLowerCase()}`}>
                                            {result.agents.consensus}
                                        </span>
                                        <span className="swarm-meta">
                                            {result.agents.approveVotes}/6 agents concur · {result.agents.totalLatency}ms · Confidence: {(result.agents.consensusConfidence * 100).toFixed(0)}%
                                        </span>
                                    </div>
                                </div>

                                <div className="agent-grid">
                                    {result.agents.agents.map(agent => (
                                        <div key={agent.id} className="agent-card">
                                            <div className="agent-header">
                                                <span className="agent-icon">{agent.icon}</span>
                                                <div className="agent-info">
                                                    <span className="agent-name">{agent.name}</span>
                                                    <span className="agent-focus">{agent.focus}</span>
                                                </div>
                                                <span className="agent-verdict-badge" style={{ background: getVerdictColor(agent.verdict) + '18', color: getVerdictColor(agent.verdict), border: `1px solid ${getVerdictColor(agent.verdict)}30` }}>
                                                    {agent.verdict}
                                                </span>
                                            </div>
                                            <div className="agent-reasoning">{agent.reasoning}</div>
                                            <div className="agent-footer">
                                                <div className="agent-confidence-bar">
                                                    <div className="agent-confidence-fill" style={{ width: `${agent.confidence * 100}%`, background: getVerdictColor(agent.verdict) }} />
                                                </div>
                                                <span className="agent-confidence-label">{(agent.confidence * 100).toFixed(0)}%</span>
                                                <span className="agent-latency">{agent.latency}ms</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )
            })()}

            {/* Quick Test Panel */}
            <div className="scenario-panel">
                <h3>🎯 Quick Test Amounts</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                    Try these amounts to see different risk interventions and routing paths.
                </p>
                <div className="scenario-buttons">
                    <button className="scenario-btn" onClick={() => setAmount('3000')}>$3,000 (Normal)</button>
                    <button className="scenario-btn" onClick={() => setAmount('15000')}>$15,000 (Near Cap)</button>
                    <button className="scenario-btn" onClick={() => setAmount('30000')}>$30,000 (Over Cap)</button>
                    <button className="scenario-btn" onClick={() => setAmount('50000')}>$50,000 (3σ Spike)</button>
                </div>
            </div>
        </main>
    )
}
