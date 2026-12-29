# TraceSeal — Blockchain Product Provenance & QR Verification

TraceSeal is a mobile-ready Progressive Web App (PWA) for verifying product authenticity using cryptographic QR seals, real-time supply chain tracking, anti-clone anomaly detection, Firebase Authentication & Firestore, and optional Ethereum smart-contract anchoring.

## Key Features

- **Instant QR Verification & Offline Fallback**: Scan live with the device camera, upload a QR image, or enter a product ID manually. Recent verifications are cached locally so checks still work with intermittent connectivity.
- **Anti-Clone & Anomaly Detection**: Tracks scan thresholds, velocity, and cross-border jumps to flag potentially cloned QR codes in real time.
- **Batch Registration & Printable QR Labels**: Manufacturers can register single items or bulk batches (1–25 units) and generate print-ready or downloadable PNG sticker sheets.
- **Seal Lifecycle & Ownership Claims**: Supports active, recalled, and revoked seal states with clear alerts, consumer ownership claims, and counterfeit reporting workflows.
- **Role-Based Dashboards**:
  - **Admin Dashboard**: Brand verification badges, account suspension controls, counterfeit report resolution, scan audit logs, and global analytics.
  - **Manufacturer Dashboard**: Product catalog search/filters, CSV export, supply chain milestone tracking, anomaly management, and label printing.
  - **Consumer Scanner**: Fast mobile-first verification interface with provenance timeline and report submission.
- **Installable PWA**: Works across mobile and desktop browsers with offline banner indicators and install prompts.
- **Optional Blockchain Anchoring**: Includes a Solidity `ProductRegistry` contract (Hardhat + Ethers.js) for optional on-chain registration and history verification.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router, Motion, Recharts, Lucide React
- **QR & PWA**: `html5-qrcode`, `qrcode`, `vite-plugin-pwa`
- **Backend**: Node.js, Express 4, Socket.IO, Ethers.js v6
- **Auth & Database**: Firebase Authentication (Google Sign-In & optional Email/Password) and Cloud Firestore with hardened security rules
- **Smart Contracts (Optional)**: Solidity 0.8.19, Hardhat

## Project Structure

```text
├── backend/              # Express server, API routes, optional blockchain service
├── blockchain/           # Hardhat config, ProductRegistry.sol, deploy script
├── public/               # PWA icons and static assets
├── src/
│   ├── components/       # QRScanner, PrintableQRSheet, Navbar, PWA widgets, Timeline
│   ├── context/          # AuthContext & real-time NotificationContext
│   ├── hooks/            # PWA install & online status hooks
│   ├── pages/            # Landing, Scanner, Dashboards, Registration, Product Detail
│   ├── services/         # Firestore product, verification, anomaly & export services
│   └── firebase.ts       # Firebase client initialization
├── firebase-blueprint.json
├── firestore.rules
└── vite.config.ts
```

## Getting Started

### 1. Prerequisites

- Node.js **18+** (or 20+ recommended)
- A Firebase project with **Firestore** and **Authentication** enabled

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in any optional values you need:

```bash
cp .env.example .env
```

Firebase client settings are loaded from `firebase-applet-config.json`. Before deploying your own instance:
- Replace `firebase-applet-config.json` with your own Firebase web app config (plus `firestoreDatabaseId` if using a named Firestore database).
- In **Firebase Console → Authentication → Sign-in method**, enable **Google** (and **Email/Password** if you want email logins).
- Add your production domain to **Authentication → Settings → Authorized domains**.
- Deploy and review `firestore.rules` in your Firebase project.

### 4. Run in Development

```bash
npm run dev
```

The app runs at `http://localhost:3000`.

### 5. Build & Run in Production

```bash
npm run build
npm start
```

### 6. Optional: Deploy the Local Smart Contract

If you want to anchor products to an Ethereum/Hardhat node:

```bash
npx hardhat node
# In a second terminal:
npx hardhat run blockchain/scripts/deploy.js --network localhost
```

Set `BLOCKCHAIN_NODE_URL`, `PRIVATE_KEY`, and `CONTRACT_ADDRESS` in `.env` (never commit `.env` or real private keys to GitHub).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express + Vite development server |
| `npm run build` | Build the production frontend bundle to `dist/` |
| `npm start` | Serve the production build and backend API |
| `npm run lint` | Run TypeScript type checks (`tsc --noEmit`) |
| `npm run clean` | Remove the `dist/` build directory |

## Security Notes

- Review `firestore.rules` carefully before broad public launch to confirm access policies match your deployment.
- Keep `.env`, deployer private keys, and service account credentials out of version control.

## License

MIT — see [LICENSE](./LICENSE).
