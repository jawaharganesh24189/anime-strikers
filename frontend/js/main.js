import { CHARACTERS, getCharacter } from "./characters.js";
import { Game } from "./game.js";
import { CANVAS_WIDTH, CANVAS_HEIGHT } from "./constants.js";
import { InputManager } from "./input.js";
import * as blockchain from "./blockchain.js";
import * as mp from "./multiplayer.js";
import { HostGame, GuestGame } from "./multiplayer-game.js";

let currentScreen = "title";
let game = null;
let mpGame = null;
let selectedTeam = [];
let mpSelectedTeam = [];
let ownedCharacters = [];
let isWalletConnected = false;
let walletAddress = "";
let isMultiplayer = false;
let gameMode = "local"; // "local" or "multiplayer"

const WS_URL = `ws://${window.location.hostname}:8080`;

const screens = {};
const canvas = document.getElementById("game-canvas");
const screensContainer = document.getElementById("screens");

function initScreens() {
  screens.title = document.getElementById("screen-title");
  screens.collection = document.getElementById("screen-collection");
  screens.teamselect = document.getElementById("screen-teamselect");
  screens.lobby = document.getElementById("screen-lobby");
  screens.waiting = document.getElementById("screen-waiting");
  screens.mpteamselect = document.getElementById("screen-mp-teamselect");
  screens.results = document.getElementById("screen-results");

  // Title screen buttons
  document.getElementById("btn-quickplay").addEventListener("click", startQuickPlay);
  document.getElementById("btn-multiplayer").addEventListener("click", showLobby);
  document.getElementById("btn-connect").addEventListener("click", handleConnectWallet);
  document.getElementById("btn-collection").addEventListener("click", () => showScreen("collection"));

  // Collection
  document.getElementById("btn-back-title").addEventListener("click", () => showScreen("title"));

  // Team select
  document.getElementById("btn-back-collection").addEventListener("click", () => showScreen("collection"));
  document.getElementById("btn-start-match").addEventListener("click", startLocalMatch);

  // Lobby
  document.getElementById("btn-lobby-back").addEventListener("click", () => showScreen("title"));
  document.getElementById("btn-create-room").addEventListener("click", handleCreateRoom);
  document.getElementById("btn-join-room").addEventListener("click", handleJoinRoom);
  document.getElementById("input-room-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleJoinRoom();
  });

  // Waiting
  document.getElementById("btn-cancel-room").addEventListener("click", handleCancelRoom);
  document.getElementById("display-room-code").addEventListener("click", () => {
    const code = mp.getRoomCode();
    if (code) {
      navigator.clipboard?.writeText(code).catch(() => {});
      document.getElementById("display-room-code").style.color = "#4CAF50";
      setTimeout(() => {
        document.getElementById("display-room-code").style.color = "";
      }, 800);
    }
  });

  // MP Team select
  document.getElementById("btn-mp-back").addEventListener("click", handleLeaveMP);
  document.getElementById("btn-mp-start").addEventListener("click", handleMPStart);

  // Results
  document.getElementById("btn-play-again").addEventListener("click", handlePlayAgain);
  document.getElementById("btn-back-menu").addEventListener("click", handleBackToMenu);

  // Wallet events
  window.addEventListener("walletChanged", (e) => {
    if (e.detail.address) {
      walletAddress = e.detail.address;
      isWalletConnected = true;
    } else {
      walletAddress = "";
      isWalletConnected = false;
    }
    updateWalletUI();
  });
}

function showScreen(name) {
  currentScreen = name;
  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle("active", key === name);
  }
  screensContainer.style.display = name === "game" ? "none" : "flex";
  canvas.style.display = name === "game" ? "block" : "none";

  if (name === "collection" && isWalletConnected) {
    loadCollection();
  }
}

// WALLET
async function handleConnectWallet() {
  const btn = document.getElementById("btn-connect");
  btn.textContent = "Connecting...";
  btn.disabled = true;
  try {
    await blockchain.switchToLocalNetwork();
    walletAddress = await blockchain.connectWallet();
    isWalletConnected = true;
    updateWalletUI();
    showScreen("collection");
  } catch (e) {
    alert("Failed to connect: " + e.message);
  } finally {
    btn.textContent = "Connect Wallet";
    btn.disabled = false;
  }
}

function updateWalletUI() {
  const addrDisplay = document.getElementById("wallet-address");
  const btnConnect = document.getElementById("btn-connect");
  const btnCollection = document.getElementById("btn-collection");

  if (isWalletConnected && walletAddress) {
    addrDisplay.textContent = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
    addrDisplay.style.display = "inline";
    btnConnect.textContent = "Connected";
    btnConnect.classList.add("connected");
    btnCollection.style.display = "inline-block";
  } else {
    addrDisplay.style.display = "none";
    btnConnect.textContent = "Connect Wallet";
    btnConnect.classList.remove("connected");
    btnCollection.style.display = "none";
  }
}

