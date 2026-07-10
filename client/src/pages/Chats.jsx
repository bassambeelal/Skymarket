import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, timeAgo } from '../api';
import { useAuth } from '../AuthContext';

// /chats - list of all my conversations
export function ChatList() {
  const [convs, setConvs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const tick = () =>
      api('/api/chats')
        .then((c) => active && setConvs(c))
        .catch((e) => active && setError(e.message));
    tick();
    const timer = setInterval(tick, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="container narrow">
      <h1>Chats 💬</h1>
      {error && <p className="form-error">{error}</p>}
      {!convs && !error && <p className="muted">Loading…</p>}

      {convs && convs.length === 0 && (
        <div className="empty-state">
          <p>No conversations yet.</p>
          <p className="muted">Open any listing and tap “Message seller” to start one.</p>
          <Link to="/" className="btn btn-primary">Browse listings</Link>
        </div>
      )}

      {convs && convs.length > 0 && (
        <ul className="conv-list">
          {convs.map((c) => (
            <li key={c.id}>
              <Link to={'/chats/' + c.id} className="conv-item">
                <div className="seller-avatar">{c.other.name[0].toUpperCase()}</div>
                <div className="conv-info">
                  <div className="conv-top">
                    <span className="conv-name">{c.other.name}</span>
                    <span className="muted small">{timeAgo(c.lastMessageAt)}</span>
                  </div>
                  <div className="conv-listing">{c.listing?.title || 'Deleted listing'}</div>
                  <div className="conv-preview">
                    {c.lastMessage ? c.lastMessage.text : 'No messages yet — say hi!'}
                  </div>
                </div>
                {c.unread > 0 && <span className="badge">{c.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// /chats/:id - one conversation thread
export function ChatThread() {
  const { id } = useParams();
  const { user } = useAuth();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const lastCount = useRef(0);

  useEffect(() => {
    api('/api/chats/' + id).then(setConv).catch((e) => setError(e.message));
  }, [id]);

  // Poll for new messages every few seconds while the thread is open.
  useEffect(() => {
    let active = true;
    const tick = () =>
      api(`/api/chats/${id}/messages`)
        .then((m) => active && setMessages(m))
        .catch(() => {});
    tick();
    const timer = setInterval(tick, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id]);

  useEffect(() => {
    if (messages && messages.length !== lastCount.current) {
      lastCount.current = messages.length;
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    try {
      const msg = await api(`/api/chats/${id}/messages`, { method: 'POST', body: { text: t } });
      setMessages((m) => [...(m || []), msg]);
    } catch (e2) {
      setError(e2.message);
      setText(t);
    }
  }

  return (
    <div className="container narrow">
      <div className="chat-thread">
        <div className="chat-header">
          <Link to="/chats" className="back-link">←</Link>
          <div className="seller-avatar">{(conv?.other.name || '?')[0].toUpperCase()}</div>
          <div className="conv-info">
            <div className="conv-name">{conv?.other.name || '…'}</div>
            {conv?.listing && (
              <Link to={'/listing/' + conv.listing.id} className="conv-listing link">
                {conv.listing.title}
              </Link>
            )}
          </div>
        </div>

        <div className="chat-messages">
          {!messages && <p className="muted">Loading…</p>}
          {messages && messages.length === 0 && (
            <p className="muted center">No messages yet — say hi! 👋</p>
          )}
          {messages?.map((m) => (
            <div key={m.id} className={'msg ' + (m.senderId === user.id ? 'mine' : 'theirs')}>
              {m.text}
              <div className="msg-time">{timeAgo(m.createdAt)}</div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {error && <p className="form-error">{error}</p>}

        <form className="chat-input" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message…"
            maxLength={1000}
          />
          <button className="btn btn-primary" disabled={!text.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
}
