const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end('Live Poll Battle WebSocket server');
});

const wss = new WebSocket.Server({ server });

const rooms = {};

function generateRoomCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}


const defaultOptions = ['HR', 'SDE', 'Testing', 'Marketing', 'Finance', 'Operations']; 

function createRoom(question, description, options, durationMs = 120_000) {
  let code;
  do {
    code = generateRoomCode();
  } while (rooms[code]);

  const defaultQuestion = "Which is the best department in the corporate?";
  const defaultDescription = "Cast your vote for the department that excels the most!";
  
  
  const finalQuestion = question || defaultQuestion;
  const finalDescription = description || defaultDescription; 
  const finalOptions = (options && Array.isArray(options) && options.length > 1) ? options : defaultOptions;

  const room = {
    code,
    question: finalQuestion,
    description: finalDescription, 
    options: finalOptions,
    votes: new Array(finalOptions.length).fill(0),
    voters: {},
    clients: new Map(),
    votingOpen: true,
    endsAt: Date.now() + durationMs,
    timer: null,
  };

  room.timer = setTimeout(() => endVoting(code), durationMs);
  rooms[code] = room;
  console.log(`Room created: ${room.code} with question: "${room.question}", description: "${room.description}" and options: [${room.options.join(', ')}]`);
  return room;
}

function endVoting(code) {
  const room = rooms[code];
  if (!room || !room.votingOpen) return;
  room.votingOpen = false;
  console.log(`Voting ended for room: ${room.code}`);
  broadcastRoom(code, {
    type: 'state_update',
    question: room.question,
    description: room.description, 
    options: room.options,
    votes: room.votes,
    votingOpen: room.votingOpen,
    endsAt: room.endsAt,
  });
}

function broadcastRoom(code, data) {
  const room = rooms[code];
  if (!room) return;
  const payload = JSON.stringify(data);
  for (const [, clientWs] of room.clients.entries()) {
    if (clientWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(payload);
    }
  }
}

function safeSend(ws, obj) {
  try {
    ws.send(JSON.stringify(obj));
  } catch (e) {
    
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return safeSend(ws, { type: 'error', message: 'Invalid JSON' });
    }

    const { type } = data;

    if (type === 'create_room') {
      const name = (data.name || '').trim();
      if (!name) return safeSend(ws, { type: 'error', message: 'Name required to create a room' });

     
      const room = createRoom(data.question, data.description, data.options);
      room.clients.set(name, ws);
      ws._room = room.code;
      ws._name = name;

      safeSend(ws, {
        type: 'room_created',
        roomCode: room.code,
        question: room.question,
        description: room.description, 
        options: room.options,
        votes: room.votes,
        votingOpen: room.votingOpen,
        endsAt: room.endsAt,
      });

      broadcastRoom(room.code, {
        type: 'state_update',
        question: room.question,
        description: room.description, 
        options: room.options,
        votes: room.votes,
        votingOpen: room.votingOpen,
        endsAt: room.endsAt,
      });

      return;
    }

    if (type === 'join_room') {
      const name = (data.name || '').trim();
      const roomCode = (data.roomCode || '').trim().toUpperCase();
      if (!name || !roomCode) return safeSend(ws, { type: 'error', message: 'Name and roomCode required to join' });

      const room = rooms[roomCode];
      if (!room) return safeSend(ws, { type: 'error', message: 'Room not found' });

      const old = room.clients.get(name);
      if (old && old !== ws) {
        try { old.send(JSON.stringify({ type: 'info', message: 'You have been disconnected because another session joined with the same name.' })); } catch (e) { }
        try { old.close(); } catch (e) { }
      }

      room.clients.set(name, ws);
      ws._room = room.code;
      ws._name = name;

      safeSend(ws, {
        type: 'joined',
        roomCode: room.code,
        question: room.question,
        description: room.description,
        options: room.options,
        votes: room.votes,
        votingOpen: room.votingOpen,
        endsAt: room.endsAt,
      });

      broadcastRoom(room.code, {
        type: 'state_update',
        question: room.question,
        description: room.description, 
        options: room.options,
        votes: room.votes,
        votingOpen: room.votingOpen,
        endsAt: room.endsAt,
      });

      return;
    }

    if (type === 'vote') {
      const roomCode = (data.roomCode || '').trim().toUpperCase();
      const name = (data.name || '').trim();
      const option = Number(data.option);
      const room = rooms[roomCode];
      if (!room) return safeSend(ws, { type: 'error', message: 'Room not found' });

      if (!room.votingOpen) return safeSend(ws, { type: 'error', message: 'Voting ended' });

      if (typeof option !== 'number' || option < 0 || option >= room.options.length) return safeSend(ws, { type: 'error', message: 'Invalid option' });

      if (typeof name !== 'string' || !name) return safeSend(ws, { type: 'error', message: 'Name required to vote' });

      if (room.voters.hasOwnProperty(name)) {
        return safeSend(ws, { type: 'error', message: 'You have already voted' });
      }

      room.votes[option] = (room.votes[option] || 0) + 1;
      room.voters[name] = option;
      console.log(`Vote received for room ${room.code}: ${name} voted for ${room.options[option]}`);

      broadcastRoom(room.code, {
        type: 'state_update',
        question: room.question,
        description: room.description, 
        options: room.options,
        votes: room.votes,
        votingOpen: room.votingOpen,
        endsAt: room.endsAt,
      });

      return;
    }

    safeSend(ws, { type: 'error', message: 'Unknown message type' });
  });

  ws.on('close', () => {
    try {
      const roomCode = ws._room;
      const name = ws._name;
      if (roomCode && rooms[roomCode]) {
        const room = rooms[roomCode];
        const existing = room.clients.get(name);
        if (existing === ws) {
          room.clients.delete(name);
          console.log(`Client ${name} disconnected from room ${roomCode}. Remaining clients: ${room.clients.size}`);

          broadcastRoom(roomCode, {
            type: 'state_update',
            question: room.question,
            description: room.description, 
            options: room.options,
            votes: room.votes,
            votingOpen: room.votingOpen,
            endsAt: room.endsAt,
          });
        }
      }
    } catch (e) {
      console.error("Error during websocket close handling:", e);
    }
  });
});

server.listen(PORT, () => console.log('Server listening on port', PORT));