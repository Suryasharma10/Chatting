import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import api from '../services/api';
import socket from '../socket/socket';
import Sidebar from '../components/Sidebar';

const EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥'];

const formatMessageDate = (date) => {
  const today = new Date();
  const target = new Date(date);
  const diffDays = Math.floor((today.setHours(0, 0, 0, 0) - target.setHours(0, 0, 0, 0)) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return target.toLocaleDateString(undefined, { weekday: 'long' });
  return target.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function Chat({ currentUser, setCurrentUser }) {
  const resolvedUser = currentUser || JSON.parse(localStorage.getItem('user') || 'null');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingUserId, setTypingUserId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState('');
  const [unreadCounts, setUnreadCounts] = useState({});
  const messagesEndRef = useRef(null);
  const typingTimerRef = useRef(null);

  const currentUserId = resolvedUser?._id;

  useEffect(() => {
    if (!currentUserId) return;

    socket.connect();
    socket.emit('registerUser', currentUserId);

    const handleReceiveMessage = (msg) => {
      const senderId = String(msg.senderId?._id || msg.senderId || '');
      const receiverId = String(msg.receiverId?._id || msg.receiverId || '');
      const selectedUserId = selectedUser ? String(selectedUser._id) : '';

      if (senderId !== currentUserId && senderId !== selectedUserId) {
        setUnreadCounts((prev) => ({ ...prev, [senderId]: (prev[senderId] || 0) + 1 }));
      }

      const belongsToCurrentChat =
        (senderId === currentUserId && receiverId === selectedUserId) ||
        (senderId === selectedUserId && receiverId === currentUserId);

      if (belongsToCurrentChat) {
        setMessages((prev) => {
          const exists = prev.some((messageItem) => messageItem._id === msg._id);
          return exists ? prev : [...prev, msg];
        });
      }
    };

    const handleTypingSignal = ({ senderId }) => {
      if (senderId === selectedUser?._id) {
        setTypingUserId(senderId);
        setIsTyping(true);
      }
    };

    const handleStopTypingSignal = ({ senderId }) => {
      if (senderId === selectedUser?._id) {
        setTypingUserId(null);
        setIsTyping(false);
      }
    };

    const handleUserStatus = ({ userId, isOnline, lastSeen }) => {
      setUsers((prev) =>
        prev.map((user) =>
          user._id === userId ? { ...user, isOnline, lastSeen } : user
        )
      );
    };

    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('typing', handleTypingSignal);
    socket.on('stopTyping', handleStopTypingSignal);
    socket.on('userStatus', handleUserStatus);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('typing', handleTypingSignal);
      socket.off('stopTyping', handleStopTypingSignal);
      socket.off('userStatus', handleUserStatus);
    };
  }, [currentUserId, selectedUser]);

  useEffect(() => {
    if (!currentUserId) return;

    const fetchUsers = async () => {
      try {
        const response = await api.get('/users', {
          params: { currentUserId, search: searchText },
        });
        setUsers(response.data.users || []);
      } catch (error) {
        console.error(error);
      }
    };

    fetchUsers();
  }, [currentUserId, searchText]);

  useEffect(() => {
    if (!selectedUser || !currentUserId) {
      setMessages([]);
      return;
    }

    const fetchMessages = async () => {
      try {
        const response = await api.get(`/messages/${currentUserId}/${selectedUser._id}`);
        setMessages(response.data || []);
        setUnreadCounts((prev) => ({ ...prev, [selectedUser._id]: 0 }));
      } catch (error) {
        toast.error(error.response?.data?.message || 'Unable to load chat history.');
      }
    };

    fetchMessages();
  }, [selectedUser, currentUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const groupedMessages = useMemo(() => {
    const groups = {};

    messages.forEach((msg) => {
      const key = formatMessageDate(msg.createdAt);
      groups[key] = groups[key] || [];
      groups[key].push(msg);
    });

    return groups;
  }, [messages]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    socket.disconnect();
    setCurrentUser(null);
    window.location.href = '/login';
  };

  const emitTyping = (value) => {
    if (!selectedUser || !currentUserId) return;

    socket.emit(value ? 'typing' : 'stopTyping', {
      senderId: currentUserId,
      receiverId: selectedUser._id,
    });
  };

  const handleInputChange = (event) => {
    const value = event.target.value;
    setMessage(value);

    if (selectedUser && value.trim()) {
      emitTyping(true);

      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => emitTyping(false), 1200);
    }
  };

  const handleSendMessage = () => {
    if (!selectedUser || !currentUserId || !message.trim()) return;

    const payload = {
      senderId: currentUserId,
      receiverId: selectedUser._id,
      text: message.trim(),
      type: 'text',
    };

    socket.emit('sendMessage', payload);
    socket.emit('stopTyping', {
      senderId: currentUserId,
      receiverId: selectedUser._id,
    });
    setMessage('');
    setIsTyping(false);
  };

  const uploadAttachment = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !selectedUser || !currentUserId) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploading(true);
      const response = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const payload = {
        senderId: currentUserId,
        receiverId: selectedUser._id,
        type: file.type.startsWith('image/') ? 'image' : 'file',
        mediaUrl: response.data.url,
        fileName: response.data.fileName,
        mimeType: response.data.mimetype,
        text: file.type.startsWith('image/') ? '' : `Shared file: ${response.data.fileName}`,
      };

      socket.emit('sendMessage', payload);
      toast.success('Attachment sent successfully');
      event.target.value = '';
    } catch (error) {
      toast.error(error.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleReaction = async (messageId, emoji) => {
    const targetMessage = messages.find((item) => item._id === messageId);
    if (!targetMessage) return;

    const existingReaction = targetMessage.reactions?.find((reaction) => reaction.userId === currentUserId && reaction.emoji === emoji);

    const updatedReactions = existingReaction
      ? (targetMessage.reactions || []).filter((reaction) => !(reaction.userId === currentUserId && reaction.emoji === emoji))
      : [...(targetMessage.reactions || []), { userId: currentUserId, emoji }];

    try {
      const response = await api.put(`/messages/${messageId}`, { reactions: updatedReactions });
      setMessages((prev) => prev.map((item) => (item._id === messageId ? response.data : item)));
    } catch (error) {
      toast.error('Unable to add reaction.');
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await api.delete(`/messages/${messageId}`);
      setMessages((prev) => prev.filter((item) => item._id !== messageId));
    } catch (error) {
      toast.error('Unable to delete message');
    }
  };

  const handleEdit = async (messageId) => {
    if (!editText.trim()) return;

    try {
      const response = await api.put(`/messages/${messageId}`, { text: editText.trim() });
      setMessages((prev) => prev.map((item) => (item._id === messageId ? response.data : item)));
      setEditingMessageId(null);
      setEditText('');
    } catch (error) {
      toast.error('Unable to edit message');
    }
  };

  if (!resolvedUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="rounded-2xl border border-slate-700 bg-slate-900 px-6 py-8 text-center">
          <p className="text-lg font-medium">Session expired</p>
          <p className="mt-2 text-sm text-slate-400">Please log in again to continue chatting.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100 lg:flex-row">
      <Sidebar
        users={users}
        currentUser={resolvedUser}
        selectedUser={selectedUser}
        setSelectedUser={setSelectedUser}
        unreadCounts={unreadCounts}
        searchText={searchText}
        setSearchText={setSearchText}
        onLogout={handleLogout}
      />

      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.18),transparent_30%),linear-gradient(180deg,#0f172a_0%,#111827_100%)] lg:p-4">
        {selectedUser ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/40 shadow-2xl shadow-black/20">
            <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-5 py-4 backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 text-sm font-semibold text-white">
                    {selectedUser.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 ${selectedUser.isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                </div>

                <div>
                  <h3 className="font-semibold text-white">{selectedUser.name}</h3>
                  <p className="text-xs text-slate-300">
                    {selectedUser.isOnline ? 'Online now' : `Last seen ${new Date(selectedUser.lastSeen || Date.now()).toLocaleString()}`}
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
                {unreadCounts[selectedUser._id] || 0} unread
              </span>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
              {Object.entries(groupedMessages).map(([dateKey, dateMessages]) => (
                <div key={dateKey}>
                  <div className="mb-4 flex justify-center">
                    <span className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
                      {dateKey}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {dateMessages.map((msg) => {
                      const isCurrentUser = String(msg.senderId?._id || msg.senderId) === String(currentUserId);
                      const senderName = msg.senderId?.name || 'You';

                      return (
                        <div key={msg._id} className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[75%] rounded-2xl px-3 py-2 shadow-lg ${isCurrentUser ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-100'}`}>
                            {!isCurrentUser && <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">{senderName}</p>}

                            {msg.type === 'image' && msg.mediaUrl ? (
                              <img src={msg.mediaUrl} alt={msg.fileName || 'Shared image'} className="max-h-64 rounded-xl object-cover" />
                            ) : null}

                            {msg.type === 'file' && msg.mediaUrl ? (
                              <a href={`http://localhost:5000${msg.mediaUrl}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/30 p-3 text-sm">
                                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-violet-400/20 text-lg">📎</span>
                                <span className="truncate">{msg.fileName || 'Shared file'}</span>
                              </a>
                            ) : null}

                            {msg.text ? <p className="whitespace-pre-wrap break-words text-sm">{msg.text}</p> : null}

                            {msg.isEdited ? <span className="ml-1 text-[10px] opacity-80">edited</span> : null}

                            <div className="mt-1 flex items-center justify-end gap-2 text-[10px] opacity-80">
                              <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                              {isCurrentUser ? <span>{msg.read ? '✓✓' : '✓'}</span> : null}
                            </div>

                            {msg.reactions?.length ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {msg.reactions.map((reaction, index) => (
                                  <span key={`${reaction.userId}-${reaction.emoji}-${index}`} className="rounded-full border border-white/10 bg-slate-950/30 px-2 py-0.5 text-xs">
                                    {reaction.emoji}
                                  </span>
                                ))}
                              </div>
                            ) : null}

                            {isCurrentUser ? (
                              <div className="mt-2 flex items-center gap-2 text-[10px] opacity-80">
                                <button type="button" className="hover:text-violet-200" onClick={() => handleDelete(msg._id)}>Delete</button>
                                <button type="button" className="hover:text-violet-200" onClick={() => { setEditingMessageId(msg._id); setEditText(msg.text); }}>Edit</button>
                              </div>
                            ) : null}

                            {isCurrentUser ? null : (
                              <div className="mt-2 flex gap-1">
                                {EMOJIS.map((emoji) => (
                                  <button key={emoji} type="button" className="rounded-full border border-slate-700 bg-slate-900/60 px-1.5 py-0.5 text-xs hover:border-violet-400" onClick={() => handleReaction(msg._id, emoji)}>
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {editingMessageId ? (
                <div className="flex justify-end">
                  <div className="max-w-[70%] rounded-2xl border border-violet-500/30 bg-slate-900 p-3">
                    <input
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
                    />
                    <div className="mt-2 flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingMessageId(null)} className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-300">Cancel</button>
                      <button type="button" onClick={() => handleEdit(editingMessageId)} className="rounded-full bg-violet-600 px-3 py-1.5 text-xs font-medium text-white">Save</button>
                    </div>
                  </div>
                </div>
              ) : null}

              {isTyping && typingUserId === selectedUser?._id ? (
                <div className="flex justify-start">
                  <div className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-slate-300">
                    {selectedUser.name} is typing...
                  </div>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-lg text-slate-200 transition hover:border-violet-400">
                  <input type="file" className="hidden" onChange={uploadAttachment} />
                  📎
                </label>

                <div className="min-w-0 flex-1 rounded-2xl border border-slate-700 bg-slate-950/80 px-3 py-2">
                  <textarea
                    rows={1}
                    value={message}
                    onChange={handleInputChange}
                    onBlur={() => emitTyping(false)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Type a message..."
                    className="max-h-28 w-full resize-none overflow-hidden bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={!message.trim() || uploading}
                  className="rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploading ? 'Sending...' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center bg-slate-950/50">
            <div className="max-w-md rounded-3xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/10 text-3xl">💬</div>
              <h3 className="text-xl font-semibold text-white">Start a conversation</h3>
              <p className="mt-2 text-sm text-slate-400">Select a contact from the sidebar to begin your private chat.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Chat;