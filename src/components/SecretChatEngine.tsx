import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { offlineVault } from '../services/offlineVaultDB';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const SecretChatEngine: React.FC<{ currentUser: any; peerUser: any; onBack: () => void }> = ({
  currentUser,
  peerUser,
  onBack,
}) => {
  const roomKey = [currentUser.id, peerUser.id].sort().join('_');
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [selfDestructSec, setSelfDestructSec] = useState<number>(0); // 0 = off, or custom seconds
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Count photos sent by current user in this chat (Strict 10-photo cap)
  const sentPhotoCount = messages.filter((m) => m.sender_id === currentUser.id && m.msg_type === 'photo').length;

  useEffect(() => {
    const loadMessages = async () => {
      const { data } = await supabase
        .from('secret_messages')
        .select('*')
        .eq('room_key', roomKey)
        .order('id', { ascending: true })
        .limit(150);

      if (data) {
        setMessages(data);
        await offlineVault.archiveSecretMessages(data);
        // Mark incoming unread messages as 'seen'
        await supabase
          .from('secret_messages')
          .update({ status: 'seen' })
          .eq('room_key', roomKey)
          .eq('receiver_id', currentUser.id)
          .neq('status', 'seen');
      }
    };
    loadMessages();

    // Realtime Messages + Presence (Online & Typing)
    const channel = supabase.channel(`room_${roomKey}`, {
      config: { presence: { key: currentUser.id } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const peerState: any = state[peerUser.id]?.[0];
        setPeerOnline(Boolean(peerState));
        setPeerTyping(Boolean(peerState?.typing));
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'secret_messages', filter: `room_key=eq.${roomKey}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) => [...prev, payload.new]);
          } else if (payload.eventType === 'DELETE') {
            setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
          } else if (payload.eventType === 'UPDATE') {
            setMessages((prev) => prev.map((m) => (m.id === payload.new.id ? payload.new : m)));
          }
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online: true, typing: false });
        }
      });

    // Local cleanup timer for expired self-destruct / 90s media
    const interval = setInterval(() => {
      const now = Date.now();
      setMessages((prev) => prev.filter((m) => !m.expires_at || new Date(m.expires_at).getTime() > now));
    }, 1000);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [roomKey, currentUser.id, peerUser.id]);

  const handleTyping = async (val: string) => {
    setText(val);
    const ch = supabase.channel(`room_${roomKey}`);
    await ch.track({ online: true, typing: val.length > 0 });
  };

  const sendMessage = async (type: 'text' | 'photo' | 'quiz_card' = 'text', contentPayload?: string) => {
    const raw = contentPayload ?? text.trim();
    if (!raw || isBlocked) return;

    // Slash Command: /q physics
    const isQuizCmd = raw.startsWith('/q ');
    const finalType = isQuizCmd ? 'quiz_card' : type;
    const finalContent = isQuizCmd
      ? JSON.stringify({
          q: `Quick NEET Drill (${raw.replace('/q ', '').toUpperCase()}): Dimensional formula of Planck's constant is?`,
          options: ['[ML²T⁻¹]', '[MLT⁻²]', '[ML²T⁻²]', '[ML⁻¹T⁻¹]'],
          ans: 0,
        })
      : raw;

    // Mandatory 90s auto-purge for media; custom timer for text
    const effectiveSec = finalType === 'photo' ? 90 : selfDestructSec > 0 ? selfDestructSec : null;
    const expiresAt = effectiveSec ? new Date(Date.now() + effectiveSec * 1000).toISOString() : null;

    setText('');
    setReplyTo(null);

    await supabase.from('secret_messages').insert({
      room_key: roomKey,
      sender_id: currentUser.id,
      receiver_id: peerUser.id,
      msg_type: finalType,
      content: finalContent,
      reply_to_id: replyTo?.id || null,
      status: peerOnline ? 'delivered' : 'sent',
      self_destruct_sec: effectiveSec,
      expires_at: expiresAt,
    });
  };

  // Compressed <1MB Photo Upload (Max 10 photos per user per chat + 90s Auto-Purge)
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sentPhotoCount >= 10) {
      alert('Max 10 photos limit reached in this Secret Chat!');
      return;
    }
    if (file.size > 1024 * 1024) {
      alert('Photo must be under 1 MB!');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      await sendMessage('photo', String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  // Delete for Everyone -> Instantly removes from Supabase Server Storage
  const handleDeleteForEveryone = async (msgId: number) => {
    await supabase.from('secret_messages').delete().eq('id', msgId).eq('sender_id', currentUser.id);
  };

  const toggleBlockUser = async () => {
    if (isBlocked) {
      await supabase.from('secret_blocks').delete().eq('blocker_id', currentUser.id).eq('blocked_id', peerUser.id);
      setIsBlocked(false);
    } else {
      await supabase.from('secret_blocks').insert({ blocker_id: currentUser.id, blocked_id: peerUser.id });
      setIsBlocked(true);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] bg-slate-950 text-white">
      {/* CHAT HEADER: Online, Typing, Self-Destruct Timer, Block */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="px-2 py-1 rounded-lg bg-slate-800 text-xs font-bold">
            ←
          </button>
          <div>
            <div className="text-xs font-black flex items-center gap-1.5">
              @{peerUser.username}
              <span className={`h-2 w-2 rounded-full ${peerOnline ? 'bg-emerald-500' : 'bg-slate-600'}`} />
            </div>
            <div className="text-[10px] text-emerald-400 font-semibold">
              {peerTyping ? '✍️ typing...' : peerOnline ? 'Online' : 'Last seen recently'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={selfDestructSec}
            onChange={(e) => setSelfDestructSec(Number(e.target.value))}
            className="text-[10px] bg-slate-800 border border-slate-700 rounded-lg px-1.5 py-1 text-amber-300 font-bold"
          >
            <option value={0}>⏳ Timer: Off</option>
            <option value={15}>🔥 15s</option>
            <option value={60}>🔥 1m</option>
            <option value={300}>🔥 5m</option>
          </select>
          <button
            onClick={toggleBlockUser}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
              isBlocked ? 'bg-emerald-600 text-white' : 'bg-rose-600/20 text-rose-400 border border-rose-500/30'
            }`}
          >
            {isBlocked ? 'Unblock' : 'Block'}
          </button>
        </div>
      </div>

      {/* MESSAGES LIST */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.map((m) => {
          const isMine = m.sender_id === currentUser.id;
          return (
            <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                  isMine ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-100'
                }`}
              >
                {m.reply_to_id && (
                  <div className="text-[10px] bg-black/25 px-2 py-0.5 rounded mb-1 border-l-2 border-amber-400">
                    Replying to #{m.reply_to_id}
                  </div>
                )}

                {m.msg_type === 'photo' ? (
                  <div>
                    <img src={m.content} alt="Ephemeral" className="rounded-lg max-h-44 object-cover" />
                    <span className="text-[9px] text-amber-200 block mt-1">⏳ Auto-deletes from server in 90s</span>
                  </div>
                ) : m.msg_type === 'quiz_card' ? (
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-amber-300">⚡ LIVE /q CHALLENGE</span>
                    <p className="font-bold">{JSON.parse(m.content).q}</p>
                  </div>
                ) : (
                  <p>{m.content}</p>
                )}

                <div className="flex items-center justify-end gap-2 mt-1 text-[9px] opacity-80">
                  {m.expires_at && <span>🔥 Self-Destruct</span>}
                  <button onClick={() => setReplyTo(m)} className="underline">
                    Reply
                  </button>
                  {isMine && (
                    <>
                      <button onClick={() => handleDeleteForEveryone(m.id)} className="text-rose-200 underline">
                        Delete
                      </button>
                      <span>{m.status === 'seen' ? '🔵✓✓' : m.status === 'delivered' ? '✓✓' : '✓'}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* REPLY PREVIEW & INPUT */}
      {replyTo && (
        <div className="px-3 py-1.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px]">
          <span className="text-cyan-400 truncate">Replying: {replyTo.content.slice(0, 40)}...</span>
          <button onClick={() => setReplyTo(null)} className="text-rose-400 font-bold">
            ✕
          </button>
        </div>
      )}

      <div className="p-2 bg-slate-900 border-t border-slate-800 flex items-center gap-1.5">
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          title={`Photos (${sentPhotoCount}/10)`}
          className="px-2.5 py-2 rounded-xl bg-slate-800 text-xs font-bold text-amber-300"
        >
          📷 {sentPhotoCount}/10
        </button>
        <input
          value={text}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage('text')}
          placeholder="Message or try /q physics..."
          className="flex-1 bg-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none"
        />
        <button
          onClick={() => sendMessage('text')}
          className="px-3.5 py-2 rounded-xl bg-cyan-600 font-black text-xs text-white active:scale-95"
        >
          Send
        </button>
      </div>
    </div>
  );
};
