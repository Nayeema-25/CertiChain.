
const express = require('express')
const cors = require('cors')
const crypto = require('crypto')

const app = express()
const PORT = process.env.PORT || 5000

app.use(express.json())
app.use(cors())

// Certificate records for testing
const certificates = [
    {
        certificateId: 'CERT2026001',
        studentName: 'Abdul Mullah',
        courseName: 'Electronics Engineering',
        institution: 'ABC Engineering College',
        issueDate: '18 November 2025'
    },
    {
        certificateId: 'CERT2026002',
        studentName: 'Ayisha Pathan',
        courseName: 'Computer Science Engineering',
        institution: 'XYZ University',
        issueDate: '20 November 2025'
    }
]

// Generate SHA-256 certificate hash
function generateCertificateHash(certificate) {
    return crypto
        .createHash('sha256')
        .update(JSON.stringify(certificate))
        .digest('hex')
}

// Backend home route
app.get('/', (req, res) => {
    res.send('CERTICHAIN Backend is running!')
})

// Certificate verification API
app.get('/api/certificates/:id', (req, res) => {
    const certificateId = req.params.id

    const certificate = certificates.find(
        cert => cert.certificateId === certificateId
    )

    if (!certificate) {
        return res.status(404).json({
            success: false,
            message: 'Certificate not found!'
        })
    }

    res.json({
        success: true,
        message: 'Certificate found!',
        certificate,
        certificateHash: generateCertificateHash(certificate)
    })
})

// Local development and Vercel export
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`CERTICHAIN server running on port ${PORT}`)
    })
}

module.exports = app
