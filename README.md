# Anime Strikers 3v3

A browser-based 3v3 top-down football/soccer game featuring 12 iconic anime characters, powered by Ethereum NFT collectibles on a local Hardhat chain.

## Characters

| Forwards | Midfielders | Defenders |
|----------|-------------|-----------|
| Monkey D. Luffy | Killua Zoldyck | All Might |
| Naruto Uzumaki | Todoroki Shoto | Guts |
| Ichigo Kurosaki | Spike Spiegel | Alucard |
| Tanjiro Kamado | Levi Ackerman | Saitama |

Each character has unique stats (Speed, Power, Technique, Stamina) and a special ability.

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [MetaMask](https://metamask.io/) browser extension (optional, for blockchain features)

## Setup

```bash
# Install dependencies
npm install

# Compile smart contracts
npx hardhat compile
```

## Running the Game

You need two or three terminal windows:

### Terminal 1 — Start local blockchain

```bash
npx hardhat node
```

This starts a local Ethereum chain at `http://127.0.0.1:8545` (chain ID `31337`).

### Terminal 2 — Deploy contract

```bash
npx hardhat run scripts/deploy.js --network localhost
```

This deploys the `AnimeStrikersNFT` contract and writes the address to `frontend/contract-config.json`.

### Terminal 3 — Serve frontend

```bash
python3 -m http.server 3000 --directory frontend
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Game Modes

### Quick Play

Click **Quick Play** on the title screen to play immediately with all 12 characters. No wallet required.

### Online Match (Multiplayer)

1. Start the WebSocket server:
   ```bash
   npm run server
   ```
2. Open the game in your browser and click **Online Match**
3. **Player 1** clicks **Create Room** and shares the 6-character room code
4. **Player 2** clicks **Online Match**, enters the code, and clicks **Join**
5. Both players pick their 3-character teams
6. The host clicks **Start Match** to begin

The host runs the game simulation and sends state updates to the guest at 20 FPS. The guest sends their inputs to the host. Both players see the same game.

For internet play, the WebSocket server must be accessible to both players (use a public IP, tunnel, or deploy to a VPS).

### Blockchain Mode

1. Click **Connect Wallet** to link MetaMask
2. Add the Hardhat local network to MetaMask:
   - Network Name: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`
3. Import a test account using one of the private keys printed by `npx hardhat node`
4. Mint a **Starter Pack** (3 random character NFTs, free, one-time)
5. Mint additional characters for 0.001 ETH each
6. Build your team from owned NFTs and play

## Controls

| Key | Action |
|-----|--------|
| `WASD` / Arrow Keys | Move |
| Space | Kick / Shoot (hold to charge) |
| E | Activate Special Ability |
| Tab | Switch controlled player |
| Q | Call for pass |

## Match Rules

- 3v3 format on a small pitch
- 2-minute match duration
- First team to 3 goals wins (or highest score when time runs out)
- You control one player at a time; the other two are AI-controlled
- Online: host runs the simulation, guest sends inputs, state synced at 20 FPS

## Project Structure

```
anime-strikers/
├── contracts/
│   └── AnimeStrikersNFT.sol       # ERC-721 smart contract (12 characters)
├── scripts/
│   └── deploy.js                  # Contract deployment script
├── server.js                      # WebSocket server for online multiplayer
├── frontend/
│   ├── index.html                 # Single-page application
│   ├── css/
│   │   └── style.css              # Anime-styled dark theme UI
│   ├── js/
│   │   ├── main.js                # Entry point, screen management
│   │   ├── blockchain.js          # ethers.js wallet + contract calls
│   │   ├── characters.js          # Character definitions + stats
│   │   ├── game.js                # Local game orchestrator, state machine
│   │   ├── player.js              # Player entity, movement, abilities
│   │   ├── ball.js                # Ball physics
│   │   ├── ai.js                  # AI state machine + behaviors
│   │   ├── physics.js             # Collision detection
│   │   ├── field.js               # Pitch layout, goals, formations
│   │   ├── renderer.js            # Canvas drawing, particles
│   │   ├── input.js               # Keyboard input tracking
│   │   ├── constants.js           # Tuning values
│   │   ├── multiplayer.js         # WebSocket client (connect, rooms, messaging)
│   │   └── multiplayer-game.js    # HostGame and GuestGame classes
│   └── contract-config.json       # Deployed contract address
├── hardhat.config.js              # Hardhat configuration
└── package.json
```
│   │   └── constants.js           # Tuning values
│   └── contract-config.json       # Deployed contract address
├── hardhat.config.js              # Hardhat configuration
└── package.json
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Rendering | HTML5 Canvas 2D |
| Game Logic | Vanilla JavaScript (ES modules) |
| Multiplayer | Node.js + WebSocket (`ws`) |
| Smart Contracts | Solidity 0.8.24 + OpenZeppelin |
| Local Chain | Hardhat 2 |
| Wallet | ethers.js v6 |
| Styling | CSS3 |

## Smart Contract

The `AnimeStrikersNFT` contract is a standard ERC-721 with:

- `mintStarterPack()` — Mint 3 random character NFTs (one-time, free)
- `mintCharacter(uint256 characterId)` — Mint a specific character (0.001 ETH)
- `getOwnedCharacterIds(address owner)` — List character IDs owned by an address
- `hasStarterPack(address)` — Check if address has claimed starter pack

## Scripts

```bash
npm run compile    # Compile Solidity contracts
npm run node       # Start local Hardhat node
npm run deploy     # Deploy contracts to localhost
npm run serve      # Serve frontend on port 3000
npm run server     # Start WebSocket server for online multiplayer
npm run dev        # Start both server and frontend
```

## License

MIT
