import React, { useState, useEffect, useRef } from 'react';
import PollRoom from './PollRoom';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080';

export default function App() {
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [ws, setWs] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [mode, setMode] = useState('lobby'); 

  const wsRef = useRef(null);

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  function connectAndSend(onOpenMsg) {
    const socket = new WebSocket(WS_URL);
    socket.onopen = () => {
      if (onOpenMsg) socket.send(JSON.stringify(onOpenMsg));
    };
    socket.onmessage = (evt) => {
      const data = JSON.parse(evt.data);
      if (data.type === 'room_created' || data.type === 'joined') {
        setRoomCode(data.roomCode);
        setRoomState({ question: data.question, options: data.options, votes: data.votes, votingOpen: data.votingOpen, endsAt: data.endsAt });
        setMode('inroom');
      }
      if (data.type === 'state_update') {
        setRoomState({ question: data.question, options: data.options, votes: data.votes, votingOpen: data.votingOpen, endsAt: data.endsAt });
      }

      if (data.type === 'error') {
        alert('Server: ' + data.message);
      }
    };
    socket.onclose = () => {
      
    };

    wsRef.current = socket;
    setWs(socket);
  }

  function handleCreateRoom() {
    if (!name.trim()) return alert('Please enter a unique name');
    
    connectAndSend({ 
      type: 'create_room', 
      name: name.trim(), 
      question: 'Which is the best department in the corporate?', 
      options: ['HR', 'SDE', 'Testing', 'Marketing', 'Finance', 'Operations'] 
    });
  }

  function handleJoinRoom() {
    if (!name.trim() || !roomCode.trim()) return alert('Please enter name and room code');
    connectAndSend({ type: 'join_room', name: name.trim(), roomCode: roomCode.trim().toUpperCase() });
  }

  return (
    <div className="container">
      <h1>Live Poll Battle</h1>
      {mode === 'lobby' && (
        <div className="card">
          <label>
            Your name (unique):
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="actions">
            <button onClick={handleCreateRoom}>Create new poll room</button>
            <div className="join-inline">
              <input placeholder="Room code" value={roomCode} onChange={(e) => setRoomCode(e.target.value)} />
              <button onClick={handleJoinRoom}>Join room</button>
            </div>
          </div>

          
          <p className="hint">Default poll: Best Department in Corporate (HR, SDE, Testing, etc.) — 2 mins voting window from room creation.</p>
        </div>
      )}

      {mode === 'inroom' && ws && (
        <PollRoom ws={ws} roomCode={roomCode} name={name} roomState={roomState} />
      )}
    </div>
  );
}