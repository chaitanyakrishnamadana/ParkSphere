import React, { useState, useContext, useEffect, useRef } from 'react';
import { X, Send } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';

const ChatBox = ({ receiverId, receiverName, onClose }) => {
  const { user } = useContext(AuthContext);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  const loadMessages = async () => {
    if (!receiverId || !user) return;
    try {
      const res = await api.get(`/chat/messages/${receiverId}`);
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch {
      // silent polling error
    }
  };

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 6000);
    return () => clearInterval(interval);
  }, [receiverId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;
    setSending(true);
    try {
      const res = await api.post('/chat/message', {
        receiverId,
        message: newMessage.trim(),
      });
      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');
    } catch {
      // ignore
    }
    setSending(false);
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '1.25rem',
        right: '1.25rem',
        width: '22rem',
        maxWidth: 'calc(100vw - 2rem)',
        zIndex: 950,
      }}
      className="animate-slide-in"
    >
      <div
        className="card p-0 overflow-hidden flex flex-col"
        style={{ height: '27rem', boxShadow: 'var(--shadow-lg)' }}
      >
        <div
          style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'var(--primary)',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center font-bold"
              style={{
                width: '2rem',
                height: '2rem',
                borderRadius: '50%',
                backgroundColor: 'rgba(255,255,255,0.18)',
                fontSize: '0.8rem',
              }}
            >
              {receiverName?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div>
              <div className="text-sm font-bold">{receiverName}</div>
              <div className="text-xs" style={{ opacity: 0.78 }}>
                Direct Message
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ opacity: 0.85 }} aria-label="Close chat">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            padding: '0.85rem',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-color)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          {messages.length === 0 ? (
            <p className="text-center text-muted text-sm" style={{ margin: 'auto 0' }}>
              No messages yet. Start the conversation.
            </p>
          ) : (
            messages.map((msg) => {
              const senderId = msg.sender || msg.senderId;
              const isMe = senderId === user?._id;
              return (
                <div
                  key={msg._id}
                  style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}
                >
                  <div
                    style={{
                      maxWidth: '78%',
                      padding: '0.55rem 0.8rem',
                      borderRadius: '0.75rem',
                      fontSize: '0.84rem',
                      backgroundColor: isMe ? 'var(--primary)' : 'var(--surface-color)',
                      color: isMe ? '#ffffff' : 'var(--text-main)',
                      border: isMe ? 'none' : '1px solid var(--border-color)',
                    }}
                  >
                    <div>{msg.content || msg.message || msg.text}</div>
                    <div
                      style={{
                        fontSize: '0.66rem',
                        textAlign: 'right',
                        marginTop: '0.2rem',
                        opacity: isMe ? 0.75 : 0.6,
                      }}
                    >
                      {new Date(msg.createdAt || msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={handleSend}
          style={{
            display: 'flex',
            gap: '0.5rem',
            borderTop: '1px solid var(--border-color)',
            backgroundColor: 'var(--surface-color)',
            padding: '0.65rem',
          }}
        >
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Write a message..."
            className="input-field"
          />
          <button type="submit" disabled={sending} className="btn btn-primary btn-sm" aria-label="Send">
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatBox;
