
import { useState } from 'react'
import { jsPDF } from 'jspdf'
import './App.css'
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function App() {
  const [token, setToken] = useState('')
  const [user, setUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [extractedText, setExtractedText] = useState('')
  const [error, setError] = useState('')
  const [summary, setSummary] = useState('')
  const [riskAnalysis, setRiskAnalysis] = useState('')
  const [keyDetails, setKeyDetails] = useState('')

  const [question, setQuestion] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [chatLoading, setChatLoading] = useState(false)

  // MY CONTRACTS STATES
  const [myContracts, setMyContracts] = useState([])
  const [loadingContracts, setLoadingContracts] = useState(false)
  const [viewingContractId, setViewingContractId] = useState(null)

  const [currentContractId, setCurrentContractId] = useState(null)

  // DASHBOARD NAVIGATION
  const [activeSection, setActiveSection] = useState('dashboard')

  // SCROLL TO A DASHBOARD SECTION
  function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId)

    if (section) {
      section.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }

  // FETCH ALL SAVED CONTRACTS
  async function loadMyContracts(authToken) {
    setLoadingContracts(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/my-contracts`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to load contracts.')
      }

      setMyContracts(data.contracts || [])

    } catch (err) {
      setError(err.message || 'Unable to load saved contracts.')
    } finally {
      setLoadingContracts(false)
    }
  }


  // LOAD SAVED CHAT HISTORY
  async function loadChatHistory(contractId) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/chat-history/${contractId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to load chat history.')
      }

      setChatHistory(data.chat_history || [])

    } catch (err) {
      setError(err.message || 'Unable to load chat history.')
    }
  }

  // OPEN A SAVED CONTRACT
  async function handleViewContract(contractId) {
    setError('')
    setViewingContractId(contractId)

    try {
      const response = await fetch(
        `${API_BASE_URL}/my-contracts/${contractId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to open contract.')
      }

      setExtractedText(data.extracted_text)
      setSummary(data.summary)
      setRiskAnalysis(data.risk_analysis)
      setKeyDetails(data.key_details)
      setSelectedFile(null)
      setQuestion('')
      setChatHistory([])
      setActiveSection('analysis')

    // LOAD PREVIOUS CONVERSATION
      await loadChatHistory(contractId)
      setCurrentContractId(data.contract_id)

      // Scroll to the analysis after React updates the screen.
      window.setTimeout(() => {
        scrollToSection('analysis-section')
      }, 100)

    } catch (err) {
      setError(err.message || 'Unable to open saved contract.')
    } finally {
      setViewingContractId(null)
    }
  }

  // DELETE A SAVED CONTRACT
  async function handleDeleteContract(contractId) {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this contract?'
    )

    if (!confirmed) return



    setError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/my-contracts/${contractId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to delete contract.')
      }

      // Remove the deleted contract from the screen
      setMyContracts(prev =>
        prev.filter(contract => contract.contract_id !== contractId)
      )

      // Clear the analysis if the deleted contract was open
      setExtractedText('')
      setSummary('')
      setRiskAnalysis('')
      setKeyDetails('')
      setCurrentContractId(null)
      setQuestion('')
      setChatHistory([])


      alert('Contract deleted successfully!')

    } catch (err) {
      setError(err.message || 'Unable to delete contract.')
    }
  }

  // DOWNLOAD CONTRACT ANALYSIS AS PDF
