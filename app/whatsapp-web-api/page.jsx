'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Search, Paperclip, Smile, Send, Plus, CheckCheck, FileText, X, MessageSquare, MessagesSquare, ShieldCheck, MessageSquarePlus, Lock
} from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import GatewayConnectionStatus from '@/components/whatsapp-api/GatewayConnectionStatus';
import GatewaySetup from '@/components/whatsapp-api/GatewaySetup';
import GatewayMessageList from '@/components/whatsapp-api/GatewayMessageList';
import { useApp } from '@/context/AppContext';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';
import LeadPreviewDrawer from '@/components/LeadPreviewDrawer';
import ConfirmModal from '@/components/ConfirmModal';

function formatShortTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function normalizePhone(val) {
  return String(val || '').replace(/[^0-9]/g, '');
}

export default function WhatsAppWebApiMessenger() {
  const { user, permissions, companySettings } = useApp();
  const isAdmin = user?.role === 'admin';
  const hasGatewayAccess =
    isAdmin ||
    !permissions ||
    permissions.length === 0 ||
    permissions.some((p) => (p.menu_path === '/whatsapp-web-api' || p.path === '/whatsapp-web-api' || p.href === '/whatsapp-web-api') && p.can_view);

  // ─── Gateway Connection State ──────────────────────────────────────────
  const [status, setStatus] = useState('Initializing');
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [gatewayPhone, setGatewayPhone] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [gatewayConfig, setGatewayConfig] = useState(null);

  // ─── Contacts / Conversations ──────────────────────────────────────────
  const [conversations, setConversations] = useState([]);
  const [chatFilter, setChatFilter] = useState('all');
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupPhones, setSelectedGroupPhones] = useState([]);
  const [groupContactSearch, setGroupContactSearch] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [createGroupError, setCreateGroupError] = useState('');
  const [showGroupSettingsModal, setShowGroupSettingsModal] = useState(false);
  const [groupDescInput, setGroupDescInput] = useState('');
  const [groupSettingsSaving, setGroupSettingsSaving] = useState(false);
  const [groupSettingsMsg, setGroupSettingsMsg] = useState('');
  const [activeChatId, setActiveChatId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // ─── Input & Message State ─────────────────────────────────────────────
  const [messageText, setMessageText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [pendingFile, setPendingFile] = useState(null);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // ─── Contact Info & Templates ──────────────────────────────────────────
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [gatewayTemplates, setGatewayTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateVars, setTemplateVars] = useState({});

  // ─── Drawers ───────────────────────────────────────────────────────────
  const [viewingUserId, setViewingUserId] = useState(null);
  const [isUserDrawerOpen, setIsUserDrawerOpen] = useState(false);
  const [viewingEnquiry, setViewingEnquiry] = useState(null);
  const [isLeadDrawerOpen, setIsLeadDrawerOpen] = useState(false);

  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const activeContact = conversations.find((c) => c.id === activeChatId) || null;
  const activeChatIdRef = useRef(null);
  const conversationsRef = useRef([]);
  const [notifPermission, setNotifPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
    setHasMore(true);
    setLoadingMore(false);
  }, [activeChatId]);

  // Update browser tab title with total unread count
  useEffect(() => {
    const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    document.title = totalUnread > 0 ? `(${totalUnread}) WhatsApp Web (API)` : 'WhatsApp Web (API)';
  }, [conversations]);

  const handleViewLead = async (rawId) => {
    if (!rawId) return;
    const numericId = String(rawId).includes('/')
      ? String(rawId).split('/').pop().replace(/^0+/, '')
      : rawId;
    try {
      const res = await fetch(`/api/enquiries/${numericId}`);
      if (res.ok) {
        const data = await res.json();
        setViewingEnquiry(data);
        setIsLeadDrawerOpen(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // ─── Close emoji picker on outside click ───────────────────────────────
  useEffect(() => {
    const onClick = (e) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // ─── Poll Gateway Status & QR ──────────────────────────────────────────
  const fetchGatewayStatus = useCallback(async (autoConnect = false) => {
    try {
      const res = await fetch(`/api/whatsapp-gateway/status${autoConnect ? '?autoConnect=1' : ''}`);
      const json = await res.json();
      if (!res.ok || json.success === false) {
        setStatus('Not Connected');
        setQrDataUrl(null);
        setErrorMsg(json?.error?.message || 'Unable to connect to WhatsApp gateway.');
        return;
      }

      const d = json.data || {};
      setErrorMsg('');
      setGatewayPhone(d.phone || null);

      if (d.status === 'connected') {
        setStatus('Connected');
        setQrDataUrl(null);
      } else if (d.status === 'qr' && d.qr) {
        setStatus('QR Code Required');
        setQrDataUrl(d.qr);
      } else if (d.status === 'connecting') {
        setStatus('Initializing');
        setQrDataUrl(null);
      } else {
        setStatus('Not Connected');
        setQrDataUrl(null);
      }
    } catch (err) {
      setStatus('Not Connected');
      setQrDataUrl(null);
      setErrorMsg(err.message || 'Gateway request failed');
    }
  }, []);

  const fetchGatewayConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp-gateway/config', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setGatewayConfig(json.data);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleSaveConfig = async (cfg) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/whatsapp-gateway/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        setErrorMsg(json?.error?.message || 'Failed to save gateway config');
        return false;
      }
      await fetchGatewayConfig();
      await handleConnect();
      return true;
    } catch (err) {
      setErrorMsg(err.message);
      return false;
    }
  };

  useEffect(() => {
    if (!hasGatewayAccess) return;
    fetchGatewayConfig();
    fetchGatewayStatus(true);
  }, [hasGatewayAccess, fetchGatewayConfig, fetchGatewayStatus]);

  useEffect(() => {
    if (!hasGatewayAccess || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      const requestOnClick = async () => {
        try {
          const p = await Notification.requestPermission();
          setNotifPermission(p);
        } catch {}
      };
      window.addEventListener('click', requestOnClick, { once: true });
      return () => window.removeEventListener('click', requestOnClick);
    }
  }, [hasGatewayAccess]);

  useEffect(() => {
    if (!hasGatewayAccess) return;
    const intervalMs = status === 'Connected' ? 15000 : 3000;
    const timer = setInterval(() => {
      fetchGatewayStatus(false);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [hasGatewayAccess, status, fetchGatewayStatus]);

  // ─── Real-time SSE Stream (no page reload needed) ──────────────────────
  useEffect(() => {
    if (!hasGatewayAccess || !gatewayConfig?.configured) return;
    const es = new EventSource('/api/whatsapp-gateway/events');

    es.onmessage = (evt) => {
      try {
        const ev = JSON.parse(evt.data);
        if (ev.type === 'connection.update') {
          const d = ev.data || {};
          if (d.status === 'connected') {
            setStatus('Connected');
            setQrDataUrl(null);
            if (d.phone) setGatewayPhone(d.phone);
          } else if (d.status === 'qr' && d.qr) {
            setStatus('QR Code Required');
            setQrDataUrl(d.qr);
          } else if (d.status === 'disconnected') {
            setStatus('Not Connected');
            setQrDataUrl(null);
          }
        } else if (ev.type === 'message.new' && ev.data) {
          const d = ev.data;
          const evPhone = normalizePhone((d.jid || '').split('@')[0]).slice(-10);
          const matchedContact = conversationsRef.current.find(
            (c) => normalizePhone(c.phone).slice(-10) === evPhone
          ) || null;
          setConversations((prev) =>
            prev.map((c) => {
              const cPhone = normalizePhone(c.phone).slice(-10);
              if (!cPhone || cPhone !== evPhone) return c;
              const isCurrent = activeChatIdRef.current === c.id;
              const exists = (c.messages || []).some((m) => (m._serialized || m.id) === d.mid);
              const newMsg = {
                id: d.mid,
                _serialized: d.mid,
                body: d.text || '',
                fromMe: d.direction === 'out',
                timestamp: d.ts || Math.floor(Date.now() / 1000),
                type: d.messageType || 'chat',
                hasMedia: ['image', 'video', 'document', 'ptt', 'sticker'].includes(d.messageType),
                ack: d.direction === 'out' ? 1 : 0,
                reactions: [],
              };
              return {
                ...c,
                messages: exists ? c.messages : [...(c.messages || []), newMsg],
                lastMessage: d.text || `[${d.messageType || 'media'}]`,
                timestamp: formatShortTime((d.ts || Math.floor(Date.now() / 1000)) * 1000),
                unreadCount: isCurrent || d.direction === 'out' ? c.unreadCount : (c.unreadCount || 0) + 1,
              };
            })
          );

          // Browser push notification for incoming messages when tab is hidden or another chat is open
          if (
            d.direction === 'in' &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted' &&
            (document.hidden || !matchedContact || activeChatIdRef.current !== matchedContact.id)
          ) {
            const title = matchedContact?.name || matchedContact?.phone || d.jid?.split('@')[0] || 'New WhatsApp Message';
            const body = d.text || `Sent a ${d.messageType || 'media'} message`;
            const n = new Notification(title, {
              body,
              icon: '/favicon.ico',
              tag: evPhone || 'wa-msg',
            });
            n.onclick = () => {
              window.focus();
              if (matchedContact) setActiveChatId(matchedContact.id);
              n.close();
            };
          }
        } else if (ev.type === 'message.reaction' && ev.data) {
          const { message_id, reactions } = ev.data;
          setConversations((prev) =>
            prev.map((c) => ({
              ...c,
              messages: (c.messages || []).map((m) =>
                (m._serialized || m.id) === message_id
                  ? { ...m, reactions: (reactions || []).map((r) => ({ emoji: r.emoji, senderId: r.sender, fromMe: r.sender === 'me' })) }
                  : m
              ),
            }))
          );
        } else if (ev.type === 'message.receipt' && ev.data) {
          const { message_id, status: rStatus } = ev.data;
          const ackVal = rStatus === 'read' || rStatus === 'played' ? 3 : rStatus === 'delivered' ? 2 : 1;
          setConversations((prev) =>
            prev.map((c) => ({
              ...c,
              messages: (c.messages || []).map((m) =>
                (m._serialized || m.id) === message_id ? { ...m, ack: Math.max(m.ack || 0, ackVal) } : m
              ),
            }))
          );
        } else if (ev.type === 'message.deleted' && ev.data) {
          const { message_id } = ev.data;
          setConversations((prev) =>
            prev.map((c) => ({
              ...c,
              messages: (c.messages || []).map((m) =>
                (m._serialized || m.id) === message_id ? { ...m, isDeleted: true, body: '' } : m
              ),
            }))
          );
        }
      } catch {
        // ignore parse errors
      }
    };

    return () => es.close();
  }, [gatewayConfig?.configured]);

  // ─── Connect / Reset Connection ────────────────────────────────────────
  const handleConnect = async () => {
    setStatus('Initializing');
    setErrorMsg('');
    try {
      const res = await fetch('/api/whatsapp-gateway/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: false }),
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        setStatus('Not Connected');
        setErrorMsg(json?.error?.message || 'Failed to start gateway session.');
        return;
      }
      await fetchGatewayStatus(false);
    } catch (err) {
      setStatus('Not Connected');
      setErrorMsg(err.message);
    }
  };

  const handleResetConnection = () => {
    setShowResetConfirm(true);
  };

  const confirmResetConnection = async () => {
    setShowResetConfirm(false);
    setStatus('Initializing');
    setQrDataUrl(null);
    try {
      await fetch('/api/whatsapp-gateway/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset: true }),
      });
      await fetchGatewayStatus(false);
    } catch (err) {
      setStatus('Not Connected');
      setErrorMsg(err.message);
    }
  };

  // ─── Fetch & Merge CRM Contacts + Gateway Chats ────────────────────────
  const syncChatsAndContacts = useCallback(async () => {
    try {
      const [contactsRes, chatsRes] = await Promise.all([
        fetch(`/api/whatsapp/contacts?_t=${Date.now()}`, { cache: 'no-store' }),
        status === 'Connected'
          ? fetch(`/api/whatsapp-gateway/chats?_t=${Date.now()}`, { cache: 'no-store' })
          : Promise.resolve(null),
      ]);

      const contactsJson = contactsRes.ok ? await contactsRes.json() : { contacts: [] };
      const crmContacts = Array.isArray(contactsJson) ? contactsJson : (contactsJson?.contacts || []);
      const gatewayChatsJson = chatsRes && chatsRes.ok ? await chatsRes.json() : null;
      const gatewayChats = gatewayChatsJson?.success ? gatewayChatsJson.data || [] : [];

      let firstId = null;

      setConversations((prev) => {
        const prevMap = new Map(prev.map((c) => [c.id, c]));
        const byPhone = new Map();
        const groupItems = [];

        // 1. Seed CRM contacts from whatsapp_contacts (respecting role/assignment filtering from /api/whatsapp/contacts)
        for (const c of crmContacts) {
          if (!firstId) firstId = c.id;
          const pNorm = normalizePhone(c.phone);
          const existing = prevMap.get(c.id);
          const item = {
            ...c,
            avatarUrl: c.avatarUrl || existing?.avatarUrl || null,
            jid: existing?.jid || (pNorm ? `${pNorm}@s.whatsapp.net` : ''),
            messages: existing?.messages || [],
            unreadCount: existing?.unreadCount || 0,
            lastMessage: existing?.lastMessage && existing.lastMessage !== 'No messages yet' ? existing.lastMessage : (c.lastMessage || 'No messages yet'),
            timestamp: existing?.timestamp || c.timestamp || '',
            sortTs: existing?.sortTs || 0,
          };
          byPhone.set(pNorm.slice(-10) || String(c.id), item);
        }

        // 2. Merge live gateway chats (unread counts, last message, group chats)
        for (const gc of gatewayChats) {
          const jid = gc.chat_jid || '';
          if (jid.endsWith('@g.us')) {
            const existingGroup = prevMap.get(jid);
            const tsMs = gc.last_message_at ? new Date(gc.last_message_at).getTime() : 0;
            const isCurrent = activeChatIdRef.current === jid;
            groupItems.push({
              id: jid,
              jid,
              isGroup: true,
              avatarUrl: gc.avatar_url || existingGroup?.avatarUrl || null,
              name:
                gc.chat_name ||
                gc.name ||
                gc.subject ||
                (existingGroup?.name && !existingGroup.name.startsWith('Group (')
                  ? existingGroup.name
                  : null) ||
                `Group (${jid.split('@')[0].slice(-6)})`,
              phone: 'WhatsApp Group',
              messages: existingGroup?.messages || [],
              unreadCount: isCurrent ? 0 : Number(gc.unread_count || 0),
              lastMessage: gc.last_message_text || existingGroup?.lastMessage || 'No messages yet',
              timestamp: gc.last_message_at ? formatShortTime(gc.last_message_at) : (existingGroup?.timestamp || ''),
              sortTs: tsMs || existingGroup?.sortTs || 0,
            });
            continue;
          }
          const rawPhone = jid.split('@')[0];
          const pNorm = normalizePhone(rawPhone);
          const key = pNorm.slice(-10) || jid;
          const tsMs = gc.last_message_at ? new Date(gc.last_message_at).getTime() : 0;
          const matchedCrm = byPhone.get(key);
          const isCurrent = activeChatIdRef.current && (
            matchedCrm?.id === activeChatIdRef.current || jid === activeChatIdRef.current
          );

          if (matchedCrm) {
            const prevUnread = prevMap.get(matchedCrm.id)?.unreadCount || 0;
            const nextUnread = isCurrent ? 0 : Number(gc.unread_count || 0);
            matchedCrm.jid = jid;
            matchedCrm.unreadCount = nextUnread;
            if (gc.avatar_url) {
              matchedCrm.avatarUrl = gc.avatar_url;
            }
            if (gc.last_message_text || gc.last_message_type) {
              matchedCrm.lastMessage = gc.last_message_text || `[${gc.last_message_type}]`;
            }
            if (gc.last_message_at) {
              matchedCrm.timestamp = formatShortTime(gc.last_message_at);
            }
            matchedCrm.sortTs = tsMs;

            if (
              nextUnread > prevUnread &&
              typeof window !== 'undefined' &&
              'Notification' in window &&
              Notification.permission === 'granted' &&
              (document.hidden || activeChatIdRef.current !== matchedCrm.id)
            ) {
              const n = new Notification(matchedCrm.name || matchedCrm.phone || 'New WhatsApp Message', {
                body: matchedCrm.lastMessage || 'New message received',
                icon: '/favicon.ico',
                tag: `wa-${matchedCrm.id}`,
              });
              n.onclick = () => {
                window.focus();
                setActiveChatId(matchedCrm.id);
                n.close();
              };
            }
          }
        }

        const merged = [...Array.from(byPhone.values()), ...groupItems];
        merged.sort((a, b) => (b.sortTs || 0) - (a.sortTs || 0));
        const missingPhones = merged
          .filter((c) => !c.isGroup && c.phone && !c.avatarUrl)
          .slice(0, 30)
          .map((c) => c.phone);
        if (missingPhones.length > 0) {
          fetch('/api/whatsapp-gateway/profile-pictures', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phones: missingPhones }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              const map = json?.data;
              if (!map || typeof map !== 'object') return;
              setConversations((cur) =>
                cur.map((c) => (!c.isGroup && c.phone && map[c.phone] ? { ...c, avatarUrl: map[c.phone] } : c))
              );
            })
            .catch(() => {});
        }
        let urlMatchId = null;
        if (typeof window !== 'undefined') {
          const qPhone = new URLSearchParams(window.location.search).get('phone');
          if (qPhone) {
            const qNorm = normalizePhone(qPhone).slice(-10);
            const matched = merged.find((c) => c.phone && normalizePhone(c.phone).slice(-10) === qNorm);
            if (matched) urlMatchId = matched.id;
          }
        }
        setActiveChatId((prev) => prev || urlMatchId || null);
        return merged;
      });
    } catch (err) {
      console.error('Error syncing contacts/chats:', err);
    }
  }, [status]);

  useEffect(() => {
    syncChatsAndContacts();
    const timer = setInterval(syncChatsAndContacts, 3000);
    return () => clearInterval(timer);
  }, [syncChatsAndContacts]);

  // ─── Fetch Messages for Active Contact ─────────────────────────────────
  const fetchMessages = useCallback(async (contact, markRead = false) => {
    if (!contact || status !== 'Connected') return;
    const jid = contact.jid || contact.phone;
    if (!jid) return;

    try {
      const [gwRes, syncRes] = await Promise.all([
        fetch(
          `/api/whatsapp-gateway/messages?jid=${encodeURIComponent(jid)}&limit=100&_t=${Date.now()}`,
          { cache: 'no-store' }
        ),
        contact.phone
          ? fetch(`/api/whatsapp/sync?phone=${encodeURIComponent(contact.phone)}`, { cache: 'no-store' }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const gwJson = gwRes.ok ? await gwRes.json() : null;
      const gwMsgs = gwJson?.success ? gwJson.data || [] : [];
      const syncJson = syncRes && syncRes.ok ? await syncRes.json().catch(() => null) : null;
      const localMsgs = Array.isArray(syncJson?.messages) ? syncJson.messages : [];

      // Merge local CRM DB history + live gateway messages (deduplicated)
      const mergedMap = new Map();
      for (const m of localMsgs) {
        const key = m._serialized || m.id || `${m.timestamp}_${m.body}`;
        mergedMap.set(key, m);
      }
      for (const m of gwMsgs) {
        const key = m._serialized || m.id || `${m.timestamp}_${m.body}`;
        mergedMap.set(key, m);
      }
      const msgs = Array.from(mergedMap.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== contact.id) return c;
          return { ...c, messages: msgs, unreadCount: markRead ? 0 : c.unreadCount };
        })
      );

      if (markRead) {
        fetch('/api/whatsapp-gateway/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jid }),
        }).catch(() => {});
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
    }
  }, [status]);

  useEffect(() => {
    if (!activeContact || status !== 'Connected') return;
    fetchMessages(activeContact, true);
    const timer = setInterval(() => fetchMessages(activeContact, false), 3000);
    return () => clearInterval(timer);
  }, [activeChatId, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mark active chat as read on WhatsApp only when this tab/window is actively visible & focused
  useEffect(() => {
    if (!activeContact?.jid || status !== 'connected') return;

    const markReadIfVisible = () => {
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        fetch(`/api/whatsapp-gateway/chats/${encodeURIComponent(activeContact.jid)}/read`, {
          method: 'POST',
        }).catch(() => {});
      }
    };

    markReadIfVisible();
    window.addEventListener('focus', markReadIfVisible);
    document.addEventListener('visibilitychange', markReadIfVisible);
    return () => {
      window.removeEventListener('focus', markReadIfVisible);
      document.removeEventListener('visibilitychange', markReadIfVisible);
    };
  }, [activeContact?.jid, activeContact?.messages?.length, status]);

  // ─── Load Older Messages ───────────────────────────────────────────────
  const handleLoadMore = async () => {
    if (!activeContact || loadingMore || !hasMore) return;
    const oldest = activeContact.messages?.[0];
    if (!oldest?.dbId) {
      setHasMore(false);
      return;
    }

    setLoadingMore(true);
    try {
      const jid = activeContact.jid || activeContact.phone;
      const res = await fetch(
        `/api/whatsapp-gateway/messages?jid=${encodeURIComponent(jid)}&limit=50&before_id=${oldest.dbId}`
      );
      const json = await res.json();
      if (res.ok && json.success) {
        const older = json.data || [];
        if (older.length < 50) setHasMore(false);
        if (older.length > 0) {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== activeContact.id) return c;
              const existingIds = new Set((c.messages || []).map((m) => m.id));
              const unique = older.filter((m) => !existingIds.has(m.id));
              return { ...c, messages: [...unique, ...(c.messages || [])] };
            })
          );
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMore(false);
    }
  };

  // ─── Fetch Gateway Templates (user-scoped) ─────────────────────────────
  useEffect(() => {
    if (!showTemplateModal) {
      setSelectedTemplate(null);
      setTemplateVars({});
      return;
    }
    fetch('/api/whatsapp-gateway/templates')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setGatewayTemplates(json.data);
        }
      })
      .catch(console.error);
  }, [showTemplateModal]);

  // Extract {{var}} placeholders when selecting a template
  useEffect(() => {
    if (!selectedTemplate?.content) {
      setTemplateVars({});
      return;
    }
    const matches = [...selectedTemplate.content.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)];
    const initial = {};
    for (const m of matches) {
      initial[m[1]] = m[1] === 'name' && activeContact?.name ? activeContact.name : '';
    }
    setTemplateVars(initial);
  }, [selectedTemplate, activeContact]);

  // ─── Send Text / Reply / Media ─────────────────────────────────────────
  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!activeContact || status !== 'Connected' || sendingMessage) return;
    if (!messageText.trim() && !pendingFile) return;

    setSendingMessage(true);
    const to = activeContact.jid || activeContact.phone;

    try {
      if (pendingFile) {
        const res = await fetch('/api/whatsapp-gateway/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'media',
            to,
            mimetype: pendingFile.mimetype,
            mediaData: pendingFile.base64,
            filename: pendingFile.filename,
            caption: messageText.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          alert(json?.error?.message || 'Failed to send media');
        } else {
          setPendingFile(null);
          setMessageText('');
          await fetchMessages(activeContact, true);
        }
      } else if (replyingTo) {
        let res = await fetch('/api/whatsapp-gateway/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'reply',
            messageId: replyingTo._serialized || replyingTo.id,
            text: messageText.trim(),
          }),
        });
        let json = await res.json();
        // If replying to an older CRM-synced message not in gateway history, fall back to normal text
        if (res.status === 404) {
          res = await fetch('/api/whatsapp-gateway/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'text',
              to,
              text: messageText.trim(),
            }),
          });
          json = await res.json();
        }
        if (!res.ok || !json.success) {
          alert(json?.error?.message || 'Failed to send reply');
        } else {
          setReplyingTo(null);
          setMessageText('');
          await fetchMessages(activeContact, true);
        }
      } else {
        const res = await fetch('/api/whatsapp-gateway/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'text',
            to,
            text: messageText.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          alert(json?.error?.message || 'Failed to send message');
        } else {
          setMessageText('');
          await fetchMessages(activeContact, true);
        }
      }
    } catch (err) {
      console.error(err);
      alert('Failed to send message');
    } finally {
      setSendingMessage(false);
    }
  };

  // ─── Send Template ─────────────────────────────────────────────────────
  const handleSendTemplate = async () => {
    if (!selectedTemplate || !activeContact || status !== 'Connected' || sendingMessage) return;
    setSendingMessage(true);
    try {
      const res = await fetch('/api/whatsapp-gateway/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'template',
          to: activeContact.jid || activeContact.phone,
          templateId: selectedTemplate.id,
          variables: templateVars,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json?.error?.message || 'Failed to send template');
      } else {
        setShowTemplateModal(false);
        await fetchMessages(activeContact, true);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to send template');
    } finally {
      setSendingMessage(false);
    }
  };

  // ─── React & Delete ────────────────────────────────────────────────────
  const handleReact = async (messageId, emoji) => {
    if (!activeContact || status !== 'Connected') return;
    await fetch('/api/whatsapp-gateway/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react', messageId, reaction: emoji }),
    }).catch(console.error);
  };

  const confirmDeleteMessage = async () => {
    if (!messageToDelete || !activeContact) return;
    const msgId = typeof messageToDelete === 'string' ? messageToDelete : (messageToDelete._serialized || messageToDelete.id);
    const everyone = typeof messageToDelete === 'string' ? true : Boolean(messageToDelete.fromMe);
    try {
      await fetch('/api/whatsapp-gateway/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', messageId: msgId, everyone }),
      });
      await fetchMessages(activeContact, false);
    } catch (err) {
      console.error(err);
    } finally {
      setMessageToDelete(null);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setPendingFile({
        filename: file.name,
        mimetype: file.type || 'application/octet-stream',
        base64,
        previewUrl: file.type.startsWith('image/') ? result : null,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!hasGatewayAccess) {
    return (
      <div className="flex items-center justify-center bg-slate-50 p-8" style={{ height: 'calc(100vh - 64px)' }}>
        <div className="bg-white p-8 rounded-2xl shadow-sm border max-w-md text-center">
          <h2 className="text-xl font-bold text-slate-800 mb-2">Access Denied</h2>
          <p className="text-sm text-slate-600">
            You do not have permission to access WhatsApp Web API (`/whatsapp-web-api`). Contact an administrator.
          </p>
              </div>
            </div>
    );
  }

  // ─── Not Connected Screen ──────────────────────────────────────────────
  if (status !== 'Connected') {
    return (
      <div className="flex flex-col font-sans border-t border-gray-200" style={{ height: 'calc(100vh - 64px)' }}>
        <div className="flex items-center justify-between px-6 py-2 flex-shrink-0" style={{ background: '#25d366', minHeight: 52 }}>
          <h1 className="font-semibold text-white text-lg">WhatsApp Web (API Gateway)</h1>
          <div className="flex items-center gap-3">
            <GatewayConnectionStatus status={status} />
            {isAdmin && (
              <button
                onClick={handleResetConnection}
                className="text-xs px-3 py-1 rounded-full font-medium transition hover:opacity-90"
                style={{ background: 'rgba(0,0,0,0.15)', color: '#fff' }}
              >
                Reset Connection
              </button>
            )}
                </div>
              </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 text-center">
          {isAdmin ? (
            <GatewaySetup
              status={status}
              qrDataUrl={qrDataUrl}
              errorMsg={errorMsg}
              gatewayConfig={gatewayConfig}
              onSaveConfig={handleSaveConfig}
              onConnect={handleConnect}
              onReset={handleResetConnection}
            />
          ) : (
            <div className="bg-white p-8 rounded-2xl shadow-sm border max-w-md">
              <h2 className="text-xl font-bold text-slate-800 mb-2">WhatsApp Disconnected</h2>
              <p className="text-slate-600">
                The WhatsApp API gateway is currently disconnected. Please ask an administrator to scan the QR code.
              </p>
                  </div>
          )}
              </div>
            </div>
    );
  }

  // ─── Main Connected UI ─────────────────────────────────────────────────
  return (
    <div
      className="flex font-sans border-t border-gray-200 overflow-hidden"
      style={{ height: 'calc(100vh - 64px)' }}
    >
      {/* ── LEFT SIDEBAR ─────────────────────────────────────────────── */}
      <div className="w-[320px] lg:w-[350px] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 flex flex-col flex-shrink-0 overflow-hidden">
        <div className="p-4 border-b border-emerald-200/70 dark:border-emerald-800/40 flex justify-between items-center bg-emerald-50 dark:bg-emerald-900/20 flex-shrink-0">
          <div>
            <label className="text-[10px] text-emerald-600 font-bold mb-1 block uppercase tracking-wider">Connection Status</label>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                Connected (API{gatewayPhone ? ` · ${gatewayPhone}` : ''})
              </span>
                  </div>
                </div>
          <div className="flex items-center gap-1.5">
            {notifPermission !== 'granted' && typeof window !== 'undefined' && 'Notification' in window && (
              <button
                onClick={async () => {
                  const p = await Notification.requestPermission();
                  setNotifPermission(p);
                }}
                className="text-[11px] bg-amber-100 text-amber-800 px-2.5 py-1.5 rounded-lg font-semibold hover:bg-amber-200 transition-colors"
                title="Enable browser desktop notifications"
              >
                Enable Alerts
              </button>
            )}
            {isAdmin && (
              <button
                onClick={handleResetConnection}
                className="text-[11px] bg-white text-slate-500 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 hover:text-rose-500 hover:border-rose-200 transition-colors"
              >
                Reset
              </button>
            )}
                </div>
              </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
          <div className="relative group">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-emerald-500" />
            <input
              type="text"
              placeholder="Search conversations..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border-transparent rounded-xl text-sm focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all text-slate-700 placeholder:text-slate-400 font-medium"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
                </div>
          <div className="flex items-center justify-between gap-1.5 mt-2.5">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'groups', label: 'Groups' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChatFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    chatFilter === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
                  </div>
            <button
              type="button"
              onClick={() => {
                setGroupName('');
                setSelectedGroupPhones([]);
                setGroupContactSearch('');
                setCreateGroupError('');
                setShowCreateGroupModal(true);
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60 transition cursor-pointer"
              title="Create WhatsApp Group"
            >
              + New Group
            </button>
                </div>
              </div>

        <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full dark:[&::-webkit-scrollbar-thumb]:bg-slate-700">
          {conversations
            .filter((c) => {
              if (chatFilter === 'unread' && !(c.unreadCount > 0)) return false;
              if (chatFilter === 'groups' && !c.isGroup) return false;
              return true;
            })
            .filter((c) =>
              !searchQuery ||
              c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              c.phone?.includes(searchQuery)
            )
            .map((chat) => {
              const lastMsg = chat.messages?.length > 0 ? chat.messages[chat.messages.length - 1] : null;
              const dispText = lastMsg
                ? (lastMsg.isDeleted ? '🚫 Message deleted' : (lastMsg.body || (lastMsg.hasMedia ? '📎 Media' : chat.lastMessage)))
                : (chat.lastMessage || 'No messages yet');
              const isFromMe = lastMsg ? lastMsg.fromMe : false;

              return (
                <div
                  key={chat.id}
                  onClick={() => {
                    setActiveChatId(chat.id);
                    setConversations((prev) => prev.map((c) => (c.id === chat.id ? { ...c, unreadCount: 0 } : c)));
                  }}
                  className={`flex items-center px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 cursor-pointer transition-all relative ${
                    chat.id === activeChatId
                      ? 'bg-slate-50 dark:bg-slate-900 shadow-[inset_4px_0_0_0_#10b981]'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="relative flex-shrink-0 mr-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold shadow-sm ${
                        chat.id === activeChatId ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {chat.avatarUrl ? (
                        <img src={chat.avatarUrl} alt={chat.name || 'Avatar'} className="w-full h-full object-cover rounded-full" />
                      ) : (
                        chat.initials || (chat.name || chat.phone || 'WA').substring(0, 2).toUpperCase()
                      )}
                          </div>
                        </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex justify-between items-start mb-0.5">
                      <h4 className={`text-[14px] truncate pr-2 ${chat.id === activeChatId ? 'text-emerald-950 font-bold' : 'text-slate-800 font-semibold'}`}>
                        {chat.name || chat.phone}
                      </h4>
                      {chat.timestamp && (
                        <span className={`text-[11px] whitespace-nowrap font-semibold mt-0.5 ${chat.unreadCount > 0 ? 'text-[#25D366]' : 'text-slate-400'}`}>
                          {chat.timestamp}
                        </span>
                      )}
                          </div>
                    <div className="flex justify-between items-center">
                      <p className={`text-[13px] truncate flex items-center gap-1 ${chat.unreadCount > 0 ? 'text-slate-800 font-semibold' : 'text-slate-500 font-medium'}`}>
                        {isFromMe && <CheckCheck className="w-3.5 h-3.5 flex-shrink-0 text-emerald-500" />}
                        <span className="truncate">{dispText}</span>
                      </p>
                      {chat.unreadCount > 0 && (
                        <span className="bg-[#1DAA61] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] h-[20px] text-center shadow-sm ml-2 flex-shrink-0">
                          {chat.unreadCount}
                        </span>
                      )}
                          </div>
                        </div>
                      </div>
              );
            })}
              </div>
            </div>

      {/* ── CHAT AREA ────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div
          className={`bg-white dark:bg-slate-900 px-6 ${activeContact ? 'py-4' : 'py-3'} flex items-center justify-between border-b border-slate-200 dark:border-slate-700 flex-shrink-0 shadow-sm`}
        >
          {activeContact ? (
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-100 to-teal-100 flex items-center justify-center text-emerald-700 font-bold shrink-0 shadow-sm border border-emerald-200/50 overflow-hidden">
                {activeContact.avatarUrl ? (
                  <img src={activeContact.avatarUrl} alt={activeContact.name || 'Group'} className="w-full h-full object-cover" />
                ) : (
                  activeContact.initials || (activeContact.name || activeContact.phone).substring(0, 2).toUpperCase()
                )}
              </div>
              <div className="flex flex-col justify-center">
                <h2 className="text-[15px] font-bold text-slate-800 dark:text-slate-100 leading-tight mb-0.5">
                  {activeContact.name || activeContact.phone}
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-slate-500 font-medium">{activeContact.phone}</span>
                  {activeContact.isGroup && (
                    <button
                      type="button"
                      onClick={() => {
                        setGroupDescInput('');
                        setGroupSettingsMsg('');
                        setShowGroupSettingsModal(true);
                      }}
                      className="text-[11px] bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-semibold border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                    >
                      Group Settings
                    </button>
                  )}
                  {(user?.role === 'admin' || user?.role === 'manager') && activeContact.addedByName && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewingUserId(activeContact.addedById);
                        setIsUserDrawerOpen(true);
                      }}
                      className="text-[9px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border border-indigo-100 hover:bg-indigo-100"
                    >
                      Added by {activeContact.addedByName}
                    </button>
                  )}
                  {(activeContact.rawEnquiryId || activeContact.enquiry_id || activeContact.enquiryId) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleViewLead(activeContact.rawEnquiryId || activeContact.enquiry_id || activeContact.enquiryId);
                      }}
                      className="text-[9px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border border-blue-100 hover:bg-blue-100"
                    >
                      {activeContact.enquiry_id || `#${activeContact.enquiryId}`}
                    </button>
                  )}
                      </div>
                    </div>
                  </div>
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">No conversation selected</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                WhatsApp Gateway Ready
              </span>
            </div>
          )}
        </div>

        {activeContact ? (
          <>
            <GatewayMessageList
              isGroup={Boolean(activeContact?.isGroup)}
              senderAvatars={conversations.reduce((acc, c) => {
                if (c.avatarUrl) {
                  if (c.phone) acc[String(c.phone).replace(/\D/g, '').slice(-10)] = c.avatarUrl;
                  if (c.name) acc[c.name] = c.avatarUrl;
                }
                return acc;
              }, {})}
              isGroup={Boolean(activeContact?.isGroup)}
              messages={activeContact.messages || []}
              activeChatId={activeContact.id}
              contactName={activeContact.name || activeContact.phone}
              onReply={(m) => setReplyingTo(m)}
              onReact={handleReact}
              onDelete={(m) => setMessageToDelete(m)}
              onLoadMore={handleLoadMore}
              loadingMore={loadingMore}
              hasMore={hasMore}
            />

            {/* Reply preview (WhatsApp Web style) */}
            {replyingTo && (
              <div className="px-4 pt-2.5 pb-1 bg-[#f0f2f5] border-t border-slate-200 flex items-center gap-2">
                <div
                  className="flex-1 bg-white rounded-lg px-3 py-2 flex items-center justify-between shadow-xs min-w-0"
                  style={{ borderLeft: `4px solid ${replyingTo.fromMe ? '#06cf9c' : '#e542a3'}` }}
                >
                  <div className="min-w-0 pr-2">
                    <div
                      className="text-xs font-semibold mb-0.5"
                      style={{ color: replyingTo.fromMe ? '#06cf9c' : '#e542a3' }}
                    >
                      {replyingTo.fromMe ? 'You' : (activeContact.name || activeContact.phone)}
                          </div>
                    <div className="text-xs text-[#667781] truncate">
                      {replyingTo.hasMedia && !replyingTo.body ? '📎 Media' : (replyingTo.body || 'Media')}
                          </div>
                        </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 shrink-0"
                    title="Cancel reply"
                  >
                    <X className="w-4 h-4" />
                  </button>
                      </div>
                    </div>
            )}

            {/* Pending file preview */}
            {pendingFile && (
              <div className="px-4 py-2 bg-emerald-50 border-t flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate">
                  {pendingFile.previewUrl ? (
                    <img src={pendingFile.previewUrl} alt="preview" className="w-10 h-10 object-cover rounded" />
                  ) : (
                    <FileText className="w-5 h-5 text-emerald-600" />
                  )}
                  <span className="font-medium text-slate-700 truncate">{pendingFile.filename}</span>
                      </div>
                <button onClick={() => setPendingFile(null)} className="p-1 text-slate-500 hover:text-slate-800">
                  <X className="w-4 h-4" />
                </button>
                    </div>
            )}

            {/* Input bar */}
            <form onSubmit={handleSendMessage} className="bg-white dark:bg-slate-900 px-4 py-3 border-t flex items-center gap-2 relative">
              <div ref={emojiPickerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="p-2 text-slate-500 hover:text-emerald-600 rounded-full hover:bg-slate-100"
                >
                  <Smile className="w-5 h-5" />
                </button>
                {showEmojiPicker && (
                  <div className="absolute bottom-12 left-0 z-30">
                    <EmojiPicker onEmojiClick={(e) => setMessageText((p) => p + e.emoji)} />
                        </div>
                )}
                    </div>

              <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-slate-500 hover:text-emerald-600 rounded-full hover:bg-slate-100"
                title="Attach file"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setShowTemplateModal(true)}
                className="p-2 text-slate-500 hover:text-emerald-600 rounded-full hover:bg-slate-100"
                title="Send Template"
              >
                <Plus className="w-5 h-5" />
              </button>

              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-4 py-2.5 bg-slate-100 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500/30"
              />

              <button
                type="submit"
                disabled={sendingMessage || (!messageText.trim() && !pendingFile)}
                className="p-2.5 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 disabled:opacity-50 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-between bg-[#f7f5f3] dark:bg-slate-900/60 px-6 py-10 text-center select-none">
            <div />
            <div className="max-w-md flex flex-col items-center">
              <div className="relative mb-6">
                <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-slate-200/80 dark:border-slate-700 flex items-center justify-center">
                  <img src="/images/wa-empty-icon.png" alt="WhatsApp" className="w-7 h-7 object-contain" />
                </div>
                <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#e7f8ed] border border-[#bbf7d0] flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                </div>
              </div>
              <h2 className="text-[20px] font-medium tracking-tight text-[#111b21] dark:text-slate-100 mb-1.5">
                Select a conversation to start messaging
              </h2>
              <p className="text-[13px] text-[#667781] dark:text-slate-400 leading-relaxed mb-6 max-w-sm">
                Choose any contact or group on the left to view thread history, or start a new WhatsApp chat directly from your CRM.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const input = document.querySelector('input[placeholder*="Search conversations"]');
                    if (input) input.focus();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2e6b3e] hover:bg-[#245732] text-white text-[13px] font-medium shadow-xs transition cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  Start New Conversation
                </button>
                <Link
                  href="/whatsapp-templates-api"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#111b21] dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[13px] font-medium shadow-xs transition"
                >
                  <FileText className="w-4 h-4 text-[#54656f]" />
                  Browse Templates
                </Link>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Connected securely via your CRM WhatsApp Gateway</span>
            </div>
          </div>
        )}
            </div>


      {/* ── TEMPLATE MODAL (Dropdown + WhatsApp Preview, matching /whatsapp-web) ── */}
      {showTemplateModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-slate-800">Select Template</h2>
                <Link
                  href="/whatsapp-templates-api"
                  className="text-xs font-semibold text-[#00a884] hover:underline"
                >
                  + Manage Templates
                </Link>
                    </div>
              <button onClick={() => setShowTemplateModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
                  </div>

            <div className="p-6 flex flex-col gap-5 bg-slate-50 overflow-y-auto">
              {/* Dropdown Selection */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Select a Template</label>
                {gatewayTemplates.length === 0 ? (
                  <div className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-500">
                    No templates found. Create one in Manage Templates first.
                        </div>
                ) : (
                  <select
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#00a884]/20 focus:border-[#00a884] outline-none transition-all text-sm font-semibold text-slate-700 cursor-pointer shadow-sm"
                    value={selectedTemplate?.id || ''}
                    onChange={(e) => {
                      const tmpl = gatewayTemplates.find((t) => String(t.id) === e.target.value);
                      setSelectedTemplate(tmpl || null);
                    }}
                  >
                    <option value="" disabled>-- Choose a Template --</option>
                    {gatewayTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({String(t.type || 'text').toUpperCase()})
                      </option>
                    ))}
                  </select>
                )}
                    </div>

              {/* Variables (if any) */}
              {selectedTemplate && Object.keys(templateVars).length > 0 && (
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-700">Template Variables</div>
                  {Object.keys(templateVars).map((k) => (
                    <div key={k} className="flex items-center gap-2">
                      <label className="text-xs text-slate-600 w-28 font-mono">{`{{${k}}}`}</label>
                      <input
                        type="text"
                        value={templateVars[k]}
                        onChange={(e) => setTemplateVars((prev) => ({ ...prev, [k]: e.target.value }))}
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#00a884]"
                      />
                          </div>
                  ))}
                      </div>
              )}

              {/* Preview Box */}
              <div>
                <div className="text-sm font-bold text-slate-700 mb-2">Preview</div>
                {selectedTemplate ? (
                  <div
                    className="bg-[#efeae2] p-6 rounded-xl border border-slate-200 shadow-inner flex justify-center"
                    style={{
                      backgroundImage: "url('https://web.whatsapp.com/img/bg-chat-tile-light_686b98c9fdffef3f63127759e2057750.png')",
                      backgroundRepeat: 'repeat',
                      backgroundSize: '366px 666px',
                    }}
                  >
                    <div className="w-full max-w-[320px] bg-white rounded-xl rounded-tl-none shadow-sm relative text-sm">
                      <div className="absolute top-0 -left-2 text-white transform -scale-x-100">
                        <svg viewBox="0 0 8 13" width="8" height="13">
                          <path opacity="1" fill="currentColor" d="M1.533 3.118L8 12.114V1H2.814C1.042 1 .474 2.026 1.533 3.118z"></path>
                        </svg>
                            </div>

                      <div className="p-2.5">
                        {selectedTemplate.type === 'image' && selectedTemplate.media?.url && (
                          <img
                            src={selectedTemplate.media.url}
                            alt={selectedTemplate.name}
                            className="w-full max-h-48 object-cover rounded-lg mb-2 bg-slate-100"
                          />
                        )}
                        {selectedTemplate.type === 'video' && selectedTemplate.media?.url && (
                          <video
                            src={selectedTemplate.media.url}
                            controls
                            className="w-full max-h-48 rounded-lg mb-2 bg-black"
                          />
                        )}
                        {selectedTemplate.type === 'document' && selectedTemplate.media?.url && (
                          <div className="flex items-center gap-2.5 bg-slate-100 p-2.5 rounded-lg mb-2">
                            <div className="w-8 h-8 rounded bg-rose-500 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                              DOC
                                  </div>
                            <span className="text-xs font-semibold text-slate-700 truncate">
                              {selectedTemplate.media.filename || 'Document'}
                            </span>
                                </div>
                        )}

                        <div className="whitespace-pre-wrap text-slate-800 leading-relaxed text-[14px] px-1">
                          {String(selectedTemplate.content || '')
                            .replace(
                              /\{\{([a-zA-Z0-9_]+)\}\}/g,
                              (_, key) => templateVars[key] || `{{${key}}}`
                            )
                            .split(/(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g)
                            .map((part, i) => {
                              if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                                return <strong key={i} className="font-semibold text-slate-900">{part.slice(1, -1)}</strong>;
                              }
                              if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
                                return <em key={i} className="italic">{part.slice(1, -1)}</em>;
                              }
                              if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
                                return <span key={i} className="line-through">{part.slice(1, -1)}</span>;
                              }
                              if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
                                return <code key={i} className="px-1 py-0.5 bg-slate-100 rounded text-[12px] font-mono">{part.slice(1, -1)}</code>;
                              }
                              return part;
                            })}
                        </div>
                        <div className="text-right text-[10px] text-slate-400 mt-1 px-1">
                          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        </div>
                ) : (
                  <div className="h-[180px] flex items-center justify-center text-slate-400 text-sm border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    Select a template to view the preview
                        </div>
                )}
                    </div>
                  </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-white">
              <button
                onClick={() => setShowTemplateModal(false)}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSendTemplate}
                disabled={!selectedTemplate || sendingMessage}
                className="px-6 py-2.5 bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <Send className="w-4 h-4" />
                {sendingMessage ? 'Sending...' : 'Send Template'}
              </button>
                  </div>
                </div>
              </div>
      )}

      {showResetConfirm && (
        <ConfirmModal
          title="Reset WhatsApp Connection"
          message="Reset WhatsApp API connection? You will need to scan the QR code again."
          onConfirm={confirmResetConnection}
          onCancel={() => setShowResetConfirm(false)}
        />
      )}

      {messageToDelete && (
        <ConfirmModal
          title="Delete Message"
          message="Delete this message for everyone?"
          onConfirm={confirmDeleteMessage}
          onCancel={() => setMessageToDelete(null)}
        />
      )}

      <UserDetailsDrawer
        userId={viewingUserId}
        isOpen={isUserDrawerOpen}
        onClose={() => setIsUserDrawerOpen(false)}
      />

      {isLeadDrawerOpen && (
        <LeadPreviewDrawer
          enquiry={viewingEnquiry}
          onClose={() => setIsLeadDrawerOpen(false)}
        />
      )}

      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Create WhatsApp Group
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateGroupModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg leading-none cursor-pointer"
              >
                ✕
              </button>
                  </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Group Name
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Enter group name..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                    </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Select Participants ({selectedGroupPhones.length} selected)
                  </label>
                      </div>
                <input
                  type="text"
                  value={groupContactSearch}
                  onChange={(e) => setGroupContactSearch(e.target.value)}
                  placeholder="Search contacts..."
                  className="w-full px-3 py-1.5 mb-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                  {conversations
                    .filter((c) => !c.isGroup && c.phone)
                    .filter((c) => {
                      const q = groupContactSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(c.name || '').toLowerCase().includes(q) ||
                        String(c.phone || '').toLowerCase().includes(q)
                      );
                    })
                    .map((c) => {
                      const checked = selectedGroupPhones.includes(c.phone);
                      return (
                        <label
                          key={c.id}
                          className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedGroupPhones((prev) =>
                                prev.includes(c.phone)
                                  ? prev.filter((p) => p !== c.phone)
                                  : [...prev, c.phone]
                              );
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {c.name || c.phone}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{c.phone}</p>
                                </div>
                        </label>
                      );
                    })}
                      </div>
                    </div>

              {createGroupError && (
                <p className="text-xs text-red-600 dark:text-red-400">{createGroupError}</p>
              )}
                  </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowCreateGroupModal(false)}
                className="px-4 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingGroup}
                onClick={async () => {
                  if (!groupName.trim()) {
                    setCreateGroupError('Please enter a group name.');
                    return;
                  }
                  if (selectedGroupPhones.length === 0) {
                    setCreateGroupError('Please select at least one participant.');
                    return;
                  }
                  setCreatingGroup(true);
                  setCreateGroupError('');
                  try {
                    const res = await fetch('/api/whatsapp-gateway/groups', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        subject: groupName.trim(),
                        participants: selectedGroupPhones,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      throw new Error(data?.error?.message || data?.error || 'Failed to create group');
                    }
                    setShowCreateGroupModal(false);
                    setChatFilter('groups');
                    await syncChatsAndContacts();
                  } catch (err) {
                    setCreateGroupError(err?.message || 'Failed to create group');
                  } finally {
                    setCreatingGroup(false);
                  }
                }}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {creatingGroup ? 'Creating...' : 'Create Group'}
              </button>
                  </div>
                </div>
              </div>
      )}
      {showGroupSettingsModal && activeContact?.isGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Group Settings — {activeContact.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupSettingsModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg leading-none cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Change Group Icon
                </label>
                <input
                  type="file"
                  accept="image/*"
                  disabled={groupSettingsSaving}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setGroupSettingsSaving(true);
                    setGroupSettingsMsg('');
                    try {
                      const base64 = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result || ''));
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                      });
                      const res = await fetch(
                        `/api/whatsapp-gateway/groups/${encodeURIComponent(activeContact.jid || activeContact.id)}`,
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'picture', image: base64 }),
                        }
                      );
                      const data = await res.json();
                      if (!res.ok) throw new Error(data?.error?.message || data?.error || 'Failed to update icon');
                      setGroupSettingsMsg('Group icon updated!');
                    } catch (err) {
                      setGroupSettingsMsg(err?.message || 'Failed to update icon');
                    } finally {
                      setGroupSettingsSaving(false);
                    }
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Group Description
                </label>
                <textarea
                  rows={3}
                  value={groupDescInput}
                  onChange={(e) => setGroupDescInput(e.target.value)}
                  placeholder="Enter group description..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  disabled={groupSettingsSaving}
                  onClick={async () => {
                    setGroupSettingsSaving(true);
                    setGroupSettingsMsg('');
                    try {
                      const res = await fetch(
                        `/api/whatsapp-gateway/groups/${encodeURIComponent(activeContact.jid || activeContact.id)}`,
                        {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'description', description: groupDescInput }),
                        }
                      );
                      const data = await res.json();
                      if (!res.ok) throw new Error(data?.error?.message || data?.error || 'Failed to update description');
                      setGroupSettingsMsg('Group description updated!');
                    } catch (err) {
                      setGroupSettingsMsg(err?.message || 'Failed to update description');
                    } finally {
                      setGroupSettingsSaving(false);
                    }
                  }}
                  className="mt-2 px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {groupSettingsSaving ? 'Saving...' : 'Save Description'}
                </button>
              </div>

              {groupSettingsMsg && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {groupSettingsMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

