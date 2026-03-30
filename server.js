const { WebSocketServer } = require("ws");
const crypto = require("crypto");

const PORT = process.env.WS_PORT || 8080;
const wss = new WebSocketServer({ port: PORT });

const rooms = new Map();
const clients = new Map();

function generateRoomCode() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function broadcast(room, message, excludeId = null) {
  const roomData = rooms.get(room);
  if (!roomData) return;
  const payload = JSON.stringify(message);
  for (const [id, ws] of Object.entries(roomData.players)) {
    if (id !== excludeId && ws.readyState === 1) {
      ws.send(payload);
    }
  }
}

function send(ws, message) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(message));
  }
}

function removePlayerFromRoom(clientId) {
  const clientData = clients.get(clientId);
  if (!clientData) return;

  const { room } = clientData;
  const roomData = rooms.get(room);
  if (!roomData) return;

  delete roomData.players[clientId];
  roomData.playerCount--;

  if (roomData.playerCount <= 0) {
    rooms.delete(room);
    console.log(`Room ${room} deleted (empty)`);
  } else {
    broadcast(room, { type: "player_left", playerId: clientId });
    console.log(`Player ${clientId} left room ${room}`);
  }

  clients.delete(clientId);
}

wss.on("connection", (ws) => {
  const clientId = crypto.randomBytes(4).toString("hex");
  clients.set(clientId, { ws, room: null });

  send(ws, { type: "connected", clientId });
  console.log(`Client connected: ${clientId}`);

  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch (e) {
      return;
    }

    const clientData = clients.get(clientId);
    if (!clientData) return;

    switch (msg.type) {
      case "create_room": {
        const roomCode = generateRoomCode();
        const charIds = msg.charIds || [0, 1, 2];
        rooms.set(roomCode, {
          host: clientId,
          players: { [clientId]: ws },
          playerCount: 1,
          charSelections: { [clientId]: charIds },
          state: "waiting",
          gameState: null
        });
        clientData.room = roomCode;
        send(ws, { type: "room_created", roomCode, playerId: clientId, isHost: true });
        console.log(`Room ${roomCode} created by ${clientId}`);
        break;
      }

      case "join_room": {
        const code = (msg.roomCode || "").toUpperCase();
        const roomData = rooms.get(code);
        if (!roomData) {
          send(ws, { type: "error", message: "Room not found" });
          break;
        }
        if (roomData.playerCount >= 2) {
          send(ws, { type: "error", message: "Room is full" });
          break;
        }
        const charIds = msg.charIds || [0, 1, 2];
        roomData.players[clientId] = ws;
        roomData.playerCount++;
        roomData.charSelections[clientId] = charIds;
        roomData.state = "ready";
        clientData.room = code;

        send(ws, { type: "room_joined", roomCode: code, playerId: clientId, isHost: false });

        const hostChars = roomData.charSelections[roomData.host] || [0, 1, 2];
        broadcast(code, {
          type: "opponent_ready",
          charIds,
          hostCharIds: hostChars,
          guestId: clientId
        });

        console.log(`Player ${clientId} joined room ${code}`);
        break;
      }

      case "char_select": {
        const room = clientData.room;
        if (!room) return;
        const roomData = rooms.get(room);
        if (!roomData) return;
        if (msg.charIds) {
          roomData.charSelections[clientId] = msg.charIds;
        }
        break;
      }

      case "input": {
        const room = clientData.room;
        if (!room) return;
        const roomData = rooms.get(room);
        if (!roomData) return;
        if (roomData.host === clientId) {
          broadcast(room, { type: "host_input", input: msg.input }, clientId);
        } else {
          broadcast(room, { type: "guest_input", input: msg.input, playerId: clientId }, clientId);
        }
        break;
      }

      case "game_state": {
        const room = clientData.room;
        if (!room) return;
        const roomData = rooms.get(room);
        if (!roomData) return;
        if (roomData.host === clientId) {
          broadcast(room, { type: "state_update", state: msg.state }, clientId);
        }
        break;
      }

      case "start_game": {
        const room = clientData.room;
        if (!room) return;
        const roomData = rooms.get(room);
        if (!roomData) return;
        if (roomData.host !== clientId) break;
        if (roomData.playerCount < 2) {
          send(ws, { type: "error", message: "Waiting for opponent" });
          break;
        }
        if (msg.charIds) {
          roomData.charSelections[clientId] = msg.charIds;
        }
        roomData.state = "playing";
        const hostChars = roomData.charSelections[roomData.host] || [0, 1, 2];
        const guestId = Object.keys(roomData.players).find(id => id !== roomData.host);
        const guestChars = roomData.charSelections[guestId] || [0, 1, 2];
        broadcast(room, {
          type: "game_start",
          hostChars,
          guestChars,
          hostId: roomData.host
        });
        console.log(`Game started in room ${room}`);
        break;
      }

      case "goal": {
        const room = clientData.room;
        if (!room) return;
        broadcast(room, { type: "goal_scored", scorer: msg.scorer, score: msg.score });
        break;
      }

      case "game_over": {
        const room = clientData.room;
        if (!room) return;
        broadcast(room, { type: "match_over", winner: msg.winner, score: msg.score });
        const roomData = rooms.get(room);
        if (roomData) roomData.state = "finished";
        break;
      }

      case "sync_request": {
        const room = clientData.room;
        if (!room) return;
        broadcast(room, { type: "sync_request", from: clientId }, clientId);
        break;
      }

      case "ping": {
        send(ws, { type: "pong", time: msg.time });
        break;
      }
    }
  });

  ws.on("close", () => {
    console.log(`Client disconnected: ${clientId}`);
    removePlayerFromRoom(clientId);
  });

  ws.on("error", () => {
    removePlayerFromRoom(clientId);
  });
});

console.log(`Anime Strikers WebSocket server running on ws://localhost:${PORT}`);