// COLLECTION
async function loadCollection() {
  const grid = document.getElementById("collection-grid");
  grid.innerHTML = "";

  if (!isWalletConnected) {
    grid.innerHTML = '<p class="info-text">Connect your wallet to view your collection.</p>';
    return;
  }

  try {
    ownedCharacters = await blockchain.getOwnedCharacters();
    const hasPack = await blockchain.hasStarterPack();
    document.getElementById("btn-mint-starter").style.display = hasPack ? "none" : "inline-block";

    if (ownedCharacters.length === 0) {
      grid.innerHTML = '<p class="info-text">No characters yet. Mint your starter pack!</p>';
      return;
    }

    const charCounts = {};
    for (const id of ownedCharacters) {
      charCounts[id] = (charCounts[id] || 0) + 1;
    }

    for (const [charId, count] of Object.entries(charCounts)) {
      grid.appendChild(createCharacterCard(getCharacter(parseInt(charId)), count));
    }
  } catch (e) {
    grid.innerHTML = `<p class="info-text">Error: ${e.message}</p>`;
  }
}

function createCharacterCard(char, count = 1) {
  const card = document.createElement("div");
  card.className = "char-card";
  card.dataset.charId = char.id;
  card.style.borderColor = char.colors.primary;

  card.innerHTML = `
    <div class="card-header" style="background: ${char.colors.primary}">
      <span class="card-position">${char.position}</span>
      <span class="card-count">${count > 1 ? "x" + count : ""}</span>
    </div>
    <div class="card-body">
      <h3 class="card-name">${char.name}</h3>
      <p class="card-anime">${char.anime}</p>
      <div class="stat-bars">
        <div class="stat-row"><span>SPD</span><div class="stat-bar"><div class="stat-fill" style="width:${char.stats.speed * 10}%; background:${char.colors.primary}"></div></div><span>${char.stats.speed}</span></div>
        <div class="stat-row"><span>PWR</span><div class="stat-bar"><div class="stat-fill" style="width:${char.stats.power * 10}%; background:${char.colors.primary}"></div></div><span>${char.stats.power}</span></div>
        <div class="stat-row"><span>TEC</span><div class="stat-bar"><div class="stat-fill" style="width:${char.stats.technique * 10}%; background:${char.colors.primary}"></div></div><span>${char.stats.technique}</span></div>
        <div class="stat-row"><span>STA</span><div class="stat-bar"><div class="stat-fill" style="width:${char.stats.stamina * 10}%; background:${char.colors.primary}"></div></div><span>${char.stats.stamina}</span></div>
      </div>
      <div class="card-ability">
        <strong>${char.special.name}</strong>
        <p>${char.special.description}</p>
      </div>
    </div>
  `;

  return card;
}

// LOCAL QUICK PLAY
function startQuickPlay() {
  gameMode = "local";
  selectedTeam = [CHARACTERS[0], CHARACTERS[1], CHARACTERS[2]];
  showScreen("teamselect");
  renderLocalTeamSelect();
}

function renderLocalTeamSelect() {
  const grid = document.getElementById("teamselect-grid");
  grid.innerHTML = "";

  for (const char of CHARACTERS) {
    const card = createCharacterCard(char);
    card.addEventListener("click", () => {
      const idx = selectedTeam.findIndex(c => c.id === char.id);
      if (idx >= 0) {
        selectedTeam.splice(idx, 1);
        card.classList.remove("selected");
      } else if (selectedTeam.length < 3) {
        selectedTeam.push(char);
        card.classList.add("selected");
      }
      updateSelectedDisplay("selected-team", selectedTeam, "btn-start-match");
    });
    if (selectedTeam.some(c => c.id === char.id)) card.classList.add("selected");
    grid.appendChild(card);
  }
  updateSelectedDisplay("selected-team", selectedTeam, "btn-start-match");
}

function updateSelectedDisplay(containerId, team, btnId) {
  const div = document.getElementById(containerId);
  div.innerHTML = team.map(c =>
    `<span class="selected-tag" style="background:${c.colors.primary}">${c.name}</span>`
  ).join("") + (team.length < 3 ? `<span class="selected-tag empty">${3 - team.length} more</span>` : "");
  if (btnId) document.getElementById(btnId).disabled = team.length !== 3;
}

function startLocalMatch() {
  if (selectedTeam.length !== 3) return;

  const aiTeam = [];
  const available = CHARACTERS.filter(c => !selectedTeam.some(s => c.id === s.id));
  for (let i = 0; i < 3 && available.length > 0; i++) {
    const idx = Math.floor(Math.random() * available.length);
    aiTeam.push(available.splice(idx, 1)[0]);
  }
  while (aiTeam.length < 3) aiTeam.push(CHARACTERS[3 + aiTeam.length]);

  showScreen("game");
  game = new Game(canvas, selectedTeam, aiTeam);
  mpGame = null;
  requestAnimationFrame(gameLoop);
}

