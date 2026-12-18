'use client';

import React, { useRef, useState, useLayoutEffect } from 'react';
import { File, FileText, FileSpreadsheet, Image as ImageIcon, Mic, FileVideo, FileArchive, Reply, Copy, Smile, Trash2, ChevronDown, Check, CheckCheck } from 'lucide-react';

function getFileIcon(filename, type, mimetype) {
  const ext = filename ? filename.split('.').pop().toLowerCase() : '';
  const mime = mimetype ? mimetype.toLowerCase() : '';

  if (['pdf'].includes(ext) || mime.includes('pdf')) {
    return <img src="/icons/pdf.png" alt="PDF" className="w-8 h-10 object-contain shrink-0" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) {
    return <FileSpreadsheet className="w-8 h-8 text-emerald-600 shrink-0" />;
  }
  if (['doc', 'docx', 'txt', 'rtf'].includes(ext) || mime.includes('msword') || mime.includes('wordprocessingml')) {
    return <img src="/icons/doc.png" alt="DOC" className="w-8 h-10 object-contain shrink-0" />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || mime.includes('zip')) {
    return <FileArchive className="w-8 h-8 text-amber-600 shrink-0" />;
  }
  if (type === 'document') {
    return <img src="/icons/pdf.png" alt="DOC" className="w-8 h-10 object-contain shrink-0" />;
  }
  return <File className="w-8 h-8 text-blue-500 shrink-0" />;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}:${m} ${ampm}`;
}

function formatDateLabel(ts) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function TextWithLinks({ text }) {
  if (!text) return null;
  const escaped = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/```([^`]+)```/g, '<code class="bg-black/10 px-1 rounded text-[13px] font-mono">$1</code>')
    .replace(/\*([^\*]+)\*/g, '<strong>$1</strong>')
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/~([^~]+)~/g, '<del>$1</del>')
    .replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-[#027eb5] hover:underline break-all">$1</a>'
    )
    .replace(/\n/g, '<br />');

  return <div className="break-words" dangerouslySetInnerHTML={{ __html: escaped }} />;
}

const SENDER_COLORS = [
  '#e542a3',
  '#1fa855',
  '#0295a9',
  '#7f66ff',
  '#d97706',
  '#dc2626',
  '#2563eb',
];

function getSenderColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function GatewayMessageList({
  isGroup = false,
  senderAvatars = {},
  messages = [],
  activeChatId,
  contactName,
  onReply,
  onReact,
  onDelete,
  onLoadMore,
  loadingMore = false,
  hasMore = false,
}) {
  const bottomRef = useRef(null);
  const containerRef = useRef(null);
  const prevChatIdRef = useRef(null);
  const prevLenRef = useRef(0);
  const [hoveredMsgId, setHoveredMsgId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [reactingMsgId, setReactingMsgId] = useState(null);

  useLayoutEffect(() => {
    const isNewChat = prevChatIdRef.current !== activeChatId;
    const isAppended = messages.length > prevLenRef.current;
    if (isNewChat || isAppended) {
      const el = containerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
        requestAnimationFrame(() => {
          el.scrollTop = el.scrollHeight;
        });
      }
      bottomRef.current?.scrollIntoView({ behavior: isNewChat ? 'auto' : 'smooth', block: 'end' });
    }
    prevChatIdRef.current = activeChatId;
    prevLenRef.current = messages.length;
  }, [activeChatId, messages.length]);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-4 md:px-10 py-4 space-y-2"
      style={{
        backgroundColor: '#efeae2',
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23d1c7b8' stroke-width='1.2' stroke-opacity='0.45'%3E%3Ccircle cx='16' cy='16' r='6'/%3E%3Cpath d='M52 12l8 4-4 8-8-4z'/%3E%3Cpath d='M14 52c4-4 10-4 14 0'/%3E%3Crect x='50' y='48' width='12' height='10' rx='3'/%3E%3Cpath d='M36 32l4 6h-8z'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
      }}
      style={{
        backgroundImage: "url('https://web.whatsapp.com/img/bg-chat-tile-light_686b98c9fdffef3f63127759e2057750.png')",
        backgroundRepeat: 'repeat',
        backgroundSize: '366px 666px',
        backgroundColor: '#efeae2',
      }}
      onClick={() => {
        setOpenMenuId(null);
        setReactingMsgId(null);
      }}
    >
      {hasMore && (
        <div className="flex justify-center py-2">
          <button
            onClick={onLoadMore}
            disabled={loadingMore}
            className="text-xs px-4 py-1.5 rounded-full bg-white/90 text-slate-600 shadow-sm hover:bg-white transition disabled:opacity-50"
          >
            {loadingMore ? 'Loading...' : 'Load older messages'}
          </button>
        </div>
      )}

      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full">
          <div className="bg-white/80 px-4 py-2 rounded-lg text-xs text-slate-500 shadow-sm">
            No messages yet. Send a message or template to start the conversation.
          </div>
        </div>
      )}

      {messages.map((msg, idx) => {
        const msgId = msg._serialized || msg.id || String(idx);
        const prevDate = idx > 0 ? formatDateLabel(messages[idx - 1].timestamp) : null;
        const currDate = formatDateLabel(msg.timestamp);
        const showDate = currDate && currDate !== prevDate;
        const fromMe = Boolean(msg.fromMe);

        return (
          <React.Fragment key={msgId}>
            {showDate && (
              <div className="flex justify-center my-3">
                <span className="bg-white/90 text-slate-600 text-[11px] font-medium px-3 py-1 rounded-lg shadow-sm">
                  {currDate}
                </span>
              </div>
            )}

            <div
              className={`flex ${fromMe ? 'justify-end' : 'justify-start items-start gap-2'} group relative ${msg.reactions?.length > 0 ? 'mb-3' : 'mb-1'}`}
              onMouseEnter={() => setHoveredMsgId(msgId)}
              onMouseLeave={() => setHoveredMsgId(null)}
            >
              {isGroup && !fromMe && (() => {
                const phoneKey = String(msg.senderPhone || '').replace(/\D/g, '').slice(-10);
                const avatarSrc = (phoneKey && senderAvatars[phoneKey]) || (msg.senderName && senderAvatars[msg.senderName]) || null;
                return (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 mb-0.5 shadow-sm overflow-hidden"
                    style={{ backgroundColor: avatarSrc ? 'transparent' : getSenderColor(msg.senderName || 'User') }}
                    title={msg.senderName || 'Member'}
                  >
                    {avatarSrc ? (
                      <img src={avatarSrc} alt={msg.senderName || 'Member'} className="w-full h-full object-cover" />
                    ) : (
                      getInitials(msg.senderName || 'U')
                    )}
                  </div>
                );
              })()}
              <div
                className="relative max-w-[78%] md:max-w-[65%] px-2.5 py-1.5 text-[14.2px] leading-snug"
                style={{
                  background: fromMe ? '#d9fdd3' : '#ffffff',
                  color: '#111b21',
                  borderRadius: fromMe ? '8px 0 8px 8px' : '0 8px 8px 8px',
                  boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)',
                  minWidth: 150,
                }}
              >
                {/* WhatsApp Top-Corner Bubble Tail */}
                {fromMe ? (
                  <svg style={{ position: 'absolute', right: -8, top: 0 }} viewBox="0 0 8 13" width="8" height="13">
                    <path d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" fill="#d9fdd3" />
                  </svg>
                ) : (
                  <svg style={{ position: 'absolute', left: -8, top: 0 }} viewBox="0 0 8 13" width="8" height="13">
                    <path d="M1.533 3.568L8 12.193V1H2.812C1.042 1 .474 2.156 1.533 3.568z" fill="#fff" />
                  </svg>
                )}
                {/* Top-right chevron menu trigger inside bubble (WhatsApp Web style) */}
                {hoveredMsgId === msgId && !msg.isDeleted && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = openMenuId === msgId ? null : msgId;
                      setOpenMenuId(next);
                      setReactingMsgId(next);
                    }}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center text-[#667781] hover:text-[#111b21] z-10 transition"
                    style={{ background: fromMe ? 'rgba(217,253,211,0.9)' : 'rgba(255,255,255,0.9)' }}
                    title="Message options"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}

                {/* Side smiley trigger outside bubble (WhatsApp Web style) */}
                {hoveredMsgId === msgId && !msg.isDeleted && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setReactingMsgId(reactingMsgId === msgId ? null : msgId);
                      setOpenMenuId(null);
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 ${fromMe ? '-left-9' : '-right-9'} w-7 h-7 rounded-full bg-white/95 shadow border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:scale-105 transition z-10`}
                    title="React"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                )}

                {/* Reaction picker pill (WhatsApp Web style, anchored near arrow) */}
                {reactingMsgId === msgId && (
                  <div
                    className={`absolute -top-11 ${fromMe ? 'right-0' : 'left-0'} bg-white rounded-full shadow-xl border border-slate-100 px-2.5 py-1.5 flex items-center gap-2 z-30`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          onReact?.(msgId, emoji);
                          setReactingMsgId(null);
                          setOpenMenuId(null);
                        }}
                        className="hover:scale-125 transition text-lg leading-none"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {/* Dropdown context menu (WhatsApp Web style, anchored right below arrow) */}
                {openMenuId === msgId && (
                  <div
                    className="absolute top-7 right-1 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 w-40 z-30 text-[13px] text-[#3b4a54]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => {
                        onReply?.(msg);
                        setOpenMenuId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 transition text-left"
                    >
                      <Reply className="w-4 h-4 text-slate-500" /> Reply
                    </button>
                    {msg.body && (
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(msg.body);
                          setOpenMenuId(null);
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 transition text-left"
                      >
                        <Copy className="w-4 h-4 text-slate-500" /> Copy
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setReactingMsgId(msgId);
                        setOpenMenuId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 transition text-left"
                    >
                      <Smile className="w-4 h-4 text-slate-500" /> React
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      onClick={() => {
                        onDelete?.(msg);
                        setOpenMenuId(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-rose-50 text-rose-600 transition text-left"
                    >
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </div>
                )}

                {/* Group sender name */}
                {isGroup && !fromMe && msg.senderName && (
                  <p
                    className="text-[11px] font-semibold mb-0.5 leading-tight"
                    style={{ color: getSenderColor(msg.senderName) }}
                  >
                    {msg.senderName}
                  </p>
                )}

                {/* Quoted message */}
                {msg.quotedMsg && (
                  <div
                    className="mb-1.5 pl-2.5 pr-3 py-1.5 rounded-lg text-xs"
                    style={{
                      background: fromMe ? 'rgba(0,0,0,0.06)' : '#f0f2f5',
                      borderLeft: `4px solid ${msg.quotedMsg.fromMe ? '#7f66ff' : '#e542a3'}`,
                    }}
                  >
                    <div
                      className="font-semibold text-[12px] mb-0.5"
                      style={{ color: msg.quotedMsg.fromMe ? '#7f66ff' : '#e542a3' }}
                    >
                      {msg.quotedMsg.fromMe ? 'You' : (contactName || 'Contact')}
                    </div>
                    <div className="truncate text-[#667781] text-[12.5px] flex items-center gap-1">
                      {msg.quotedMsg.hasMedia && <ImageIcon className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">{msg.quotedMsg.body || 'Media'}</span>
                    </div>
                  </div>
                )}

                {/* Media rendering (WhatsApp Web style) */}
                {msg.isDeleted ? (
                  <span className="italic text-slate-500 text-xs">🚫 This message was deleted</span>
                ) : (
                  <>
                    {msg.hasMedia && (() => {
                      const mediaSrc =
                        msg.mediaPreviewUrl ||
                        (msg.mediaData && msg.mimetype ? `data:${msg.mimetype};base64,${msg.mediaData}` : null) ||
                        `/api/whatsapp-gateway/media/${encodeURIComponent(msgId)}`;

                      if (msg.type === 'image' || msg.type === 'sticker') {
                        return (
                          <div className="mb-1.5">
                            <a href={mediaSrc} target="_blank" rel="noopener noreferrer">
                              <img
                                src={mediaSrc}
                                alt={msg.filename || 'Image'}
                                className="max-w-full max-h-64 rounded-md object-contain cursor-pointer bg-black/5"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            </a>
                          </div>
                        );
                      }

                      if (msg.type === 'video') {
                        return (
                          <div className="mb-1.5">
                            <video
                              src={mediaSrc}
                              controls
                              className="max-w-full max-h-64 rounded-md bg-black"
                            />
                          </div>
                        );
                      }

                      if (msg.type === 'ptt' || msg.type === 'audio') {
                        return (
                          <div className="mb-1.5 flex items-center gap-2 min-w-[220px]">
                            <Mic className="w-4 h-4 text-sky-600 shrink-0" />
                            <audio src={mediaSrc} controls className="w-full h-8" />
                          </div>
                        );
                      }

                      return (
                        <a
                          href={mediaSrc}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={msg.filename || 'document'}
                          className="mb-1.5 flex items-center gap-3 bg-black/5 hover:bg-black/10 transition px-3 py-2.5 rounded-lg text-xs text-slate-800 border border-black/5 min-w-[210px]"
                        >
                          {getFileIcon(msg.filename, msg.type, msg.mimetype)}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold">{msg.filename || 'Document'}</div>
                            <div className="text-[10px] text-slate-500 uppercase">
                              {msg.filename?.split('.').pop() || msg.mimetype || 'Document'} · Click to open
                            </div>
                          </div>
                        </a>
                      );
                    })()}

                    {msg.body && <TextWithLinks text={msg.body} />}
                  </>
                )}

                {/* Footer time + ack (inline float-right for compact WhatsApp layout) */}
                <span className="inline-flex items-center gap-1 float-right ml-2.5 mt-1.5 text-[11px] text-[#667781] select-none leading-none">
                  <span>{formatTime(msg.timestamp)}</span>
                  {fromMe && !msg.isDeleted && (() => {
                    const ack = msg.ack ?? (msg.status === 'read' || msg.status === 'played' ? 3 : msg.status === 'delivered' ? 2 : 1);
                    return ack >= 2 ? (
                      <CheckCheck className={`w-3.5 h-3.5 ${ack >= 3 ? 'text-[#53bdeb]' : 'text-[#667781]'}`} />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-[#667781]" />
                    );
                  })()}
                </span>

                {/* Reactions (WhatsApp overlapping pill) */}
                {msg.reactions?.length > 0 && (() => {
                  const groups = msg.reactions.reduce((acc, r) => {
                    if (!r.emoji) return acc;
                    const ex = acc.find((g) => g.emoji === r.emoji);
                    if (ex) ex.count++;
                    else acc.push({ emoji: r.emoji, count: 1 });
                    return acc;
                  }, []);
                  if (!groups.length) return null;
                  return (
                    <div
                      className={`absolute -bottom-3 ${fromMe ? 'right-2' : 'left-2'} flex items-center gap-1 bg-white rounded-full px-1.5 py-0.5 shadow border border-slate-200 text-xs z-10`}
                    >
                      {groups.map((g, i) => (
                        <span key={`${g.emoji}-${i}`}>{g.emoji}</span>
                      ))}
                      {msg.reactions.length > 1 && (
                        <span className="text-[11px] text-[#667781] font-semibold ml-0.5">
                          {msg.reactions.length}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </React.Fragment>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}

