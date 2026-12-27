
import { useState, useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { QRCodeSVG } from 'qrcode.react'
import './App.css'
import { ethers } from 'ethers'

const CONTRACT_ADDRESS = '0xE59479bD46916910479Cb4ac34eBf1011bc9df08'
const SEPOLIA_CHAIN_ID = 11155111
const SEPOLIA_RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const CONTRACT_ABI = [
  'function issueCertificate(bytes32 certificateHash) external',
  'function verifyCertificate(bytes32 certificateHash) external view returns (bool valid, address issuedBy, uint256 issuedAt)',
]

function App() {
  const [certificateId, setCertificateId] = useState('')
  const [message, setMessage] = useState('')
  const [certificate, setCertificate] = useState(null)
  const [certificateHash, setCertificateHash] = useState('')
  const [loading, setLoading] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')
  const [qrMessage, setQrMessage] = useState('')
  const [qrLoading, setQrLoading] = useState(false)
  const [walletAddress, setWalletAddress] = useState('')
  const [blockchainMessage, setBlockchainMessage] = useState('')
  const [blockchainLoading, setBlockchainLoading] = useState(false)
  const [blockchainVerification, setBlockchainVerification] = useState(null)

  const latestVerificationRequest = useRef(0)

  // Read certificate ID from a QR verification URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const idFromUrl = params.get('certificateId')

    if (idFromUrl) {
      setCertificateId(idFromUrl)
      handleVerify(idFromUrl)
    }
  }, [])

  // MetaMask signer for institution transactions
  const getSepoliaSigner = async () => {
    if (!window.ethereum) {
      throw new Error(
        'MetaMask was not detected. Install or enable MetaMask to record certificates.'
      )
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const network = await provider.getNetwork()

    if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
      throw new Error('Please switch MetaMask to the Sepolia test network.')
    }

    const signer = await provider.getSigner()
    const address = await signer.getAddress()

    setWalletAddress(address)

    return { provider, signer, address }
  }

  // Read-only blockchain provider
  const getReadOnlySepoliaProvider = () => {
    return new ethers.JsonRpcProvider(SEPOLIA_RPC_URL)
  }

  // Validate certificate hash
  const getBytes32Hash = (hashValue) => {
    const cleanHash = String(hashValue || '').trim().replace(/^0x/i, '')

    if (!/^[0-9a-fA-F]{64}$/.test(cleanHash)) {
      throw new Error(
        'The certificate hash must contain exactly 64 hexadecimal characters.'
      )
    }

    return `0x${cleanHash}`
  }

  // Connect institution wallet
  const connectWallet = async () => {
    try {
      const { address } = await getSepoliaSigner()
      setBlockchainMessage(`Wallet connected: ${address}`)
    } catch (error) {
      console.error('Wallet connection error:', error)
      alert(error.message || 'Wallet connection failed.')
    }
  }

  // Fetch certificate from backend
  const handleVerify = async (idToVerify = certificateId) => {
    const requestedId = String(idToVerify || '').trim()

    if (!requestedId) {
      latestVerificationRequest.current += 1
      setMessage('Please enter a certificate ID.')
      setCertificate(null)
      setCertificateHash('')
      setBlockchainMessage('')
      setBlockchainVerification(null)
      return
    }

    const requestNumber = ++latestVerificationRequest.current

    setCertificateId(requestedId)
    setLoading(true)
    setMessage('Checking certificate...')
    setCertificate(null)
    setCertificateHash('')
    setCopyMessage('')
    setQrMessage('')
    setBlockchainMessage('')
    setBlockchainVerification(null)

    try {
      // IMPORTANT: API_BASE_URL already contains /api.
      // Do not add /api again here.
      const response = await fetch(
        `${API_BASE_URL}/certificates/${encodeURIComponent(requestedId)}`
      )

      const contentType = response.headers.get('content-type') || ''

      if (!contentType.includes('application/json')) {
        throw new Error(
          'The backend did not return JSON. Please check the Vercel API deployment and routing.'
        )
      }

      const data = await response.json()

      // Ignore older responses
      if (requestNumber !== latestVerificationRequest.current) return

      if (!response.ok) {
        setMessage(data.message || 'Certificate not found.')
        return
      }

      // Confirm exact certificate ID
      if (
        !data.certificate ||
        data.certificate.certificateId !== requestedId ||
        !data.certificateHash
      ) {
        throw new Error('The backend returned mismatched certificate details.')
      }

      setCertificate(data.certificate)
      setCertificateHash(data.certificateHash)
      setMessage('Certificate found!')
    } catch (error) {
      if (requestNumber !== latestVerificationRequest.current) return

      console.error('Verification error:', error)
      setMessage(error.message || 'Unable to connect to the backend.')
    } finally {
      if (requestNumber === latestVerificationRequest.current) {
        setLoading(false)
      }
    }
  }

  // Record certificate on blockchain
  const recordCertificateOnBlockchain = async () => {
    setBlockchainLoading(true)
    setBlockchainMessage('Preparing blockchain transaction...')
    setBlockchainVerification(null)

    try {
      if (!certificate || !certificateHash) {
        throw new Error('Verify a certificate first.')
      }

      const certificateIdBeingRecorded = certificate.certificateId
      const hash = getBytes32Hash(certificateHash)
      const { signer } = await getSepoliaSigner()

      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        signer
      )

      setBlockchainMessage('Please approve the transaction in MetaMask...')

      const transaction = await contract.issueCertificate(hash)

      setBlockchainMessage(
        `Transaction submitted: ${transaction.hash}. Waiting for confirmation...`
      )

      const receipt = await transaction.wait()

      if (receipt.status !== 1) {
        throw new Error('The blockchain transaction failed.')
      }

      setBlockchainMessage(
        `Certificate ${certificateIdBeingRecorded} was successfully recorded on Sepolia. Transaction: ${transaction.hash}`
      )
    } catch (error) {
      console.error('Blockchain issue error:', error)

      if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        setBlockchainMessage('Transaction was rejected in MetaMask.')
      } else {
        setBlockchainMessage(
          error.reason ||
          error.shortMessage ||
          error.message ||
          'Unable to record certificate.'
        )
      }
    } finally {
      setBlockchainLoading(false)
    }
  }

  // Verify on blockchain without MetaMask
  const verifyCertificateOnBlockchain = async () => {
    setBlockchainLoading(true)
    setBlockchainMessage('Checking certificate on Sepolia...')
    setBlockchainVerification(null)

    try {
      if (!certificate || !certificateHash) {
        throw new Error('Verify a certificate first.')
      }

      const certificateIdBeingVerified = certificate.certificateId
      const hash = getBytes32Hash(certificateHash)
      const provider = getReadOnlySepoliaProvider()
      const network = await provider.getNetwork()

      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        throw new Error('The blockchain RPC did not connect to Sepolia.')
      }

      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        provider
      )

      const result = await contract.verifyCertificate(hash)

      const verificationResult = {
        certificateId: certificateIdBeingVerified,
        valid: result[0],
        issuedBy: result[1],
        issuedAt: result[2].toString(),
      }

      setBlockchainVerification(verificationResult)

      setBlockchainMessage(
        verificationResult.valid
          ? 'Blockchain verification successful: this certificate is valid on Sepolia.'
          : 'This certificate hash is not recorded as valid on the blockchain.'
      )
    } catch (error) {
      console.error('Blockchain verification error:', error)

      setBlockchainMessage(
        error.shortMessage ||
        error.reason ||
        error.message ||
        'Unable to verify on blockchain.'
      )
    } finally {
      setBlockchainLoading(false)
    }
  }

  // Copy certificate hash
  const handleCopyHash = async () => {
    if (!certificateHash) return

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(certificateHash)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = certificateHash
        textArea.style.position = 'fixed'
        textArea.style.left = '-9999px'
        document.body.appendChild(textArea)
        textArea.select()

        const copied = document.execCommand('copy')
        document.body.removeChild(textArea)

        if (!copied) throw new Error('Copy failed')
      }

      setCopyMessage('Hash copied successfully!')
    } catch (error) {
      console.error('Copy error:', error)
      setCopyMessage('Unable to copy. Please copy manually.')
    }
  }

  // Generate certificate verification URL
  const certificateVerificationUrl = certificate
    ? `${window.location.origin}/?certificateId=${encodeURIComponent(
      certificate.certificateId
    )}`
    : ''

  // Download generated QR code as SVG
  const downloadQRCode = () => {
    const svg = document.getElementById('certificate-qr-code')
    if (!svg) return

    const svgData = new XMLSerializer().serializeToString(svg)

    const blob = new Blob([svgData], {
      type: 'image/svg+xml;charset=utf-8',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `${certificate.certificateId}-QR.svg`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)

    setQrMessage('QR code downloaded successfully!')
  }

  // Accept either a raw certificate ID or verification URL
  const extractCertificateId = (text) => {
    const value = text.trim()

    try {
      const url = new URL(value)
      const id = url.searchParams.get('certificateId')

      if (id) return id
    } catch {
      // Scanned value may simply be a certificate ID
    }

    return value
  }

  // Scan uploaded QR image
  const handleQRUpload = async (event) => {
    const file = event.target.files[0]
    if (!file) return

    setQrLoading(true)
    setQrMessage('Scanning QR code...')

    try {
      const scanner = new Html5Qrcode('qr-reader')
      const decodedText = await scanner.scanFile(file, true)
      const scannedId = extractCertificateId(decodedText)

      if (!scannedId) {
        throw new Error('No certificate ID found.')
      }

      setCertificateId(scannedId)
      setQrMessage('QR code detected! Verifying certificate...')

      await handleVerify(scannedId)

      setQrMessage('QR code scanned successfully!')
    } catch (error) {
      console.error('QR scanning error:', error)

      setQrMessage(
        'Unable to read QR code. Please upload a valid QR image.'
      )
    } finally {
      setQrLoading(false)
      event.target.value = ''
    }
  }

  const openQRUpload = () => {
    document.getElementById('qrUpload').click()
  }

  return (
    <>
      {/* Navigation */}
      <nav>
        <div className="logo">
          <span className="logo-icon">🎓</span>

          <div className="logo-text">
            <span className="logo-name">CERTICHAIN</span>
            <span className="logo-tagline">
              BLOCKCHAIN CERTIFICATE VERIFICATION
            </span>
          </div>
        </div>

        <div className="nav-links">
          <a href="#">Home</a>
          <a href="#verify">Verify</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>

          <button type="button" onClick={connectWallet}>
            {walletAddress
              ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
              : 'Connect Wallet (Institution)'}
          </button>
        </div>
      </nav>

      {/* Hero */}
      <header className="hero">
        <h1>Blockchain Certificate Verification System</h1>
        <p>
          Verify the authenticity of your certificates securely and easily.
        </p>
      </header>

      <main>
        <section className="verification-section" id="verify">
          <h2>Verify Your Certificate</h2>

          <div className="verification-container">
            {/* Certificate ID Verification */}
            <div className="verification-card">
              <div className="card-icon">📄</div>
              <h3>Certificate ID</h3>
              <p>Enter your certificate ID to verify your certificate.</p>

              <label htmlFor="certificateId">Certificate ID</label>

              <input
                type="text"
                id="certificateId"
                placeholder="Enter Certificate ID"
                value={certificateId}
                onChange={(event) => setCertificateId(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !loading) handleVerify()
                }}
              />

              <button
                type="button"
                onClick={() => handleVerify()}
                disabled={loading}
              >
                {loading ? 'Checking...' : 'Verify Certificate'}
              </button>

              {message && (
                <p role="status" aria-live="polite">
                  {message}
                </p>
              )}

              {certificate && (
                <div className="certificate-result">
                  <h3>✅ Certificate Details</h3>

                  <p>
                    <strong>Certificate ID:</strong>{' '}
                    {certificate.certificateId}
                  </p>

                  <p>
                    <strong>Student Name:</strong>{' '}
                    {certificate.studentName}
                  </p>

                  <p>
                    <strong>Course:</strong> {certificate.courseName}
                  </p>

                  <p>
                    <strong>Institution:</strong> {certificate.institution}
                  </p>

                  <p>
                    <strong>Issue Date:</strong> {certificate.issueDate}
                  </p>

                  {/* SHA-256 Hash */}
                  <div className="certificate-hash">
                    <h4>🔐 SHA-256 Digital Fingerprint</h4>

                    <p className="hash-value">{certificateHash}</p>

                    <button type="button" onClick={handleCopyHash}>
                      📋 Copy Hash
                    </button>

                    {copyMessage && (
                      <p role="status">{copyMessage}</p>
                    )}
                  </div>

                  {/* Blockchain Actions */}
                  <div className="blockchain-actions">
                    <h4>⛓️ Blockchain Verification</h4>

                    <button
                      type="button"
                      onClick={recordCertificateOnBlockchain}
                      disabled={blockchainLoading}
                    >
                      {blockchainLoading
                        ? 'Please wait...'
                        : 'Record Certificate on Blockchain (Institution)'}
                    </button>

                    <button
                      type="button"
                      onClick={verifyCertificateOnBlockchain}
                      disabled={blockchainLoading}
                    >
                      {blockchainLoading
                        ? 'Please wait...'
                        : 'Verify on Blockchain'}
                    </button>

                    {blockchainMessage && (
                      <p role="status" aria-live="polite">
                        {blockchainMessage}
                      </p>
                    )}

                    {blockchainVerification &&
                      blockchainVerification.certificateId ===
                      certificate.certificateId && (
                        <div>
                          <p>
                            <strong>Blockchain status:</strong>{' '}
                            {blockchainVerification.valid
                              ? 'Valid'
                              : 'Not valid / not recorded'}
                          </p>

                          <p>
                            <strong>Issued by:</strong>{' '}
                            {blockchainVerification.issuedBy}
                          </p>

                          {blockchainVerification.issuedAt !== '0' && (
                            <p>
                              <strong>Blockchain issue date:</strong>{' '}
                              {new Date(
                                Number(blockchainVerification.issuedAt) * 1000
                              ).toLocaleString()}
                            </p>
                          )}
                        </div>
                      )}
                  </div>

                  {/* Generated QR Code */}
                  <div className="certificate-qr">
                    <h4>▦ Certificate QR Code</h4>

                    <p>
                      Scan this QR code to open this certificate's verification
                      page.
                    </p>

                    <div
                      style={{
                        background: '#ffffff',
                        display: 'inline-block',
                        padding: '14px',
                        borderRadius: '10px',
                        margin: '10px 0',
                      }}
                    >
                      <QRCodeSVG
                        key={certificate.certificateId}
                        id="certificate-qr-code"
                        value={certificateVerificationUrl}
                        size={180}
                        level="H"
                        includeMargin
                      />
                    </div>

                    <p>
                      <strong>Certificate:</strong>{' '}
                      {certificate.certificateId}
                    </p>

                    <button type="button" onClick={downloadQRCode}>
                      Download QR Code
                    </button>

                    {qrMessage && <p role="status">{qrMessage}</p>}
                  </div>
                </div>
              )}
            </div>

            {/* QR Scanning */}
            <div className="verification-card">
              <div className="card-icon">▦</div>
              <h3>QR Verification</h3>

              <p>
                Upload the QR code image on your certificate to verify its
                authenticity.
              </p>

              <label htmlFor="qrUpload">Choose QR Code Image</label>

              <input
                type="file"
                id="qrUpload"
                accept="image/*"
                onChange={handleQRUpload}
                disabled={qrLoading}
              />

              <button
                type="button"
                onClick={openQRUpload}
                disabled={qrLoading}
              >
                {qrLoading ? 'Scanning...' : 'Upload & Scan QR Code'}
              </button>

              {qrMessage && (
                <p role="status" aria-live="polite">
                  {qrMessage}
                </p>
              )}

              <div id="qr-reader"></div>
            </div>
          </div>
        </section>

        {/* Certificate Preview */}
        <section className="certificate-preview" id="certificate">
          <h2>Certificate Preview</h2>

          <div className="certificate">
            <div className="certificate-inner">
              <div className="certificate-header">
                <div className="certificate-logo">🎓</div>
                <h3>CERTICHAIN</h3>
                <p>BLOCKCHAIN CERTIFICATE VERIFICATION</p>
              </div>

              <div className="certificate-divider"></div>

              <p className="certificate-label">
                CERTIFICATE OF ACHIEVEMENT
              </p>

              <p className="presented-text">
                This certificate is proudly presented to
              </p>

              <h1 className="student-name">
                {certificate?.studentName || 'STUDENT NAME'}
              </h1>

              <div className="gold-line"></div>

              <p className="course-text">
                For successfully completing the course
              </p>

              <h2 className="course-name">
                {certificate?.courseName || 'COURSE NAME'}
              </h2>

              <p className="appreciation">
                In recognition of dedication, hard work and successful
                academic achievement.
              </p>

              <div className="certificate-details">
                <p>
                  <strong>Certificate ID:</strong>{' '}
                  {certificate?.certificateId || 'CERT2026001'}
                </p>

                <p>
                  <strong>Issue Date:</strong>{' '}
                  {certificate?.issueDate || '18 November 2025'}
                </p>
              </div>

              {certificate && (
                <div style={{ textAlign: 'center', margin: '15px 0' }}>
                  <QRCodeSVG
                    key={certificate.certificateId}
                    value={certificateVerificationUrl}
                    size={100}
                    level="H"
                    includeMargin
                  />

                  <p style={{ fontSize: '11px' }}>
                    Scan to verify certificate
                  </p>
                </div>
              )}

              <div className="certificate-bottom">
                <div className="signature">
                  <div className="signature-line"></div>
                  <p>Authorized Signature</p>
                </div>

                <div className="verification-seal">
                  <span>✓</span>
                  <small>VERIFIED</small>
                </div>

                <div className="signature">
                  <div className="signature-line"></div>
                  <p>Institution Authority</p>
                </div>
              </div>

              <p className="certificate-footer">
                SECURED BY BLOCKCHAIN TECHNOLOGY
              </p>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="features-section" id="about">
          <h2>Why Choose Our Academic Verification System?</h2>

          <div className="three-column-container">
            <div className="feature-card">
              <div className="card-icon">🎓</div>
              <h3>Degree Verification</h3>
              <p>
                Verify the authenticity of degree certificates issued by
                universities.
              </p>
            </div>

            <div className="feature-card">
              <div className="card-icon">📚</div>
              <h3>Academic Records</h3>
              <p>
                Check the authenticity of academic documents and student
                records.
              </p>
            </div>

            <div className="feature-card">
              <div className="card-icon">🛡️</div>
              <h3>Institutional Trust</h3>
              <p>
                Help employers and institutions confirm academic
                qualifications.
              </p>
            </div>
          </div>
        </section>

        {/* Institutions */}
        <section className="institutions-section">
          <h2>For Academic Institutions</h2>

          <p className="section-description">
            Our platform supports educational institutions in maintaining
            trust and transparency in academic certificate verification.
          </p>

          <div className="three-column-container">
            <div className="institution-card">
              <div className="card-icon">🏛️</div>
              <h3>Universities</h3>
              <p>Verify degree certificates awarded to graduates.</p>
            </div>

            <div className="institution-card">
              <div className="card-icon">🏫</div>
              <h3>Colleges</h3>
              <p>
                Help confirm student qualifications and course completion.
              </p>
            </div>

            <div className="institution-card">
              <div className="card-icon">💼</div>
              <h3>Employers</h3>
              <p>
                Check the authenticity of academic qualifications submitted
                by applicants.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="contact">
        <h3>CERTICHAIN</h3>
        <p>Secure and reliable academic certificate verification.</p>
        <p>
          © 2026 Academic Certificate Verification Portal. All Rights Reserved.
        </p>
      </footer>
    </>
  )
}

export default App