// MULTIPLAYER LOBBY
function showLobby() {
  gameMode = "multiplayer";
  showScreen("lobby");
  document.getElementById("lobby-status").textContent = "";
}

async function ensureMPConnected() {
  if (mp.isConnected()) return true;
  try {
    await mp.connect(WS_URL);
    return true;
  } catch (e) {
    document.getElementById("lobby-status").textContent = "Cannot connect to server. Make sure the WebSocket server is running (node server.js)";
    return false;
  }
}

async function handleCreateRoom() {
  const btn = document.getElementById("btn-create-room");
  btn.textContent = "Connecting...";
  btn.disabled = true;

  if (!await ensureMPConnected()) {
    btn.textContent = "Create Room";
    btn.disabled = false;
    return;
  }

  setupMPEventHandlers();
  mp.createRoom([0, 1, 2]);
}

async function handleJoinRoom() {
  const codeInput = document.getElementById("input-room-code");
  const code = codeInput.value.trim().toUpperCase();
  if (code.length !== 6) {
    document.getElementById("lobby-status").textContent = "Enter a valid 6-character room code";
    return;
  }

  const btn = document.getElementById("btn-join-room");
  btn.textContent = "...";
  btn.disabled = true;

  if (!await ensureMPConnected()) {
    btn.textContent = "Join";
    btn.disabled = false;
    return;
  }

  setupMPEventHandlers();
  mp.joinRoom(code, [0, 1, 2]);
}

function setupMPEventHandlers() {
  mp.off("room_created", onRoomCreated);
  mp.off("room_joined", onRoomJoined);
  mp.off("opponent_ready", onOpponentReady);
  mp.off("game_start", onGameStart);
  mp.off("error", onMPError);
  mp.off("player_left", onPlayerLeft);

  mp.on("room_created", onRoomCreated);
  mp.on("room_joined", onRoomJoined);
  mp.on("opponent_ready", onOpponentReady);
  mp.on("game_start", onGameStart);
  mp.on("error", onMPError);
  mp.on("player_left", onPlayerLeft);
}

function onRoomCreated(data) {
  document.getElementById("display-room-code").textContent = data.roomCode;
  showScreen("waiting");
  mpSelectedTeam = [CHARACTERS[0], CHARACTERS[1], CHARACTERS[2]];
}

function onRoomJoined(data) {
  mpSelectedTeam = [CHARACTERS[0], CHARACTERS[1], CHARACTERS[2]];
  showMPTeamSelect();
  document.getElementById("mp-opponent-status").textContent = "Connected!";
  document.getElementById("mp-opponent-status").classList.add("connected");
}

function onOpponentReady(data) {
  showMPTeamSelect();
  document.getElementById("mp-opponent-status").textContent = "Opponent joined! Pick your team.";
  document.getElementById("mp-opponent-status").classList.add("connected");
}

function onGameStart(data) {
  const hostChars = data.hostChars.map(id => getCharacter(id));
  const guestChars = data.guestChars.map(id => getCharacter(id));
  const isHost = mp.getIsHost();

  showScreen("game");
  game = null;

  if (isHost) {
    mpGame = new HostGame(canvas, hostChars, guestChars);
  } else {
    mpGame = new GuestGame(canvas);
  }

  requestAnimationFrame(mpGameLoop);
}

function onMPError(message) {
  document.getElementById("lobby-status").textContent = message;
  const btnCreate = document.getElementById("btn-create-room");
  const btnJoin = document.getElementById("btn-join-room");
  btnCreate.textContent = "Create Room";
  btnCreate.disabled = false;
  btnJoin.textContent = "Join";
  btnJoin.disabled = false;
}

function onPlayerLeft() {
  if (currentScreen === "game") {
    showResults(true);
  } else {
    document.getElementById("mp-opponent-status").textContent = "Opponent disconnected";
    document.getElementById("mp-opponent-status").classList.remove("connected");
  }
}

function handleCancelRoom() {
  mp.disconnect();
  showScreen("lobby");
  document.getElementById("btn-create-room").textContent = "Create Room";
  document.getElementById("btn-create-room").disabled = false;
}

function handleLeaveMP() {
  mp.disconnect();
  showScreen("title");
}

// MP TEAM SELECT
function showMPTeamSelect() {
  showScreen("mpteamselect");
  renderMPTeamSelect();
}

