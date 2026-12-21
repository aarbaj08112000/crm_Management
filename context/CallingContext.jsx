'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import { UserAgent, Inviter, SessionState, Registerer } from 'sip.js';

const CallingContext = createContext();

export function useCalling() {
  return useContext(CallingContext);
}

export function CallingProvider({ children, user }) {
  const { showToast } = useApp();
  const [device, setDevice] = useState(null); // Holds sip.js UserAgent
  const [activeCall, setActiveCall] = useState(null); // Holds sip.js Inviter/Session
  const [callState, setCallState] = useState('idle'); // idle, ringing, connected
  const [dialerVisible, setDialerVisible] = useState(false);
  const [dialerMinimized, setDialerMinimized] = useState(false);
  const [currentNumber, setCurrentNumber] = useState('');
  const [currentCallerName, setCurrentCallerName] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  
  const [sipStatus, setSipStatus] = useState('connecting'); // connecting, registered, error
  const timerRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const ringbackRef = useRef(null); // Web Audio API context for ringback tone

  const [callingConfig, setCallingConfig] = useState(null);
  const [mobileBridgeEnabled, setMobileBridgeEnabled] = useState(false);
  const [virtualCallingEnabled, setVirtualCallingEnabled] = useState(false);

  const loadCallingSettings = async () => {
    try {
      const res = await fetch('/api/settings/calling');
      const config = await res.json();
      setCallingConfig(config);
      setMobileBridgeEnabled(config.mobile_bridge_enabled === 'Yes');
      setVirtualCallingEnabled(config.virtual_calling_enabled === 'Yes');
      if (config.mobile_bridge_url && !localStorage.getItem('crm_mobile_bridge_url')) {
        setMobileBridgeUrlState(config.mobile_bridge_url);
      }
      return config;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!user) return;
    loadCallingSettings();
    const onSettingsUpdated = () => loadCallingSettings();
    window.addEventListener('crm-calling-settings-updated', onSettingsUpdated);
    return () => window.removeEventListener('crm-calling-settings-updated', onSettingsUpdated);
  }, [user]);

  // ── Mobile SIM Bridge State (User-Wise QR Pairing) ──────────────────────
  const [mobileBridgeUrl, setMobileBridgeUrlState] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('crm_mobile_bridge_url') ||
        process.env.NEXT_PUBLIC_MOBILE_BRIDGE_URL ||
        `http://${window.location.hostname}:4000`;
    }
    return 'http://192.168.1.46:4000';
  });
  const [mobileWsStatus, setMobileWsStatus] = useState('disconnected');
  const [mobileDevices, setMobileDevices] = useState([]);
  const [poolDevices, setPoolDevices] = useState([]);
  const [selectedMobileSim, setSelectedMobileSim] = useState(null);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [lastPairedDevice, setLastPairedDevice] = useState(null);
  const [activeMobileDeviceId, setActiveMobileDeviceId] = useState(null);
  const [summaryModalData, setSummaryModalData] = useState(null);
  const mobileWsRef = useRef(null);
  const lastMobileCallMetaRef = useRef(null);

  const setMobileBridgeUrl = (url) => {
    const clean = (url || '').trim().replace(/\/+$/, '');
    setMobileBridgeUrlState(clean);
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_mobile_bridge_url', clean);
    }
  };

  useEffect(() => {
    const uid = user?.userId || user?.user_id || user?.id;
    if (!uid || !mobileBridgeUrl || !mobileBridgeEnabled) {
      setMobileWsStatus('disconnected');
      setMobileDevices([]);
      return;
    }

    let cancelled = false;
    let reconnectTimer = null;

    const connectMobileBridge = () => {
      try {
        const wsBase = mobileBridgeUrl.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://');
        const userRole = String(user?.role || '').toLowerCase() === 'admin' ? 'admin' : 'sales';
        const ws = new WebSocket(`${wsBase}?role=crm&userId=${encodeURIComponent(String(uid))}&userRole=${encodeURIComponent(userRole)}`);
        mobileWsRef.current = ws;

        ws.onopen = () => {
          if (!cancelled) setMobileWsStatus('connected');
        };

        ws.onclose = () => {
          if (!cancelled) {
            setMobileWsStatus('disconnected');
            reconnectTimer = setTimeout(connectMobileBridge, 3000);
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'DEVICES_UPDATED') {
              const list = msg.devices || [];
              setMobileDevices(list);
              if (Array.isArray(msg.pool)) {
                setPoolDevices(msg.pool);
              }
              setSelectedMobileSim((prev) => {
                if (prev && list.some((d) => d.deviceId === prev.deviceId)) return prev;
                const firstDev = list[0];
                const firstSim = firstDev?.sims?.[0];
                return firstDev ? { deviceId: firstDev.deviceId, simId: firstSim?.simId || 'default', simLabel: firstSim?.label || 'Mobile SIM' } : null;
              });
            } else if (msg.type === 'DEVICE_PAIRED') {
              setLastPairedDevice(msg);
              showToast(`Phone bound: ${msg.deviceName}`, 'success');
              setMobileModalOpen(false);
            } else if (msg.type === 'CALL_STATE') {
              const st = String(msg.state || '').toUpperCase();
              if (st.startsWith('RINGING')) {
                setActiveMobileDeviceId(msg.deviceId);
                const incNum = msg.number || 'Incoming Customer Call';
                setCurrentNumber(incNum);
                setCurrentCallerName(msg.contactName || '');
                setCallState('incoming');
                setDialerVisible(true);
                setDialerMinimized(false);
                if (msg.number) {
                  fetch(`/api/mobile-bridge/lookup?number=${encodeURIComponent(msg.number)}`)
                    .then((r) => r.json())
                    .then((d) => {
                      if (d.found && d.callerName) {
                        setCurrentCallerName(d.callerName);
                      }
                    })
                    .catch(() => {});
                }
              } else if (st.startsWith('OFFHOOK')) {
                setActiveMobileDeviceId(msg.deviceId);
                setCallState('connected');
                startTimer();
              } else if (st.startsWith('IDLE')) {
                setActiveMobileDeviceId((prevActive) => {
                  if (prevActive) {
                    const meta = lastMobileCallMetaRef.current || {};
                    setSummaryModalData({
                      logId: null,
                      toNumber: msg.number || meta.toNumber || '',
                      contactName: msg.contactName || '',
                      durationSec: 0,
                      loadingLog: true,
                    });
                  }
                  return null;
                });
                setCallState('idle');
                setCurrentCallerName('');
                stopTimer();
                setDialerVisible(false);
              }
            } else if (msg.type === 'CALL_LOGGED' && msg.call) {
              lastMobileCallMetaRef.current = null;
              setActiveMobileDeviceId(null);
              setCallState('idle');
              setCurrentCallerName('');
              stopTimer();
              setDialerVisible(false);
              setSummaryModalData((prev) => {
                // Update existing loading modal, or open if not opened yet
                return {
                  logId: msg.call.crmLogId || null,
                  toNumber: msg.call.toNumber || prev?.toNumber || '',
                  contactName: msg.call.contactName || prev?.contactName || '',
                  durationSec: msg.call.durationSec || 0,
                  loadingLog: false,
                };
              });
            } else if (msg.type === 'FAILOVER_USED') {
              showToast(msg.message, 'info');
            } else if (msg.type === 'ERROR') {
              showToast(msg.message, 'error');
            }
          } catch (_e) {}
        };
      } catch (_e) {
        if (!cancelled) reconnectTimer = setTimeout(connectMobileBridge, 3000);
      }
    };

    connectMobileBridge();
    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (mobileWsRef.current) mobileWsRef.current.close();
    };
  }, [user, mobileBridgeUrl, mobileBridgeEnabled]);
  
  useEffect(() => {
    if (!user || user.calling_enabled === false || !virtualCallingEnabled) {
      setSipStatus('disabled');
      return;
    }

    let ua;
    const initSip = async () => {
      try {
        const res = await fetch('/api/settings/calling');
        const config = await res.json();
        setCallingConfig(config);

        const sipUsername = user.sip_username || config.calling_sip_username;
        const sipPassword = user.sip_password || config.calling_sip_password;

        if (!sipUsername || !sipPassword) {
          console.error("No SIP credentials available for this user");
          setSipStatus('error');
          return;
        }

        const uri = UserAgent.makeURI(`sip:${sipUsername}@${config.calling_asterisk_server}`);
        ua = new UserAgent({
          uri: uri,
          transportOptions: {
            server: `wss://${config.calling_asterisk_server}:${config.calling_ws_port}/ws`,
            traceSip: true
          },
          authorizationUsername: sipUsername,
          authorizationPassword: sipPassword,
          logBuiltinEnabled: true,
          logLevel: "debug",
        });

        ua.start().then(() => {
          const registerer = new Registerer(ua);
          registerer.register().then(() => {
            setSipStatus('registered');
          }).catch(e => {
            console.error("SIP Registration failed", e);
            setSipStatus('error');
          });
        }).catch(e => {
          console.error("SIP UA Start Error", e);
          setSipStatus('error');
        });

        setDevice(ua);
      } catch (e) {
        console.error("SIP Init Error", e);
        setSipStatus('error');
      }
    };
    
    initSip();

    return () => {
      if (ua) ua.stop();
    };
  }, [user]);

  // ── Ringback tone — standard telephone ring (440Hz + 480Hz, 2s on / 4s off) ─
  const startRingback = () => {
    try {
      stopRingback();
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      ringbackRef.current = ctx;
      let playing = true;

      const ring = () => {
        if (!playing) return;

        // Standard PSTN ringback: mix 440 Hz + 480 Hz at low gain
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.connect(ctx.destination);

        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(440, ctx.currentTime);
        osc1.connect(gain);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(480, ctx.currentTime);
        osc2.connect(gain);

        // Fade in slightly, hold for 2 s, fade out — then 4 s silence
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.05);
        gain.gain.setValueAtTime(0.12, ctx.currentTime + 1.95);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.0);

        osc1.start(ctx.currentTime);
        osc1.stop(ctx.currentTime + 2.0);
        osc2.start(ctx.currentTime);
        osc2.stop(ctx.currentTime + 2.0);

        osc1.onended = () => { if (playing) setTimeout(ring, 4000); };
      };

      ring();
      ctx._stopFn = () => { playing = false; };
    } catch (e) { console.warn('Ringback tone error:', e); }
  };

  const stopRingback = () => {
    try {
      if (ringbackRef.current) {
        if (ringbackRef.current._stopFn) ringbackRef.current._stopFn();
        ringbackRef.current.close().catch(() => {});
        ringbackRef.current = null;
      }
    } catch (e) {}
  };

  // ── Remote audio setup ────────────────────────────────────────────────────
  const setupRemoteMedia = (sdh) => {
    const pc = sdh.peerConnection;
    if (!pc) return;

    const remoteStream = new MediaStream();

    const tryPlay = () => {
      if (!remoteAudioRef.current) return;
      // Only attach+play when we have at least one audio track
      const audioTracks = pc.getReceivers()
        .filter(r => r.track && r.track.kind === 'audio')
        .map(r => r.track);
      if (audioTracks.length > 0) {
        const stream = new MediaStream(audioTracks);
        remoteAudioRef.current.srcObject = stream;
        remoteAudioRef.current.play().catch(e => console.error('Audio play error:', e));
      }
    };

    // When a remote track arrives — attach it immediately and play
    pc.addEventListener('track', (e) => {
      if (e.track && e.track.kind === 'audio') {
        remoteStream.addTrack(e.track);
        if (remoteAudioRef.current) {
          // Use the full stream from the event if provided (most reliable)
          const src = (e.streams && e.streams[0]) ? e.streams[0] : remoteStream;
          remoteAudioRef.current.srcObject = src;
          remoteAudioRef.current.play().catch(err => console.error('Audio play error:', err));
        }
      }
    });

    // Also check immediately in case tracks already exist
    tryPlay();

    // Expose for Established-state fallback
    sdh._crm_tryPlay = tryPlay;
  };

  const makeMobileCall = (number, sourceType, sourceId) => {
    if (!user) {
      showToast('You must be logged in to make a call.', 'error');
      return;
    }
    if (!mobileDevices.length || !mobileWsRef.current || mobileWsRef.current.readyState !== WebSocket.OPEN) {
      showToast('No bound mobile phone connected. Click "Bind Phone (QR)" in the header.', 'error');
      return;
    }
    const targetSim = selectedMobileSim || {
      deviceId: mobileDevices[0].deviceId,
      simId: mobileDevices[0].sims?.[0]?.simId || 'default',
      simLabel: mobileDevices[0].sims?.[0]?.label || 'Mobile SIM',
    };
    let dialNumber = String(number).replace(/\D/g, '');
    if (dialNumber.length === 12 && dialNumber.startsWith('91')) {
      dialNumber = dialNumber.slice(2);
    } else if (dialNumber.length === 11 && dialNumber.startsWith('0')) {
      dialNumber = dialNumber.slice(1);
    }

    setDialerVisible(true);
    setDialerMinimized(false);
    setCurrentNumber(dialNumber);
    setIsMuted(false);
    setCallState('ringing');
    setActiveMobileDeviceId(targetSim.deviceId);
    lastMobileCallMetaRef.current = {
      sourceType: sourceType || 'LEAD',
      sourceId: sourceId || 0,
      toNumber: dialNumber,
    };
    mobileWsRef.current.send(JSON.stringify({
      type: 'CALL',
      deviceId: targetSim.deviceId,
      simId: targetSim.simId,
      simLabel: targetSim.simLabel,
      number: dialNumber,
      sourceType: sourceType || 'LEAD',
      sourceId: sourceId || 0,
      contactName: sourceType ? `${sourceType}${sourceId ? ' #' + sourceId : ''}` : '',
      autoFailover: true,
    }));
  };

  const makeCall = async (number, sourceType, sourceId) => {
    if (!user) {
      showToast('You must be logged in to make a call.', 'error');
      return;
    }
    if (!device) {
      showToast('SIP dialer is still connecting, please try again in a moment.', 'error');
      return;
    }

    setDialerVisible(true);
    setDialerMinimized(false);
    setCurrentNumber(number);
    setIsMuted(false);

    try {
      // Remove +, spaces, and any other non-numeric characters before dialing
      // Keep the full number including country code for proper SIP routing
      let cleanNumber = String(number).replace(/\D/g, '');
      // Remove a leading 0 (trunk prefix) only if it's not already prefixed with a country code
      if (cleanNumber.startsWith('0') && cleanNumber.length <= 11) {
        cleanNumber = cleanNumber.slice(1);
      }
      const target = UserAgent.makeURI(`sip:${cleanNumber}@${callingConfig?.calling_asterisk_server || 'kenyavoice.rpdigitalphone.com'}`);
      
      const inviter = new Inviter(device, target, {
        sessionDescriptionHandlerOptions: {
          constraints: { audio: true, video: false },
          peerConnectionOptions: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
              { urls: 'stun:stun2.l.google.com:19302' }
            ]
          }
        }
      });

      // Crucial: Bind media handling as soon as the session description handler is created
      inviter.delegate = {
        onSessionDescriptionHandler: (sdh) => {
          setupRemoteMedia(sdh);
        }
      };

      inviter.stateChange.addListener((state) => {
        switch (state) {
          case SessionState.Establishing:
            setCallState('ringing');
            startRingback(); // 🔔 Ringback tone for sales person
            break;
          case SessionState.Established:
            setCallState('connected');
            stopRingback(); // 🔇 Stop ringback when remote answers
            startTimer();
            // Force-attach audio in case 'track' event fired before our listener
            try {
              const sdh = inviter.sessionDescriptionHandler;
              if (sdh?._crm_tryPlay) setTimeout(() => sdh._crm_tryPlay(), 150);
            } catch(e) { console.warn('Audio attach fallback error:', e); }
            break;
          case SessionState.Terminated:
            setCallState('idle');
            setActiveCall(null);
            stopRingback();
            stopTimer();
            setDialerVisible(false);
            break;
        }
      });

      await inviter.invite();
      setActiveCall(inviter);
      
      // Log call initiation to CRM call_logs via cloudtelephony webhook is handled server-side.
      // Local optimistic log for UI tracking only.
      console.log('[CRM] Call initiated:', { to: cleanNumber, sourceType, sourceId, userId: user.userId || user.user_id || user.id });

    } catch (e) {
      console.error('Error making call', e);
      stopRingback();
      showToast('Error initiating call: ' + (e.message || String(e)), 'error');
      setCallState('idle');
    }
  };

  const hangUp = () => {
    if (activeMobileDeviceId && mobileWsRef.current && mobileWsRef.current.readyState === WebSocket.OPEN) {
      mobileWsRef.current.send(JSON.stringify({ type: 'HANGUP', deviceId: activeMobileDeviceId }));
      setActiveMobileDeviceId(null);
    }
    if (activeCall) {
      if (activeCall.state === SessionState.Established) {
        activeCall.bye().catch(e => console.error("Hangup error:", e));
      } else if (activeCall.state === SessionState.Establishing) {
        activeCall.cancel().catch(e => console.error("Cancel error:", e));
      }
    }
    stopRingback();
    setCallState('idle');
    setActiveCall(null);
    stopTimer();
    setDialerVisible(false);
  };

  const acceptCall = () => {
    if (activeMobileDeviceId && mobileWsRef.current && mobileWsRef.current.readyState === WebSocket.OPEN) {
      mobileWsRef.current.send(JSON.stringify({ type: 'ANSWER', deviceId: activeMobileDeviceId }));
      setCallState('connected');
      startTimer();
    }
  };

  const rejectCall = () => {
    if (activeMobileDeviceId && mobileWsRef.current && mobileWsRef.current.readyState === WebSocket.OPEN) {
      mobileWsRef.current.send(JSON.stringify({ type: 'HANGUP', deviceId: activeMobileDeviceId }));
      setActiveMobileDeviceId(null);
    }
    setCallState('idle');
    stopTimer();
    setDialerVisible(false);
  };

  const toggleMute = () => {
    if (activeMobileDeviceId && mobileWsRef.current && mobileWsRef.current.readyState === WebSocket.OPEN) {
      const nextMuted = !isMuted;
      mobileWsRef.current.send(JSON.stringify({ type: 'MUTE', deviceId: activeMobileDeviceId, muted: nextMuted }));
      setIsMuted(nextMuted);
      return;
    }
    if (activeCall) {
      const pc = activeCall.sessionDescriptionHandler.peerConnection;
      if (pc) {
        pc.getSenders().forEach((sender) => {
          if (sender.track && sender.track.kind === 'audio') {
            sender.track.enabled = isMuted; // Toggle: if muted(true), we set enabled=true
          }
        });
      }
      setIsMuted(!isMuted);
    }
  };

  const startTimer = () => {
    setCallDuration(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
  
  const setDeviceDivertConfig = (deviceId, config) => {
    if (!mobileWsRef.current || mobileWsRef.current.readyState !== WebSocket.OPEN) {
      showToast('Mobile Bridge is not connected', 'error');
      return;
    }
    mobileWsRef.current.send(
      JSON.stringify({
        type: 'SET_DIVERT_CONFIG',
        deviceId,
        ...config,
      })
    );
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <CallingContext.Provider value={{
      device,
      activeCall,
      callState,
      dialerVisible,
      dialerMinimized,
      currentNumber,
      currentCallerName,
      callDuration: formatTime(callDuration),
      isMuted,
      sipStatus,
      mobileBridgeUrl,
      setMobileBridgeUrl,
      mobileWsStatus,
      mobileDevices,
      poolDevices,
      setDeviceDivertConfig,
      selectedMobileSim,
      setSelectedMobileSim,
      mobileModalOpen,
      setMobileModalOpen,
      lastPairedDevice,
      makeMobileCall,
      mobileBridgeEnabled,
      virtualCallingEnabled,
      summaryModalData,
      setSummaryModalData,
      setDialerVisible,
      setDialerMinimized,
      setCurrentNumber,
      setCallState,
      makeCall,
      hangUp,
      toggleMute,
      acceptCall,
      rejectCall
    }}>
      {/* Must NOT be display:none — browsers block autoplay on hidden elements. Zero-size is the correct approach. */}
      <audio ref={remoteAudioRef} autoPlay playsInline style={{ position: 'fixed', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }} />
      {children}
    </CallingContext.Provider>
  );
}
