import React, { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import api from '../services/api';
import { SkeletonList } from './SkeletonCard';

const ChatList = ({ onSelectUser }) => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchConvos = async () => {
      try {
        const res = await api.get('/chat/conversations');
        setConversations(Array.isArray(res.data) ? res.data : []);
      } catch {
        // ignore
      }
      setLoading(false);
    };
    fetchConvos();
    const interval = setInterval(fetchConvos, 8000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <SkeletonList count={3} />;

  if (conversations.length === 0) {
    return (
      <div className="card text-center py-12">
        <MessageSquare size={36} className="text-muted mx-auto mb-3" />
        <h3 className="text-base font-bold mb-1">No Conversations Yet</h3>
        <p className="text-sm text-muted">
          Messages with parking owners or drivers will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {conversations.map((c) => (
        <button
          key={c._id || c.userId}
          type="button"
          onClick={() => onSelectUser({ _id: c.userId, name: c.userName })}
          className="card card-hover text-left p-4 flex items-center gap-4"
        >
          <div className="avatar">{c.userName?.charAt(0)?.toUpperCase() || 'U'}</div>
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center mb-1 gap-2">
              <h4 className="font-bold text-sm truncate">{c.userName}</h4>
              <span className="text-xs text-muted shrink-0">
                {c.lastMessageAt
                  ? new Date(c.lastMessageAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}
              </span>
            </div>
            <p className="text-xs text-muted line-clamp-1">{c.lastMessage}</p>
          </div>
          {c.unreadCount > 0 && (
            <span className="badge badge-success">{c.unreadCount}</span>
          )}
        </button>
      ))}
    </div>
  );
};

export default ChatList;