function renderMPTeamSelect() {
  const grid = document.getElementById("mp-teamselect-grid");
  grid.innerHTML = "";

  for (const char of CHARACTERS) {
    const card = createCharacterCard(char);
    card.addEventListener("click", () => {
      const idx = mpSelectedTeam.findIndex(c => c.id === char.id);
      if (idx >= 0) {
        mpSelectedTeam.splice(idx, 1);
        card.classList.remove("selected");
      } else if (mpSelectedTeam.length < 3) {
        mpSelectedTeam.push(char);
        card.classList.add("selected");
      }
      updateSelectedDisplay("mp-selected-team", mpSelectedTeam, "btn-mp-start");
    });
    if (mpSelectedTeam.some(c => c.id === char.id)) card.classList.add("selected");
    grid.appendChild(card);
  }
  updateSelectedDisplay("mp-selected-team", mpSelectedTeam, "btn-mp-start");
}

function handleMPStart() {
  if (mpSelectedTeam.length !== 3) return;

  const charIds = mpSelectedTeam.map(c => c.id);

  if (mp.getIsHost()) {
    mp.sendStartGame(charIds);
  } else {
    mp.sendCharSelect(charIds);
    document.getElementById("mp-opponent-status").textContent = "Ready! Waiting for host to start...";
  }
}

// GAME LOOP
function gameLoop(timestamp) {
  if (!game || currentScreen !== "game" || gameMode !== "local") return;

  const dt = 1 / 60;
  game.update(dt);

  if (game.matchOver) {
    setTimeout(() => showResults(false), 1500);
    return;
  }

  requestAnimationFrame(gameLoop);
}

function mpGameLoop(timestamp) {
  if (!mpGame || currentScreen !== "game" || gameMode !== "multiplayer") return;

  const dt = 1 / 60;
  const input = mp.getInputFromDOM ? mp.getInputFromDOM() : null;

  mpGame.update(dt, inputManager);
  mpGame.render();

  if (mpGame.matchOver) {
    if (mp.getIsHost()) {
      mp.sendGameOver(mpGame.getWinner(), mpGame.score);
    }
    setTimeout(() => showResults(true), 1500);
    return;
  }

  requestAnimationFrame(mpGameLoop);
}

let inputManager = null;

// RESULTS
function showResults(isMultiplayerMatch = false) {
  showScreen("results");

  const ref = isMultiplayerMatch ? mpGame : game;
  if (!ref) return;

  const winner = ref.getWinner();
  const score = isMultiplayerMatch ? mpGame.score : ref.score;
  const myTeamIndex = isMultiplayerMatch ? (mp.getIsHost() ? 0 : 1) : 0;
  const titleEl = document.getElementById("result-title");

  if (winner === -1) {
    titleEl.textContent = "DRAW";
    titleEl.className = "result-draw";
  } else if (winner === myTeamIndex) {
    titleEl.textContent = isMultiplayerMatch ? "YOU WIN!" : "VICTORY!";
    titleEl.className = "result-win";
  } else {
    titleEl.textContent = isMultiplayerMatch ? "YOU LOSE" : "DEFEAT";
    titleEl.className = "result-lose";
  }

  document.getElementById("result-score").textContent = `${score[0]} - ${score[1]}`;

  const statsDiv = document.getElementById("result-stats");
  if (isMultiplayerMatch) {
    statsDiv.innerHTML = `<div class="stat-line"><span>Mode</span><span>Online</span></div>`;
  } else {
    statsDiv.innerHTML = `<div class="stat-line"><span>Shots</span><span>${ref.stats?.shots?.[0] || 0}</span></div>`;
  }

  document.getElementById("btn-mint-reward").style.display = "none";
}

function handlePlayAgain() {
  if (gameMode === "multiplayer") {
    mp.disconnect();
    showScreen("lobby");
  } else {
    startQuickPlay();
  }
}

function handleBackToMenu() {
  if (gameMode === "multiplayer") {
    mp.disconnect();
  }
  gameMode = "local";
  showScreen("title");
}

// MINT HANDLERS
document.addEventListener("DOMContentLoaded", () => {
  initScreens();
  showScreen("title");

  document.getElementById("btn-mint-starter")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-mint-starter");
    btn.textContent = "Minting...";
    btn.disabled = true;
    try {
      ownedCharacters = await blockchain.mintStarterPack();
      loadCollection();
    } catch (e) {
      alert("Mint failed: " + e.message);
    } finally {
      btn.textContent = "Mint Starter Pack";
      btn.disabled = false;
    }
  });

  document.getElementById("btn-mint-new")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-mint-new");
    btn.textContent = "Minting...";
    btn.disabled = true;
    try {
      const charId = Math.floor(Math.random() * 12);
      ownedCharacters = await blockchain.mintCharacter(charId);
      loadCollection();
    } catch (e) {
      alert("Mint failed: " + e.message);
    } finally {
      btn.textContent = "Mint Character";
      btn.disabled = false;
    }
  });
});
