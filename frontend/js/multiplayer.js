let ws = null;
let clientId = null;
let roomCode = null;
let isHost = false;
let connected = false;

const handlers = {};

export function on(event, callback) {
  if (!handlers[event]) handlers[event] = [];
  handlers[event].push(callback);
}

export function off(event, callback) {
  if (!handlers[event]) return;
  handlers[event] = handlers[event].filter(cb => cb !== callback);
}

function emit(event, data) {
  if (handlers[event]) {
    for (const cb of handlers[event]) cb(data);
  }
}

export function connect(serverUrl) {
  return new Promise((resolve, reject) => {
    ws = new WebSocket(serverUrl);

    ws.onopen = () => {
      connected = true;
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch (e) {
        return;
      }

      switch (msg.type) {
        case "connected":
          clientId = msg.clientId;
          emit("connected", { clientId });
          resolve({ clientId });
          break;

        case "room_created":
          roomCode = msg.roomCode;
          isHost = true;
          emit("room_created", { roomCode, isHost: true });
          break;

        case "room_joined":
          roomCode = msg.roomCode;
          isHost = false;
          emit("room_joined", { roomCode, isHost: false });
          break;

        case "opponent_ready":
          emit("opponent_ready", msg);
          break;

        case "game_start":
          emit("game_start", msg);
          break;

        case "guest_input":
          emit("guest_input", msg);
          break;

        case "host_input":
          emit("host_input", msg);
          break;

        case "state_update":
          emit("state_update", msg.state);
          break;

        case "goal_scored":
          emit("goal_scored", msg);
          break;

        case "match_over":
          emit("match_over", msg);
          break;

        case "player_left":
          emit("player_left", msg);
          break;

        case "error":
          emit("error", msg.message);
          break;

        case "pong":
          emit("pong", msg);
          break;

        case "sync_request":
          emit("sync_request", msg);
          break;
      }
    };

    ws.onclose = () => {
      connected = false;
      emit("disconnected", {});
    };

    ws.onerror = (err) => {
      reject(new Error("WebSocket connection failed"));
    };
  });
}

export function disconnect() {
  if (ws) {
    ws.close();
    ws = null;
  }
  clientId = null;
  roomCode = null;
  isHost = false;
  connected = false;
}

export function createRoom(charIds) {
  send({ type: "create_room", charIds });
}

export function joinRoom(code, charIds) {
  send({ type: "join_room", roomCode: code, charIds });
}

export function sendInput(input) {
  send({ type: "input", input });
}

export function sendGameState(state) {
  send({ type: "game_state", state });
}

export function sendStartGame(charIds) {
  send({ type: "start_game", charIds });
}

export function sendCharSelect(charIds) {
  send({ type: "char_select", charIds });
}

export function sendGoal(scorer, score) {
  send({ type: "goal", scorer, score });
}

export function sendGameOver(winner, score) {
  send({ type: "game_over", winner, score });
}

export function sendSyncRequest() {
  send({ type: "sync_request" });
}

export function ping() {
  send({ type: "ping", time: Date.now() });
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function getClientId() { return clientId; }
export function getRoomCode() { return roomCode; }
export function getIsHost() { return isHost; }
export function isConnected() { return connected; }
