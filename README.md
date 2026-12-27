# CERTICHAIN
### Blockchain-Based Academic Certificate Verification System

CERTICHAIN is a proposed platform designed to make academic certificate verification more secure, transparent, and accessible.

## Phase 1: UI/UX Design & Static Frontend Development

This phase focuses on developing the static frontend interface using HTML5 and CSS3.

## Technologies Used
- HTML5
- CSS3

## Website Features
- Navigation bar
- Certificate ID input interface
- QR code image upload interface
- Sample certificate preview
- Academic verification features
- Responsive website layout

## Project Structure
- index.html
- style.css

## Current Phase
Phase 1: Static Frontend Development

Note: Certificate verification, QR scanning, and blockchain integration are not functional in this phase.





## Phase 2: Dynamic Functionality Development

In this phase, dynamic functionalities were developed using JavaScript and React.js to enable interactive certificate verification, QR code scanning, backend integration, and Ethereum blockchain interaction.

### 1. Frontend Development
- Developed the interactive user interface using React.js, JavaScript, HTML, and CSS.
- Implemented certificate verification through a unique Certificate ID.
- Added dynamic display of certificate details and verification results.
- Integrated user feedback messages for successful operations and errors.

### 2. QR Code Generation and Scanning
- Implemented unique QR code generation for each certificate.
- Each QR code contains a certificate-specific verification URL.
- Integrated QR code scanning using the `html5-qrcode` library.
- Enabled users to upload QR code images and automatically retrieve the corresponding certificate.
- Used `qrcode.react` for QR code generation.

### 3. Backend Integration
- Developed the backend using Node.js and Express.js.
- Implemented REST API endpoints to retrieve certificate information using Certificate IDs.
- Connected the React frontend with the backend API.
- Implemented dynamic retrieval and display of:
  - Certificate ID
  - Student Name
  - Course Name
  - Institution Name
  - Issue Date

### 4. Certificate Hash Generation
- Integrated the SHA-256 cryptographic hashing algorithm using Node.js.
- Generated a unique digital hash for each certificate record.
- Used the generated hash as the digital fingerprint for blockchain verification.

### 5. Ethereum Blockchain Integration
- Integrated the application with a smart contract deployed on the Ethereum Sepolia test network.
- Used `ethers.js` to communicate with the smart contract.
- Implemented certificate hash recording through institutional wallet transactions.
- Implemented read-only blockchain verification to check whether a certificate hash has been recorded.
- Integrated MetaMask for institutional wallet connection and transaction approval.
- Enabled public blockchain verification without requiring users to connect MetaMask.

### 6. Test Certificate Records

The system was tested using two separate certificate records to confirm that each Certificate ID retrieves its own corresponding student information.

| Certificate ID | Student Name | Course |
|---|---|---|
| `CERT2026001` | Abdul Mullah | Electronics Engineering |
| `CERT2026002` | Ayisha Pathan | Computer Science Engineering |

Both records were successfully tested through Certificate ID verification, with their corresponding details displayed independently.

### 7. User Interaction and Feedback
- Added loading indicators during certificate verification.
- Displayed success and error messages for certificate lookup.
- Provided feedback during QR code scanning.
- Added wallet connection status.
- Displayed blockchain transaction and verification results.
- Implemented certificate hash copying and QR code downloading.

### 8. Deployment
- Uploaded and maintained the project source code using GitHub.
- Deployed the frontend and backend using Vercel.
- Configured API routing to connect the deployed frontend with the backend.
- Tested certificate verification through the deployed application.

### Phase 2 Outcome

Successfully developed the dynamic functionality of CertiChain, connecting the React frontend, Node.js backend, QR code system, cryptographic hashing, and Ethereum Sepolia smart contract.

The application now supports certificate retrieval through unique IDs and QR codes, displays certificate information, and provides blockchain-based authenticity verification. Institutional users can also record certificate hashes through MetaMask-approved transactions.

This phase establishes the functional integration between the frontend, backend, and blockchain components of the CertiChain project.
