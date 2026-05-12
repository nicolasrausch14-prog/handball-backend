/**
 * useNotifications.js
 *
 * Hook React à brancher dans le frontend pour recevoir
 * les notifications in-app en temps réel via SSE.
 *
 * Usage :
 *   const { notifs, unread, dismiss, markRead } = useNotifications("coach");
 */

import { useState, useEffect, useRef, useCallback } from "react";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3001/api";

export function useNotifications(playerId) {
  const [notifs, setNotifs]   = useState([]);
  const [status, setStatus]   = useState("connecting"); // connecting | open | closed
  const esRef                 = useRef(null);
  const reconnectTimer        = useRef(null);

  const connect = useCallback(() => {
    if (esRef.current) esRef.current.close();

    const url = `${API_BASE}/notifications/stream?playerId=${encodeURIComponent(playerId)}`;
    const es  = new EventSource(url);
    esRef.current = es;

    es.addEventListener("connected", () => {
      setStatus("open");
      console.log("[SSE] Connecté :", playerId);
    });

    es.addEventListener("notification", e => {
      const notif = JSON.parse(e.data);
      setNotifs(prev => {
        // Dédoublonner par id
        if (prev.find(n => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 50); // garder 50 max
      });
    });

    es.onerror = () => {
      setStatus("closed");
      es.close();
      // Reconnexion exponentielle (max 30s)
      const delay = Math.min(30_000, (reconnectTimer._delay || 1_000) * 2);
      reconnectTimer._delay = delay;
      reconnectTimer.current = setTimeout(connect, delay);
    };
  }, [playerId]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      clearTimeout(reconnectTimer.current);
    };
  }, [connect]);

  /** Supprime une notification de l'état local. */
  const dismiss = useCallback(id => {
    setNotifs(prev => prev.filter(n => n.id !== id));
  }, []);

  /** Marque une notification comme lue (local + serveur). */
  const markRead = useCallback(async id => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    try {
      await fetch(`${API_BASE}/notifications/${id}/read`, { method: "POST" });
    } catch (err) {
      console.warn("[SSE] markRead error:", err);
    }
  }, []);

  /** Envoie un broadcast coach → toute l'équipe. */
  const broadcast = useCallback(async ({ title, body, color }) => {
    await fetch(`${API_BASE}/notifications/broadcast`, {
      method  : "POST",
      headers : { "Content-Type": "application/json" },
      body    : JSON.stringify({ title, body, color }),
    });
  }, []);

  const unread = notifs.filter(n => !n.read).length;

  return { notifs, unread, status, dismiss, markRead, broadcast };
}

// ─── Composant Toast (optionnel, à intégrer dans App.jsx) ─────────────────────
export function NotificationToast({ notifs, onDismiss, onRead }) {
  return (
    <div style={{
      position : "fixed", top: 16, right: 16,
      zIndex   : 9999,
      display  : "flex", flexDirection: "column", gap: 8,
    }}>
      {notifs.slice(0, 4).map(n => (
        <div
          key={n.id}
          onClick={() => onRead?.(n.id)}
          style={{
            background   : "#111418",
            border       : `0.5px solid ${n.color || "#252A32"}`,
            borderLeft   : `3px solid ${n.color || "#00D68F"}`,
            borderRadius : 8,
            padding      : "12px 14px",
            minWidth     : 280, maxWidth: 340,
            cursor       : "pointer",
            animation    : "notifIn 0.3s ease",
            boxShadow    : "0 8px 32px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:600, color:"#F0F2F5", marginBottom:3 }}>{n.title}</div>
              {n.body && <div style={{ fontSize:11, color:"#8B95A3" }}>{n.body}</div>}
            </div>
            <button
              onClick={e => { e.stopPropagation(); onDismiss(n.id); }}
              style={{ background:"none", border:"none", color:"#4E5663", cursor:"pointer", fontSize:16, padding:"0 0 0 8px" }}
            >×</button>
          </div>
        </div>
      ))}
    </div>
  );
}
