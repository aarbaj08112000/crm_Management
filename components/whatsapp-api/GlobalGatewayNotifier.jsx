'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';

function normalizePhone(val) {
  return String(val || '').replace(/[^0-9]/g, '');
}

export default function GlobalGatewayNotifier() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, permissions } = useApp();
  const prevUnreadRef = useRef(new Map());
  const initializedRef = useRef(false);

  const isAdmin = user?.role === 'admin';
  const hasGatewayAccess =
    Boolean(user) &&
    (isAdmin ||
      (Array.isArray(permissions) &&
        permissions.some((p) => (p.menu_path === '/whatsapp-web-api' || p.path === '/whatsapp-web-api' || p.href === '/whatsapp-web-api') && p.can_view)));

  useEffect(() => {
    if (!hasGatewayAccess || pathname === '/whatsapp-web-api') {
      initializedRef.current = false;
      return;
    }

    const poll = async () => {
      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
        return;
      }
      try {
        const [contactsRes, chatsRes] = await Promise.all([
          fetch('/api/whatsapp/contacts', { cache: 'no-store' }),
          fetch('/api/whatsapp-gateway/chats', { cache: 'no-store' }),
        ]);
        if (!contactsRes.ok || !chatsRes.ok) return;

        const contactsJson = await contactsRes.json();
        const crmContacts = Array.isArray(contactsJson) ? contactsJson : (contactsJson?.contacts || []);
        const chatsJson = await chatsRes.json();
        if (!chatsJson?.success || !Array.isArray(chatsJson.data)) return;

        const byPhone = new Map();
        for (const c of crmContacts) {
          const k = normalizePhone(c.phone).slice(-10);
          if (k) byPhone.set(k, c);
        }

        const nextMap = new Map();
        for (const gc of chatsJson.data) {
          const pNorm = normalizePhone((gc.chat_jid || '').split('@')[0]).slice(-10);
          const contact = byPhone.get(pNorm);
          if (!contact) continue;

          const unread = Number(gc.unread_count || 0);
          nextMap.set(contact.id, unread);

          if (initializedRef.current) {
            const prevUnread = prevUnreadRef.current.get(contact.id) || 0;
            if (unread > prevUnread) {
              const n = new Notification(contact.name || contact.phone || 'New WhatsApp Message', {
                body: gc.last_message_text || 'New message received',
                tag: `wa-${contact.id}`,
              });
              n.onclick = () => {
                window.focus();
                router.push('/whatsapp-web-api');
                n.close();
              };
            }
          }
        }

        prevUnreadRef.current = nextMap;
        initializedRef.current = true;
      } catch {
        // ignore transient polling errors
      }
    };

    poll();
    const timer = setInterval(poll, 5000);
    return () => clearInterval(timer);
  }, [hasGatewayAccess, pathname, router]);

  return null;
}

