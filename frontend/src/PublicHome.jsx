
import './PublicHome.css'

function PublicHome({ onLogin, onSignup, onDemo }) {
  return (
    <div className="public-home">

      {/* NAVBAR */}
      <header className="public-navbar">
        <a href="#home" className="public-brand">
          <span className="brand-icon">⚖</span>
          <span>LegalLens</span>
        </a>

        <nav className="public-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </nav>

        <div className="public-nav-actions">
          <button className="nav-login" onClick={onLogin}>
            Log in
          </button>
          <button className="nav-signup" onClick={onSignup}>
            Get Started
          </button>
        </div>
      </header>

      {/* HERO */}
      <main id="home">
        <section className="public-hero">
          <div className="hero-content">
            <div className="hero-label">
              AI-POWERED CONTRACT INTELLIGENCE
            </div>

            <h1>
              Understand your contracts.
              <span> Make smarter decisions.</span>
            </h1>

            <p>
              LegalLens transforms complex legal documents into
              clear summaries, identifies potential risks, and
              helps you understand what matters before you sign.
            </p>

            <div className="hero-actions">
              <button
                className="hero-primary"
                onClick={onSignup}
              >
                Get Started Free →
              </button>

              <button
                className="hero-secondary"
                onClick={onDemo}
              >
                Explore Demo
              </button>
            </div>

            <div className="hero-trust">
              <span>✓ Simple explanations</span>
              <span>✓ AI-powered insights</span>
              <span>✓ PDF reports</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="document-card">
              <div className="document-top">
                <span>CONTRACT ANALYSIS</span>
                <span className="document-status">COMPLETED</span>
              </div>

              <div className="document-icon">📄</div>

              <h3>Residential Agreement</h3>
              <p className="document-description">
                AI-powered contract overview
              </p>

              <div className="analysis-divider" />

              <div className="analysis-item">
                <span>Contract Summary</span>
                <span className="analysis-check">✓</span>
              </div>

              <div className="analysis-item">
                <span>Risk Detection</span>
                <span className="analysis-check">✓</span>
              </div>

              <div className="analysis-item">
                <span>Key Obligations</span>
                <span className="analysis-check">✓</span>
              </div>

              <div className="risk-preview">
                <span>Risk overview</span>
                <strong>Review required</strong>
              </div>

              <p className="demo-disclaimer">
                Illustrative sample analysis
              </p>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="public-features" id="features">
          <div className="section-heading">
            <span>WHAT LEGALLENS OFFERS</span>
            <h2>Everything you need to understand a contract</h2>
            <p>
              Turn complicated legal documents into useful,
              understandable information.
            </p>
          </div>

          <div className="public-feature-grid">
            <article className="public-feature-card">
              <div className="feature-icon">📋</div>
              <h3>Contract Summary</h3>
              <p>
                Understand lengthy agreements through clear,
                structured summaries.
              </p>
            </article>

            <article className="public-feature-card">
              <div className="feature-icon">🛡️</div>
              <h3>Risk Detection</h3>
              <p>
                Identify potentially concerning clauses that
                deserve closer attention.
              </p>
            </article>

            <article className="public-feature-card">
              <div className="feature-icon">📅</div>
              <h3>Key Obligations</h3>
              <p>
                Find important dates, deadlines, and contractual
                responsibilities.
              </p>
            </article>

            <article className="public-feature-card">
              <div className="feature-icon">💬</div>
              <h3>Ask Your Contract</h3>
              <p>
                Ask questions about your document and receive
                context-based AI responses.
              </p>
            </article>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="public-how" id="how-it-works">
          <div className="section-heading">
            <span>HOW IT WORKS</span>
            <h2>From document to understanding in three steps</h2>
          </div>

          <div className="steps-grid">
            <article className="step-card">
              <span>01</span>
              <h3>Upload your contract</h3>
              <p>
                Upload a supported PDF or DOCX document.
              </p>
            </article>

            <article className="step-card">
              <span>02</span>
              <h3>Let AI analyse it</h3>
              <p>
                Get a summary, risk analysis, and key details.
              </p>
            </article>

            <article className="step-card">
              <span>03</span>
              <h3>Understand and act</h3>
              <p>
                Explore your findings, ask questions, and
                download your report.
              </p>
            </article>
          </div>
        </section>

        {/* CTA */}
        <section className="public-cta" id="about">
          <h2>Make your next contract easier to understand.</h2>
          <p>
            Start exploring a clearer way to review legal documents.
          </p>
          <button onClick={onSignup}>
            Get Started Free →
          </button>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="public-footer">
        <div className="public-brand">
          <span className="brand-icon">⚖</span>
          <span>LegalLens</span>
        </div>

        <p>
          AI-powered contract intelligence.
          Informational assistance, not legal advice.
        </p>

        <span>© 2026 LegalLens. All rights reserved.</span>
      </footer>

    </div>
  )
}

export default PublicHome
