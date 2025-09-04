import React, { useEffect, useState, useRef } from 'react';

export default function PollRoom({ ws, roomCode, name, roomState }) {
  const [state, setState] = useState(roomState || null);
  const [remaining, setRemaining] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    
    try {
      const raw = localStorage.getItem(`poll_${roomCode}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.name === name) setHasVoted(true);
      }
    } catch (e) {
      console.error("Failed to load vote from localStorage:", e);
    }

    function onMessage(evt) {
      const data = JSON.parse(evt.data);
      if (data.type === 'state_update') {
       
        setState({
          question: data.question,
          description: data.description, 
          options: data.options,
          votes: data.votes,
          votingOpen: data.votingOpen,
          endsAt: data.endsAt
        });
      }
    }

    ws.addEventListener('message', onMessage);

    return () => {
      ws.removeEventListener('message', onMessage);
    };
  }, [ws, roomCode, name]);

  useEffect(() => {
    if (!state) return;

    function tick() {
      const now = Date.now();
      const left = Math.max(0, Math.ceil(((state.endsAt || now) - now) / 1000));
      setRemaining(left);

      if (!state.votingOpen && timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    tick();
    if (state.votingOpen && !timerRef.current) {
      timerRef.current = setInterval(tick, 500);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [state]);

  function doVote(index) {
    if (hasVoted) return alert('You already voted (vote persisted in localStorage)');
    if (!state || !state.votingOpen) return alert('Voting is closed');

    ws.send(JSON.stringify({ type: 'vote', roomCode, name, option: index }));

    try {
      localStorage.setItem(`poll_${roomCode}`, JSON.stringify({ name, vote: index }));
      setHasVoted(true);
    } catch (e) {
      console.error("Failed to persist vote to localStorage:", e);
    }
  }

  if (!state) return <div className="card">Connecting to room...</div>;

  // --- Winner Logic ---
  let winner = null;
  if (!state.votingOpen && state.votes && state.options.length > 0) {
    const maxVotes = Math.max(...state.votes);
    const winningOptions = state.options.filter((_, idx) => state.votes[idx] === maxVotes);

    if (maxVotes > 0) {
      if (winningOptions.length === 1) {
        winner = winningOptions[0];
      } else {
        winner = "It's a tie!";
      }
    } else {
      winner = "No votes cast.";
    }
  }
  

  return (
    <div className="card">
      <h2>Room: {roomCode}</h2>
      <p className="question">{state.question}</p>
      {state.description && <p className="description">{state.description}</p>} {/* Display Description */}

      <div className="options">
        {state.options.map((opt, idx) => (
          <div key={idx} className="option">
            <button onClick={() => doVote(idx)} disabled={hasVoted || !state.votingOpen}>
              {opt}
            </button>
            <div className="count">{state.votes?.[idx] ?? 0} votes</div>
          </div>
        ))}
      </div>

      <div className="meta">
        <div>Time remaining: <strong>{remaining}s</strong></div>
        <div>{hasVoted ? <em>You voted — thanks!</em> : <em>You haven't voted yet.</em>}</div>
        {!state.votingOpen && <div className="ended">Voting finished</div>}
        {winner && !state.votingOpen && (
          <div className="winner">
            <strong>Winner: {winner}</strong>
          </div>
        )}
      </div>

    </div>
  );
}