function handleDownloadPDF() {
  const doc = new jsPDF()

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  const margin = 18
  const contentWidth = pageWidth - margin * 2

  const colors = {
    navy: [25, 35, 65],
    purple: [105, 75, 190],
    light: [245, 245, 252],
    grey: [100, 105, 120],
    dark: [40, 45, 60],
    red: [190, 55, 55],
    orange: [210, 135, 35],
    green: [45, 145, 90]
  }

  const generatedDate = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata'
  })

  const reportFilename =
    selectedFile?.name ||
    myContracts.find(
      contract => Number(contract.id) === Number(viewingContractId)
    )?.filename ||
    'Contract analysis'

  let y = 30

  // --------------------------------
  // COVER PAGE
  // --------------------------------

  doc.setFillColor(...colors.navy)
  doc.rect(0, 0, pageWidth, pageHeight, 'F')

  doc.setFillColor(...colors.purple)
  doc.rect(0, 0, 12, pageHeight, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(32)
  doc.text('LegalLens', margin, 65)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(16)
  doc.text('AI Contract Analysis Report', margin, 80)

  doc.setDrawColor(160, 145, 220)
  doc.setLineWidth(0.7)
  doc.line(margin, 95, pageWidth - margin, 95)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('CONTRACT DETAILS', margin, 120)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)

  const filenameLines = doc.splitTextToSize(
    reportFilename,
    contentWidth - 5
  )

  doc.text('Filename:', margin, 135)
  doc.text(filenameLines, margin + 30, 135)

  const filenameHeight = filenameLines.length * 6

  doc.text(
    `Generated on: ${generatedDate}`,
    margin,
    145 + filenameHeight
  )

  doc.setFontSize(9)
  doc.setTextColor(205, 205, 220)

  doc.text(
    'Prepared using AI-powered contract analysis',
    margin,
    pageHeight - 35
  )

  doc.text(
    'LegalLens | Contract Analysis',
    margin,
    pageHeight - 22
  )

  // --------------------------------
  // START MAIN REPORT
  // --------------------------------

  doc.addPage()
  y = 30

  function checkPageSpace(requiredSpace = 20) {
    if (y + requiredSpace > pageHeight - 25) {
      doc.addPage()
      y = 30
    }
  }

  // --------------------------------
  // SECTION HEADING
  // --------------------------------

  function addHeading(title) {
    checkPageSpace(20)

    doc.setFillColor(...colors.light)
    doc.roundedRect(
      margin,
      y - 7,
      contentWidth,
      13,
      2,
      2,
      'F'
    )

    doc.setFillColor(...colors.purple)
    doc.rect(margin, y - 7, 2, 13, 'F')

    doc.setTextColor(...colors.navy)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)

    doc.text(title, margin + 6, y + 1)

    y += 17
  }

  // --------------------------------
  // SECTION CONTENT
  // --------------------------------

  function addContent(content) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...colors.dark)

    const text = content
      ? String(content)
      : 'No information available.'

    const lines = doc.splitTextToSize(text, contentWidth)
    const lineHeight = 5.5

    lines.forEach(line => {
      checkPageSpace(lineHeight)

      doc.text(line, margin, y)
      y += lineHeight
    })

    y += 10
  }

  // --------------------------------
  // RISK LEVEL HIGHLIGHT
  // --------------------------------

  function addRiskHighlight(content) {
    const riskText = String(content || '')

    const match = riskText.match(
      /(?:risk\s*level|overall\s*risk|risk\s*rating)\s*[:\-]?\s*(high|medium|low)\b/i
    )

    let riskLevel = 'Not clearly specified'
    let riskColor = colors.grey

    if (match) {
      riskLevel = match[1].toUpperCase()

      if (riskLevel === 'HIGH') {
        riskColor = colors.red
      } else if (riskLevel === 'MEDIUM') {
        riskColor = colors.orange
      } else {
        riskColor = colors.green
      }
    }

    checkPageSpace(22)

    doc.setFillColor(248, 248, 250)
    doc.roundedRect(
      margin,
      y - 6,
      contentWidth,
      15,
      2,
      2,
      'F'
    )

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...colors.dark)

    doc.text('Detected risk level:', margin + 5, y + 3)

    doc.setTextColor(...riskColor)
    doc.text(riskLevel, margin + 48, y + 3)

    y += 20
  }

  // --------------------------------
  // REPORT SECTIONS
  // --------------------------------

  addHeading('1. Contract Summary')
  addContent(summary)

  addHeading('2. AI Risk Analysis')
  addRiskHighlight(riskAnalysis)
  addContent(riskAnalysis)

  addHeading('3. Important Dates and Obligations')
  addContent(keyDetails)

  addHeading('4. Extracted Contract Text')
  addContent(extractedText)

  // --------------------------------
  // DISCLAIMER PAGE
  // --------------------------------

  doc.addPage()

  doc.setFillColor(...colors.navy)
  doc.rect(0, 0, pageWidth, 35, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('Important Disclaimer', margin, 23)

  y = 60

  doc.setTextColor(...colors.dark)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)

  const disclaimer =
    'This report has been generated by LegalLens using artificial intelligence. ' +
    'The information provided is intended for educational and informational purposes only. ' +
    'It does not constitute professional legal advice, legal representation, or a substitute ' +
    'for consultation with a qualified legal professional.\n\n' +
    'AI-generated summaries and risk assessments may contain errors or omissions. ' +
    'Users should independently verify all contract terms, obligations, dates, and ' +
    'potential risks against the original contract document.\n\n' +
    'LegalLens does not guarantee the accuracy, completeness, or legal validity of ' +
    'the generated analysis. Please consult a qualified lawyer before making important ' +
    'legal or contractual decisions.'

  const disclaimerLines = doc.splitTextToSize(
    disclaimer,
    contentWidth
  )

  disclaimerLines.forEach(line => {
    if (y > pageHeight - 35) {
      doc.addPage()
      y = 30
    }

    doc.text(line, margin, y)
    y += 7
  })

  // --------------------------------
  // HEADERS, FOOTERS AND PAGE NUMBERS
  // --------------------------------

  const totalPages = doc.internal.getNumberOfPages()

  for (let page = 2; page <= totalPages; page++) {
    doc.setPage(page)

    // Header
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...colors.navy)

    doc.text('LegalLens', margin, 15)

    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...colors.grey)

    doc.text(
      'AI Contract Analysis Report',
      pageWidth - margin,
      15,
      { align: 'right' }
    )

    doc.setDrawColor(220, 220, 230)
    doc.line(margin, 20, pageWidth - margin, 20)

    // Footer
    doc.setDrawColor(220, 220, 230)
    doc.line(
      margin,
      pageHeight - 18,
      pageWidth - margin,
      pageHeight - 18
    )

    doc.setFontSize(8)
    doc.setTextColor(...colors.grey)

    doc.text(
      'Generated by LegalLens',
      margin,
      pageHeight - 10
    )

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 10,
      { align: 'right' }
    )
  }

  // --------------------------------
  // DOWNLOAD REPORT
  // --------------------------------

  doc.save('LegalLens_Professional_Analysis_Report.pdf')
}

  // LOGIN AND SIGNUP
  async function handleAuth(event) {
    event.preventDefault()
    setError('')

    const endpoint =
      authMode === 'login' ? '/login' : '/register'

    const body =
      authMode === 'login'
        ? { email, password }
        : { full_name: fullName, email, password }

    try {
      const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Authentication failed.')
      }

      if (authMode === 'register') {
        setAuthMode('login')
        setPassword('')
        setError('Account created! Please log in.')
        return
      }

      setToken(data.access_token)
      setUser(data.user)
      setPassword('')
      setError('')

      // LOAD THE USER'S SAVED CONTRACTS
      await loadMyContracts(data.access_token)

    } catch (err) {
      setError(err.message || 'Unable to connect to backend.')
    }
  }

  // LOGOUT
  function handleLogout() {
    setToken('')
    setUser(null)
    setSelectedFile(null)
    setExtractedText('')
    setSummary('')
    setRiskAnalysis('')
    setKeyDetails('')
    setQuestion('')
    setChatHistory([])
    setMyContracts([])
    setViewingContractId(null)
    setActiveSection('dashboard')
    setError('')
  }

  // FILE SELECTION
  function handleFileChange(event) {
    const file = event.target.files[0]

    if (!file) return

    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a PDF or DOCX file.')
      event.target.value = ''
      return
    }

    setSelectedFile(file)
    setExtractedText('')
    setSummary('')
    setRiskAnalysis('')
    setKeyDetails('')
    setQuestion('')
    setChatHistory([])
    setError('')
  }

  // UPLOAD AND ANALYSE CONTRACT
  async function handleUpload() {
    if (!selectedFile) {
      setError('Please select a contract first.')
      return
    }

    setUploading(true)
    setError('')
    setExtractedText('')
    setSummary('')
    setRiskAnalysis('')
    setKeyDetails('')
    setChatHistory([])
    setCurrentContractId(null)

    const formData = new FormData()
    formData.append('file', selectedFile)

    try {
      const response = await fetch(
        `${API_BASE_URL}/upload-contract`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Upload failed.')
      }

      setExtractedText(data.extracted_text)
      setSummary(data.summary)
      setRiskAnalysis(data.risk_analysis)
      setKeyDetails(data.key_details)
      setCurrentContractId(data.contract_id)
      setSelectedFile(null)
      setActiveSection('analysis')

      // REFRESH SAVED CONTRACTS AFTER UPLOAD
      await loadMyContracts(token)

      // Scroll to analysis once it has rendered
      window.setTimeout(() => {
        scrollToSection('analysis-section')
      }, 100)

    } catch (err) {
      setError(err.message || 'Unable to connect to backend.')
    } finally {
      setUploading(false)
    }
  }

  // ASK YOUR CONTRACT
  async function handleAskQuestion() {
    if (!question.trim()) {
      setError('Please enter a question.')
      return
    }

    if (!extractedText) {
      setError('Please upload a contract first.')
      return
    }

    if (!currentContractId) {
      setError('Please upload or open a saved contract first.')
      return
    }

    setChatLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/ask-contract`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            contract_id: currentContractId,
            question: question
        })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to answer question.')
      }

      setChatHistory(prev => [
        ...prev,
        { question, answer: data.answer }
      ])

      setQuestion('')

    } catch (err) {
      setError(err.message || 'Unable to connect to backend.')
    } finally {
      setChatLoading(false)
    }
  }

  // LOGIN / SIGNUP SCREEN
  if (!user) {
    return (
      <div className="app">
        <nav className="navbar">
          <h2>⚖️ LegalLens</h2>
          <span>AI Contract Analyser</span>
        </nav>

        <main className="main">
          <section className="hero">
            <p className="tagline">SMARTER CONTRACT ANALYSIS</p>

            <h1>
              Understand your contracts<br />
              with confidence.
            </h1>

            <p>
              Create an account or log in to analyse
              your legal contracts with AI.
            </p>
          </section>

          <section className="upload-card">
            <h2>
              {authMode === 'login'
                ? 'Welcome Back'
                : 'Create Your Account'}
            </h2>

            <p>
              {authMode === 'login'
                ? 'Log in to continue to LegalLens.'
                : 'Sign up to get started with LegalLens.'}
            </p>

            <form onSubmit={handleAuth}>
              {authMode === 'register' && (
                <input
                  type="text"
                  placeholder="Full Name"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  required
                />
              )}

              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />

              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />

              <button
                className="analyze-button"
                type="submit"
              >
                {authMode === 'login'
                  ? 'Log In'
                  : 'Create Account'}
              </button>
            </form>

            {error && (
              <p className="error-message">{error}</p>
            )}

            <p>
              {authMode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}
            </p>

            <button
              className="upload-button"
              onClick={() => {
                setAuthMode(
                  authMode === 'login' ? 'register' : 'login'
                )
                setError('')
              }}
            >
              {authMode === 'login'
                ? 'Sign Up'
                : 'Log In'}
            </button>
          </section>
        </main>
      </div>
    )
  }

  const totalContracts = myContracts.length

  const analysedContracts = myContracts.filter(
    contract => contract.filename
  ).length

  // MAIN LEGALLENS DASHBOARD
  return (
    <div className="app">
      <nav className="navbar">
        <h2>⚖️ LegalLens</h2>

        <span>Welcome, {user.full_name}</span>

        <button
          onClick={() => {
            loadMyContracts(token)
            setActiveSection('contracts')
            scrollToSection('contracts-section')
          }}
          disabled={loadingContracts}
        >
          {loadingContracts ? 'Loading...' : 'My Contracts'}
        </button>

        <button onClick={handleLogout}>
          Logout
        </button>
      </nav>

      {/* LEFT SIDEBAR */}
      <aside className="sidebar">
        <h3>WORKSPACE</h3>

        <button
          className={
            activeSection === 'dashboard'
              ? 'sidebar-link active'
              : 'sidebar-link'
          }
          onClick={() => {
            setActiveSection('dashboard')
            window.scrollTo({
              top: 0,
              behavior: 'smooth'
            })
          }}
        >
          🏠 Dashboard
        </button>

        <button
          className={
            activeSection === 'contracts'
              ? 'sidebar-link active'
              : 'sidebar-link'
          }
          onClick={() => {
            setActiveSection('contracts')
            scrollToSection('contracts-section')
          }}
        >
          📚 My Contracts
        </button>

        <button
          className={
            activeSection === 'upload'
              ? 'sidebar-link active'
              : 'sidebar-link'
          }
          onClick={() => {
            setActiveSection('upload')
            scrollToSection('upload-section')
          }}
        >
          📤 Upload Contract
        </button>

        <button
          className={
            activeSection === 'analysis'
              ? 'sidebar-link active'
              : 'sidebar-link'
          }
          onClick={() => {
            setActiveSection('analysis')

            if (document.getElementById('analysis-section')) {
              scrollToSection('analysis-section')
            } else {
              scrollToSection('upload-section')
            }
          }}
        >
          🤖 AI Analysis
        </button>

        <button
          className={
            activeSection === 'chat'
              ? 'sidebar-link active'
              : 'sidebar-link'
          }
          onClick={() => {
            setActiveSection('chat')
            scrollToSection('chat-section')
          }}
        >
          💬 Ask Your Contract
        </button>
      </aside>

      <main className="main">
        <section className="hero" id="dashboard-section">
          <p className="tagline">SMARTER CONTRACT ANALYSIS</p>

          <h1>
            Understand your contracts<br />
            with confidence.
          </h1>

          <p>
            Upload a legal contract and let AI help you
            understand clauses, identify potential risks,
            and find important obligations.
          </p>
        </section>

        {/* DASHBOARD STATISTICS */}
        <section className="dashboard-stats">

          <div className="stat-card">
            <div className="stat-icon">📚</div>
            <p>Total Contracts</p>
            <h2>{totalContracts}</h2>
            <small>Saved in your account</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon">🤖</div>
            <p>Analysed Contracts</p>
            <h2>{analysedContracts}</h2>
            <small>Contracts saved after analysis</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon">🟢</div>
            <p>Account Status</p>
            <h2>Active</h2>
            <small>Currently logged in</small>
          </div>

        </section>

        {/* MY CONTRACTS SECTION */}
        <section
          className="result-card"
          id="contracts-section"
        >
          <h2>📚 My Contracts</h2>

          <p>
            View and access your previously uploaded contracts.
          </p>

          <button
            className="upload-button"
            onClick={() => loadMyContracts(token)}
            disabled={loadingContracts}
          >
            {loadingContracts
              ? 'Loading Contracts...'
              : 'Refresh Contracts'}
          </button>

          {loadingContracts && (
            <p>Loading your saved contracts...</p>
          )}

          {!loadingContracts && myContracts.length === 0 && (
            <p>You haven't saved any contracts yet.</p>
          )}

          {myContracts.map(contract => (
            <div
              className="feature-card"
              key={contract.contract_id}
            >
              <h3>📄 {contract.filename}</h3>

              <p>
                Contract ID: {contract.contract_id}
              </p>

              <p>
                Uploaded: {
                  contract.created_at
                    ? new Date(
                        contract.created_at + 'Z'
                      ).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata'
                      })
                    : 'Date unavailable'
                }
              </p>

              <div className="contract-actions">
                <button
                  className="analyze-button"
                  onClick={() =>
                    handleViewContract(contract.contract_id)
                  }
                  disabled={
                    viewingContractId === contract.contract_id
                  }
                >
                  {viewingContractId === contract.contract_id
                    ? 'Opening Contract...'
                    : 'View Contract'}
                </button>

                <button
                  className="delete-button"
                  onClick={() =>
                    handleDeleteContract(contract.contract_id)
                  }
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* UPLOAD SECTION */}
        <section
          className="upload-card"
          id="upload-section"
        >
          <div className="upload-icon">📄</div>

          <h2>Upload your contract</h2>

          <p>Choose a PDF or DOCX file to get started.</p>

          <input
            type="file"
            id="contract-file"
            accept=".pdf,.docx"
            onChange={handleFileChange}
            hidden
          />

          <label
            htmlFor="contract-file"
            className="upload-button"
          >
            Choose a file
          </label>

          {selectedFile && (
            <p className="selected-file">
              Selected: {selectedFile.name}
            </p>
          )}

          <button
            className="analyze-button"
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
          >
            {uploading
              ? 'Analysing Contract...'
              : 'Upload & Analyse Contract'}
          </button>

          <small>PDF and DOCX supported</small>

          {error && (
            <p className="error-message">{error}</p>
          )}
        </section>

        {/* EXTRACTED CONTRACT TEXT */}
        {extractedText && (
          <section className="result-card">
            <h2>📄 Extracted Contract Text</h2>

            <p>Document text extracted successfully!</p>

            <pre>{extractedText}</pre>
          </section>
        )}

        {/* AI CONTRACT SUMMARY */}
        {summary && (
          <section
            className="result-card"
            id="analysis-section"
          >
            <h2>🤖 AI Contract Summary</h2>

            <p>Generated by Qwen 2.5 (3B)</p>

            <pre>{summary}</pre>
          </section>
        )}

        {/* AI RISK ANALYSIS */}
        {riskAnalysis && (
          <section className="result-card">
            <h2>🛡️ AI Risk Detection</h2>

            <p>Potential risks identified by Qwen 2.5 (3B)</p>

            <pre>{riskAnalysis}</pre>
          </section>
        )}

        {/* IMPORTANT DATES AND OBLIGATIONS */}
        {keyDetails && (
          <section className="result-card">
            <h2>📅 Important Dates & Obligations</h2>

            <p>
              Key dates and obligations extracted by Qwen 2.5 (3B)
            </p>

            <pre>{keyDetails}</pre>
          </section>
        )}

        {/* DOWNLOAD ANALYSIS AS PDF */}
        {extractedText && summary && (
          <section className="result-card">
            <h2>📥 Download Your Report</h2>

            <p>
              Download your complete AI contract analysis
              as a PDF document.
            </p>

            <button
              className="analyze-button"
              onClick={handleDownloadPDF}
            >
              📄 Download Analysis as PDF
            </button>
          </section>
        )}

        {/* ASK YOUR CONTRACT */}
        <section
          className="result-card"
          id="chat-section"
        >
          <h2>💬 Ask Your Contract</h2>

          <p>
            Ask questions about the contract you uploaded
            and get answers using AI.
          </p>

          <div className="chat-history">
            {chatHistory.map((chat, index) => (
              <div className="chat-message" key={index}>
                <div className="user-message">
                  <strong>You</strong>
                  <p>{chat.question}</p>
                </div>

                <div className="ai-message">
                  <strong>🤖 LegalLens AI</strong>
                  <pre>{chat.answer}</pre>
                </div>
              </div>
            ))}

            {chatLoading && (
              <p>🤖 LegalLens is thinking...</p>
            )}
          </div>

          <textarea
            value={question}
            onChange={event => setQuestion(event.target.value)}
            placeholder="Ask something about your contract..."
            rows={3}
            disabled={!extractedText || chatLoading}
          />

          <button
            className="analyze-button"
            onClick={handleAskQuestion}
            disabled={
              !extractedText ||
              chatLoading ||
              !question.trim()
            }
          >
            {chatLoading
              ? 'Generating Answer...'
              : 'Ask Question'}
          </button>

          {!extractedText && (
            <small>
              Upload or open a saved contract to enable this feature.
            </small>
          )}
        </section>

        {/* FEATURES */}
        <section className="features">
          <div className="feature-card">
            <h3>📋 Contract Summary</h3>
            <p>
              Convert complex legal language into simple explanations.
            </p>
          </div>

          <div className="feature-card">
            <h3>🛡️ Risk Detection</h3>
            <p>
              Identify clauses that may require closer attention.
            </p>
          </div>

          <div className="feature-card">
            <h3>📅 Important Dates</h3>
            <p>
              Extract deadlines, dates, and contractual obligations.
            </p>
          </div>

          <div className="feature-card">
            <h3>💬 Ask Your Contract</h3>
            <p>
              Ask questions and get answers based on your document.
            </p>
          </div>
        </section>

        <footer>
          LegalLens provides informational assistance, not legal advice.
        </footer>
      </main>
    </div>
  )
}

export default App
