# Dice Game - Privacy-Preserving Dice Game

A privacy-preserving dice game built with FHEVM that allows users to guess if a secret number (1-10) is small (1-5) or large (6-10) without revealing the actual number.

## Features

- **Privacy-Preserving**: The secret number is encrypted using FHE (Fully Homomorphic Encryption) and never revealed
- **Fair Gameplay**: Users can only see if their guess was correct, not the actual number
- **Round-Based**: Each round lasts 3 minutes, after which the round is settled
- **Admin Panel**: Admins can set new secret numbers to start new rounds
- **Rainbow Wallet Integration**: Uses RainbowKit for wallet connection

## Project Structure

```
dice-game/
├── contracts/
│   └── DiceGame.sol          # Main game contract
├── test/
│   ├── DiceGame.ts          # Local tests
│   └── DiceGameSepolia.ts   # Sepolia testnet tests
├── deploy/
│   └── deploy.ts            # Deployment script
├── frontend/                 # Next.js frontend
│   ├── app/
│   ├── components/
│   ├── hooks/
│   └── config/
└── tasks/
    └── DiceGame.ts          # Hardhat tasks
```

## Setup

### Prerequisites

- Node.js >= 20
- npm >= 7.0.0

### Installation

1. Install dependencies:
```bash
npm install
cd frontend
npm install
```

2. Set up environment variables:
```bash
# For Hardhat
npx hardhat vars setup

# For frontend (create .env.local)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_project_id
NEXT_PUBLIC_INFURA_API_KEY=your_infura_key
```

## Usage

### Compile Contracts

```bash
npm run compile
```

### Run Tests

```bash
# Local tests (mock FHEVM)
npm test

# Sepolia testnet tests
npm run test:sepolia
```

### Deploy Contracts

```bash
# Deploy to localhost
npx hardhat deploy --network localhost

# Deploy to Sepolia
npx hardhat deploy --network sepolia
```

### Run Frontend

```bash
cd frontend

# Generate ABI files
npm run genabi

# Start development server
npm run dev
```

## Game Flow

1. **Admin sets secret number**: Admin encrypts a number (1-10) and submits it to start a new round
2. **Users guess**: Users choose "Small (1-5)" or "Large (6-10)" and submit their encrypted guess
3. **Result calculation**: The contract compares the encrypted guess with the encrypted secret number
4. **Result decryption**: Users can decrypt their result to see if they guessed correctly
5. **Round settlement**: After 3 minutes, anyone can settle the round
6. **New round**: Admin can start a new round with a new secret number

## Contract Functions

### User Functions

- `guess(encryptedGuess, inputProof)`: Submit a guess (0 = small, 1 = large)
- `getMyResult()`: Get your encrypted result
- `settleRound()`: Settle the current round (can be called by anyone after round duration)

### Admin Functions

- `setSecretNumber(encryptedSecret, inputProof)`: Set a new encrypted secret number (1-10)

### View Functions

- `getRoundInfo()`: Get current round information
- `hasUserGuessed(user)`: Check if a user has guessed in the current round
- `getSecretNumber()`: Get the encrypted secret number (still encrypted)

## Testing

The test suite includes:

- Contract initialization tests
- Admin-only function tests
- Guess submission and result verification
- Round management tests
- Edge cases (small/large numbers, multiple guesses, etc.)

## License

BSD-3-Clause-Clear
