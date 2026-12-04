// Peer-to-Peer (WebRTC RTCDataChannel + MQTT-over-WSS / BroadcastChannel / Manual SDP) networking
// layer for WASMBLOX2007. Tunnels authentic OpenRBX 2007 RakNet 3.0 UDP packets over WebRTC in a
// Host-Authoritative Star Topology (Server Worker = 10.0.0.1:53640, Host Client = 10.0.0.2,
// Joiner Clients = 10.0.0.3..10.0.0.30).
(function (root) {
  "use strict";

  var SERVER_IP = "10.0.0.1";
  var HOST_CLIENT_IP = "10.0.0.2";
  var SERVER_PORT = 53640;

  var PUBLIC_MQTT_BROKERS = [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://test.mosquitto.org:8081"
  ];

  var RTC_CONFIG = {
    iceServers: [
      { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
      { urls: "stun:stun.cloudflare.com:3478" }
    ]
  };

  function ipv4ToBin(ip) {
    var p = String(ip).split(".");
    if (p.length !== 4) return 0;
    return ((Number(p[0]) & 255) | ((Number(p[1]) & 255) << 8) | ((Number(p[2]) & 255) << 16) | ((Number(p[3]) & 255) << 24)) >>> 0;
  }

  function binToIpv4(u) {
    u = u >>> 0;
    return (u & 255) + "." + ((u >>> 8) & 255) + "." + ((u >>> 16) & 255) + "." + ((u >>> 24) & 255);
  }

  var SERVER_BIN_ADDR = ipv4ToBin(SERVER_IP);
  var HOST_CLIENT_BIN_ADDR = ipv4ToBin(HOST_CLIENT_IP);

  function randomCode(len, alphabet) {
    var chars = alphabet || "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var arr = new Uint8Array(len);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(arr);
    else for (var i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    var out = "";
    for (var j = 0; j < len; j++) out += chars[arr[j] % chars.length];
    return out;
  }

  function sanitizePlayerName(raw) {
    var s = String(raw || "").replace(/[^\w \-]/g, "").trim().slice(0, 20);
    return s || ("Player" + randomCode(3, "123456789"));
  }

  function encodeBase64Url(obj) {
    var json = JSON.stringify(obj);
    var utf8 = new TextEncoder().encode(json);
    var bin = "";
    for (var i = 0; i < utf8.length; i++) bin += String.fromCharCode(utf8[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeBase64Url(token) {
    var clean = String(token || "").trim().replace(/-/g, "+").replace(/_/g, "/");
    while (clean.length % 4) clean += "=";
    var bin = atob(clean);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  /* ---------- Minimal zero-dependency MQTT 3.1.1 over WSS + BroadcastChannel signaling bus ---------- */
  function encodeVarLen(n) {
    var out = [];
    do {
      var d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 0x80;
      out.push(d);
    } while (n > 0);
    return out;
  }

  function mqttStr(s) {
    var b = new TextEncoder().encode(s);
    var out = new Uint8Array(2 + b.length);
    out[0] = (b.length >> 8) & 255;
    out[1] = b.length & 255;
    out.set(b, 2);
    return out;
  }

  function buildMqttPacket(typeFlags, bodyChunks) {
    var len = 0;
    for (var i = 0; i < bodyChunks.length; i++) len += bodyChunks[i].length;
    var vl = encodeVarLen(len);
    var pkt = new Uint8Array(1 + vl.length + len);
    pkt[0] = typeFlags;
    for (var j = 0; j < vl.length; j++) pkt[1 + j] = vl[j];
    var off = 1 + vl.length;
    for (var k = 0; k < bodyChunks.length; k++) {
      pkt.set(bodyChunks[k], off);
      off += bodyChunks[k].length;
    }
    return pkt;
  }

  function createSignalingBus(roomCode, onMessage, onBrokerState) {
    var closed = false;
    var topic = "wasmblox2007/v1/room/" + String(roomCode).toUpperCase();
    var seen = new Set();
    var sockets = [];
    var bc = null;
    var readyResolved = false;
    var readyResolve = null;
    var readyPromise = new Promise(function (resolve) { readyResolve = resolve; });

    function notifyBrokerState() {
      var connectedCount = sockets.filter(function (s) { return s.subscribed; }).length;
      if (onBrokerState) onBrokerState(connectedCount, PUBLIC_MQTT_BROKERS.length, !!bc);
      if (!readyResolved && (connectedCount > 0)) {
        readyResolved = true;
        readyResolve(true);
      }
    }

    function dispatch(rawObj) {
      if (closed || !rawObj || typeof rawObj !== "object" || !rawObj.id) return;
      if (seen.has(rawObj.id)) return;
      seen.add(rawObj.id);
      if (seen.size > 600) {
        var first = seen.values().next().value;
        seen.delete(first);
      }
      try { onMessage(rawObj); } catch (e) { console.warn("[P2P signal]", e); }
    }

    // Tier 1: Instant local BroadcastChannel across tabs/windows on the same device.
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel("wasmblox2007-room-" + String(roomCode).toUpperCase());
        bc.onmessage = function (ev) { dispatch(ev.data); };
      } catch (e) { bc = null; }
    }

    // Tier 2: Triple-redundant public MQTT 3.1.1 over WSS brokers for cross-device / internet play.
    function connectBroker(url) {
      if (closed || typeof WebSocket === "undefined") return;
      var entry = { url: url, ws: null, subscribed: false, pingTimer: 0, retryTimer: 0, rxBuf: new Uint8Array(0) };
      sockets.push(entry);

      function openSocket() {
        if (closed) return;
        var ws;
        try { ws = new WebSocket(url, "mqtt"); } catch (e) { scheduleRetry(); return; }
        ws.binaryType = "arraybuffer";
        entry.ws = ws;
        entry.subscribed = false;
        entry.rxBuf = new Uint8Array(0);

        ws.onopen = function () {
          if (closed) { try { ws.close(); } catch (e) {} return; }
          var cid = "wb07_" + randomCode(10, "abcdefghjkmnpqrstuvwxyz23456789");
          var vh = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x2d]);
          ws.send(buildMqttPacket(0x10, [vh, mqttStr(cid)]));
          entry.pingTimer = setInterval(function () {
            if (ws.readyState === 1) {
              try { ws.send(new Uint8Array([0xc0, 0x00])); } catch (e) {}
            }
          }, 25000);
        };

        ws.onmessage = function (ev) {
          if (closed || !(ev.data instanceof ArrayBuffer)) return;
          var chunk = new Uint8Array(ev.data);
          var merged = new Uint8Array(entry.rxBuf.length + chunk.length);
          merged.set(entry.rxBuf, 0);
          merged.set(chunk, entry.rxBuf.length);
          var pos = 0;

          while (pos + 2 <= merged.length) {
            var b0 = merged[pos];
            var mul = 1, remLen = 0, idx = pos + 1, okLen = false;
            while (idx < merged.length) {
              var enc = merged[idx++];
              remLen += (enc & 0x7f) * mul;
              if ((enc & 0x80) === 0) { okLen = true; break; }
              mul *= 128;
              if (mul > 2097152) { try { ws.close(); } catch (e) {} return; }
            }
            if (!okLen || idx + remLen > merged.length) break;
            var pktType = b0 & 0xf0;
            var body = merged.subarray(idx, idx + remLen);
            pos = idx + remLen;

            if (pktType === 0x20) {
              // CONNACK -> SUBSCRIBE to room topic (QoS 0)
              ws.send(buildMqttPacket(0x82, [new Uint8Array([0x00, 0x01]), mqttStr(topic), new Uint8Array([0x00])]));
            } else if (pktType === 0x90) {
              // SUBACK
              entry.subscribed = true;
              notifyBrokerState();
            } else if (pktType === 0x30 && body.length >= 2) {
              // PUBLISH
              var tLen = (body[0] << 8) | body[1];
              var qos = (b0 >> 1) & 0x03;
              var payOff = 2 + tLen + (qos > 0 ? 2 : 0);
              if (payOff <= body.length) {
                try {
                  var txt = new TextDecoder().decode(body.subarray(payOff));
                  dispatch(JSON.parse(txt));
                } catch (e) {}
              }
            }
          }
          entry.rxBuf = pos > 0 ? merged.slice(pos) : merged;
        };

        function cleanupWs() {
          if (entry.pingTimer) { clearInterval(entry.pingTimer); entry.pingTimer = 0; }
          if (entry.subscribed) {
            entry.subscribed = false;
            notifyBrokerState();
          }
        }

        ws.onerror = function () {};
        ws.onclose = function () {
          cleanupWs();
          scheduleRetry();
        };
      }

      function scheduleRetry() {
        if (closed || entry.retryTimer) return;
        entry.retryTimer = setTimeout(function () {
          entry.retryTimer = 0;
          openSocket();
        }, 3000);
      }

      openSocket();
    }

    PUBLIC_MQTT_BROKERS.forEach(connectBroker);
    // Resolve readyPromise after 1200 ms even if only BroadcastChannel is reachable (e.g. offline local tabs).
    setTimeout(function () {
      if (!readyResolved) {
        readyResolved = true;
        readyResolve(false);
      }
    }, 1200);
    notifyBrokerState();

    return {
      waitReady: function () { return readyPromise; },
      publish: function (payloadObj) {
        if (closed) return;
        var msg = Object.assign({ id: randomCode(12, "abcdefghjkmnpqrstuvwxyz23456789") }, payloadObj);
        seen.add(msg.id);
        if (bc) {
          try { bc.postMessage(msg); } catch (e) {}
        }
        var payloadBytes = new TextEncoder().encode(JSON.stringify(msg));
        var mqttPkt = buildMqttPacket(0x30, [mqttStr(topic), payloadBytes]);
        for (var i = 0; i < sockets.length; i++) {
          var s = sockets[i];
          if (s.ws && s.ws.readyState === 1) {
            try { s.ws.send(mqttPkt); } catch (e) {}
          }
        }
      },
      close: function () {
        closed = true;
        if (bc) { try { bc.close(); } catch (e) {} bc = null; }
        for (var i = 0; i < sockets.length; i++) {
          var s = sockets[i];
          if (s.pingTimer) clearInterval(s.pingTimer);
          if (s.retryTimer) clearTimeout(s.retryTimer);
          if (s.ws) { try { s.ws.close(); } catch (e) {} }
        }
        sockets.length = 0;
      }
    };
  }

  /* ---------- Frame packing for RTCDataChannel id=0 ('raknet') ---------- */
  function packDatagram(srcPort, dstPort, payloadView) {
    var out = new Uint8Array(4 + payloadView.length);
    out[0] = srcPort & 255;
    out[1] = (srcPort >>> 8) & 255;
    out[2] = dstPort & 255;
    out[3] = (dstPort >>> 8) & 255;
    out.set(payloadView, 4);
    return out;
  }

  function waitIceGathering(pc, timeoutMs) {
    if (pc.iceGatheringState === "complete") return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(t);
        pc.removeEventListener("icegatheringstatechange", check);
        resolve();
      }
      function check() {
        if (pc.iceGatheringState === "complete") finish();
      }
      var t = setTimeout(finish, timeoutMs || 850);
      pc.addEventListener("icegatheringstatechange", check);
    });
  }

  function buildClientJoinLua(playerName, userId) {
    var safeName = sanitizePlayerName(playerName).replace(/["\\]/g, "");
    var uid = Math.max(1, Number(userId) | 0);
    return [
      "local players = game:GetService('Players')",
      "local client = game:GetService('NetworkClient')",
      "local lp = players:CreateLocalPlayer(" + uid + ")",
      "lp.Name = \"" + safeName + "\"",
      "lp:SetSuperSafeChat(false)",
      "client.ConnectionAccepted:connect(function(url, replicator)",
      "  local marker = replicator:SendMarker()",
      "  marker.Received:connect(function()",
      "    wait(0.1)",
      "    replicator:RequestCharacter()",
      "  end)",
      "end)",
      "client:Connect('" + SERVER_IP + "', " + SERVER_PORT + ", 0, 20)"
    ].join("\n");
  }

  /* ---------- Main P2P Session Controller ---------- */
  function createController(hooks) {
    // hooks: { getModule(), getApi(), getWasmBytes(), collectContentFiles(), getWorldDescriptor(),
    //          onStateChange(st), onLog(text, cls), onChat(sender, msg) }
    var state = {
      mode: "none",          // "none" | "host" | "client"
      phase: "idle",         // "idle" | "starting" | "hosting" | "connecting" | "connected" | "error"
      roomCode: "",
      playerName: sanitizePlayerName(hooks.initialName || ""),
      localIp: "",
      localUserId: 0,
      worldName: "",
      playerCount: 0,
      brokersReady: 0,
      brokersTotal: PUBLIC_MQTT_BROKERS.length,
      localBusReady: false,
      peers: [],             // [{ id, name, ip, state, rttMs }]
      error: ""
    };

    var worker = null;
    var signalBus = null;
    var clientScratchPtr = 0;
    var hostPeerId = "";
    var localPeerId = "";
    var nextHostOctet = 3;
    var nextUserId = 2;
    var hostPeers = new Map();       // peerId -> peerEntry
    var hostPeersByBin = new Map();  // binAddr -> peerEntry
    var joinerConn = null;           // { pc, raknetDc, ctrlDc, retryTimer, pingTimer, pendingIce }
    var pendingJoinAuto = null;
    var customAssets = new Map();    // relPath -> base64 PNG
    var localAvatar = hooks.getAvatar ? hooks.getAvatar() : null;

    function registerHostCustomAsset(av, excludePeerId) {
      if (!av || av.tshirt !== "custom" || !av.customTshirtId || !av.customTshirtB64) return false;
      if (av.customTshirtB64.length > 65536) return false;
      var relPath = "textures/avatar/" + String(av.customTshirtId).replace(/[^a-zA-Z0-9_.\-]/g, "");
      customAssets.set(relPath, av.customTshirtB64);
      if (hooks.onCustomAsset) hooks.onCustomAsset(relPath, av.customTshirtB64);
      var msgStr = JSON.stringify({ t: "customAsset", path: relPath, b64: av.customTshirtB64 });
      hostPeers.forEach(function (p) {
        if (p.id !== excludePeerId && p.ctrlDc && p.ctrlDc.readyState === "open") {
          try { p.ctrlDc.send(msgStr); } catch (e) {}
        }
      });
      return true;
    }

    function emitState() {
      state.peers = [];
      if (state.mode === "host") {
        hostPeers.forEach(function (p) {
          state.peers.push({ id: p.id, name: p.name, ip: p.ip, state: p.state, rttMs: p.rttMs });
        });
      } else if (state.mode === "client" && joinerConn) {
        state.peers.push({
          id: "host",
          name: joinerConn.hostName || "Host",
          ip: SERVER_IP,
          state: joinerConn.state,
          rttMs: joinerConn.rttMs
        });
      }
      if (hooks.onStateChange) hooks.onStateChange(Object.assign({}, state));
    }

    function ensureClientBridge() {
      var M = hooks.getModule();
      if (!M) throw new Error("Start the engine first.");
      if (!clientScratchPtr) clientScratchPtr = M._malloc(16384);
      M._onChat = function (sender, message) {
        if (hooks.onChat) hooks.onChat(sender, message);
      };
      return M;
    }

    function pushToForegroundClient(srcBinAddr, srcPort, dstPort, bytes) {
      var M = hooks.getModule();
      if (!M || !clientScratchPtr || !bytes || bytes.length === 0 || bytes.length > 16384) return;
      M.HEAPU8.set(bytes, clientScratchPtr);
      M._rbx_net_push(srcBinAddr >>> 0, srcPort | 0, dstPort | 0, clientScratchPtr, bytes.length);
      M._rbx_net_poll();
    }

    function connectForegroundClient(ip, userId, playerName) {
      var M = ensureClientBridge();
      var api = hooks.getApi();
      api.reset();
      api.setIp(ip);
      state.localIp = ip;
      state.localUserId = userId;
      var rc = api.lua(buildClientJoinLua(playerName, userId), "p2p-join");
      if (rc !== 0) throw new Error("Client join script failed (" + rc + ")");
    }

    function allocatePeerSlot() {
      var usedIps = new Set();
      hostPeers.forEach(function (p) { usedIps.add(p.ip); });
      for (var oct = 3; oct <= 250; oct++) {
        var cand = "10.0.0." + oct;
        if (!usedIps.has(cand)) {
          return { ip: cand, binAddr: ipv4ToBin(cand), userId: nextUserId++ };
        }
      }
      var fallback = "10.0.1." + ((nextHostOctet++) & 255);
      return { ip: fallback, binAddr: ipv4ToBin(fallback), userId: nextUserId++ };
    }

    function removeHostPeer(peerId, reason) {
      var p = hostPeers.get(peerId);
      if (!p) return;
      hostPeers.delete(peerId);
      hostPeersByBin.delete(p.binAddr);
      if (p.pingTimer) clearInterval(p.pingTimer);
      try { if (p.raknetDc) p.raknetDc.close(); } catch (e) {}
      try { if (p.ctrlDc) p.ctrlDc.close(); } catch (e) {}
      try { if (p.pc) p.pc.close(); } catch (e) {}
      if (worker) worker.postMessage({ type: "dropPeer", ip: p.ip });
      hooks.onLog("Peer " + p.name + " (" + p.ip + ") disconnected" + (reason ? ": " + reason : "") + ".", "info");
      emitState();
    }

    function createHostPeerSession(peerId, peerName, remoteOfferSdp, isManual) {
      if (hostPeers.has(peerId)) {
        var existing = hostPeers.get(peerId);
        if (existing.answerSdp && signalBus && !isManual) {
          signalBus.publish({
            kind: "welcome-answer",
            room: state.roomCode,
            from: hostPeerId,
            to: peerId,
            assignedIp: existing.ip,
            assignedUserId: existing.userId,
            hostName: state.playerName,
            worldName: state.worldName,
            sdp: existing.answerSdp
          });
          return Promise.resolve(existing);
        }
        removeHostPeer(peerId, "reconnecting");
      }

      var slot = allocatePeerSlot();
      var pc = new RTCPeerConnection(RTC_CONFIG);
      var raknetDc = pc.createDataChannel("raknet", { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
      var ctrlDc = pc.createDataChannel("ctrl", { negotiated: true, id: 1, ordered: true });
      raknetDc.binaryType = "arraybuffer";

      var entry = {
        id: peerId,
        name: sanitizePlayerName(peerName),
        ip: slot.ip,
        binAddr: slot.binAddr,
        userId: slot.userId,
        pc: pc,
        raknetDc: raknetDc,
        ctrlDc: ctrlDc,
        state: "connecting",
        rttMs: null,
        pingTimer: 0,
        pendingIce: [],
        remoteDescSet: false,
        answerSdp: null
      };
      hostPeers.set(peerId, entry);
      hostPeersByBin.set(entry.binAddr, entry);
      emitState();

      pc.onicecandidate = function (ev) {
        if (!ev.candidate || isManual || !signalBus) return;
        signalBus.publish({
          kind: "ice",
          room: state.roomCode,
          from: hostPeerId,
          to: peerId,
          candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
        });
      };

      function checkDead() {
        var cs = pc.connectionState || pc.iceConnectionState;
        if (cs === "failed" || cs === "closed" || cs === "disconnected") {
          if (cs === "disconnected") {
            setTimeout(function () {
              var nowCs = pc.connectionState || pc.iceConnectionState;
              if (hostPeers.get(peerId) === entry && (nowCs === "disconnected" || nowCs === "failed" || nowCs === "closed")) {
                removeHostPeer(peerId, nowCs);
              }
            }, 3500);
          } else {
            removeHostPeer(peerId, cs);
          }
        }
      }
      pc.onconnectionstatechange = checkDead;
      pc.oniceconnectionstatechange = checkDead;

      raknetDc.onopen = function () {
        entry.state = "connected";
        hooks.onLog("Peer " + entry.name + " connected over WebRTC (" + entry.ip + ").", "sys");
        emitState();
      };
      raknetDc.onclose = function () {
        if (hostPeers.get(peerId) === entry) removeHostPeer(peerId, "channel closed");
      };
      raknetDc.onmessage = function (ev) {
        if (!worker || !(ev.data instanceof ArrayBuffer) || ev.data.byteLength < 5) return;
        var view = new Uint8Array(ev.data);
        var srcPort = view[0] | (view[1] << 8);
        var dstPort = view[2] | (view[3] << 8);
        var payload = view.slice(4);
        worker.postMessage({
          type: "pkt",
          srcBinAddr: entry.binAddr,
          srcPort: srcPort,
          dstPort: dstPort,
          data: payload.buffer
        }, [payload.buffer]);
      };

      ctrlDc.onopen = function () {
        // Send any already-known custom T-Shirt PNGs to this newly joined peer
        customAssets.forEach(function (b64, relPath) {
          if (ctrlDc.readyState === "open") {
            try { ctrlDc.send(JSON.stringify({ t: "customAsset", path: relPath, b64: b64 })); } catch (e) {}
          }
        });
        entry.pingTimer = setInterval(function () {
          if (ctrlDc.readyState === "open") {
            try { ctrlDc.send(JSON.stringify({ t: "ping", ts: performance.now() })); } catch (e) {}
          }
        }, 2500);
      };
      ctrlDc.onmessage = function (ev) {
        try {
          var m = JSON.parse(ev.data);
          if (m.t === "ping" && ctrlDc.readyState === "open") {
            ctrlDc.send(JSON.stringify({ t: "pong", ts: m.ts }));
          } else if (m.t === "pong" && typeof m.ts === "number") {
            entry.rttMs = Math.max(1, Math.round(performance.now() - m.ts));
            emitState();
          } else if (m.t === "avatar" && m.avatar) {
            var hadCustom = registerHostCustomAsset(m.avatar, peerId);
            if (worker) {
              setTimeout(function () {
                if (worker) {
                  worker.postMessage({
                    type: "setAvatar",
                    userId: entry.userId,
                    avatar: m.avatar,
                    applyNow: true
                  });
                }
              }, hadCustom ? 60 : 0);
            }
          } else if (m.t === "bye") {
            removeHostPeer(peerId, "left room");
          }
        } catch (e) {}
      };

      return pc.setRemoteDescription(remoteOfferSdp).then(function () {
        entry.remoteDescSet = true;
        var queued = entry.pendingIce.splice(0);
        return Promise.all(queued.map(function (c) { return pc.addIceCandidate(c).catch(function () {}); }));
      }).then(function () {
        return pc.createAnswer();
      }).then(function (answer) {
        return pc.setLocalDescription(answer);
      }).then(function () {
        return waitIceGathering(pc, isManual ? 1800 : 650);
      }).then(function () {
        entry.answerSdp = { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
        if (signalBus && !isManual) {
          signalBus.publish({
            kind: "welcome-answer",
            room: state.roomCode,
            from: hostPeerId,
            to: peerId,
            assignedIp: entry.ip,
            assignedUserId: entry.userId,
            hostName: state.playerName,
            worldName: state.worldName,
            sdp: entry.answerSdp
          });
        }
        return entry;
      }).catch(function (err) {
        removeHostPeer(peerId, String(err && err.message || err));
        throw err;
      });
    }

    function sendLeaveNotices() {
      if (state.mode === "host") {
        hostPeers.forEach(function (p) {
          if (p.ctrlDc && p.ctrlDc.readyState === "open") {
            try { p.ctrlDc.send(JSON.stringify({ t: "host-closed" })); } catch (e) {}
          }
        });
        if (signalBus && state.roomCode) {
          try { signalBus.publish({ kind: "host-closed", room: state.roomCode, from: hostPeerId }); } catch (e) {}
        }
      } else if (state.mode === "client") {
        if (joinerConn && joinerConn.ctrlDc && joinerConn.ctrlDc.readyState === "open") {
          try { joinerConn.ctrlDc.send(JSON.stringify({ t: "bye" })); } catch (e) {}
        }
        if (signalBus && state.roomCode && localPeerId) {
          try { signalBus.publish({ kind: "bye", room: state.roomCode, from: localPeerId }); } catch (e) {}
        }
      }
    }

    if (typeof root.addEventListener === "function") {
      root.addEventListener("pagehide", sendLeaveNotices);
      root.addEventListener("beforeunload", sendLeaveNotices);
    }

    function shutdownInternal(silent) {
      if (pendingJoinAuto) { clearTimeout(pendingJoinAuto); pendingJoinAuto = null; }
      sendLeaveNotices();

      var busToClose = signalBus;
      signalBus = null;
      if (busToClose) {
        setTimeout(function () { try { busToClose.close(); } catch (e) {} }, 80);
      }

      hostPeers.forEach(function (p) {
        if (p.pingTimer) clearInterval(p.pingTimer);
        setTimeout(function () {
          try { if (p.raknetDc) p.raknetDc.close(); } catch (e) {}
          try { if (p.ctrlDc) p.ctrlDc.close(); } catch (e) {}
          try { if (p.pc) p.pc.close(); } catch (e) {}
        }, 60);
      });
      hostPeers.clear();
      hostPeersByBin.clear();

      if (joinerConn) {
        var jc = joinerConn;
        joinerConn = null;
        if (jc.retryTimer) clearInterval(jc.retryTimer);
        if (jc.timeoutTimer) clearTimeout(jc.timeoutTimer);
        if (jc.pingTimer) clearInterval(jc.pingTimer);
        setTimeout(function () {
          try { if (jc.raknetDc) jc.raknetDc.close(); } catch (e) {}
          try { if (jc.ctrlDc) jc.ctrlDc.close(); } catch (e) {}
          try { if (jc.pc) jc.pc.close(); } catch (e) {}
        }, 60);
      }

      if (worker) {
        try { worker.postMessage({ type: "shutdown" }); } catch (e) {}
        setTimeout(function (w) { try { w.terminate(); } catch (e) {} }, 120, worker);
        worker = null;
      }

      var M = hooks.getModule();
      if (M) M._onNetSend = null;

      state.mode = "none";
      state.phase = "idle";
      state.roomCode = "";
      state.localIp = "";
      state.localUserId = 0;
      state.playerCount = 0;
      state.brokersReady = 0;
      state.localBusReady = false;
      state.peers = [];
      state.error = "";
      if (!silent) emitState();
    }

    /* ---------- Public Host Room API ---------- */
    function hostRoom(opts) {
      opts = opts || {};
      shutdownInternal(true);
      ensureClientBridge();

      state.playerName = sanitizePlayerName(opts.playerName || state.playerName);
      state.roomCode = String(opts.roomCode || randomCode(6)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || randomCode(6);
      state.mode = "host";
      state.phase = "starting";
      state.error = "";
      var world = hooks.getWorldDescriptor();
      state.worldName = world.label || "Brick wall";
      hostPeerId = "host_" + randomCode(8, "abcdefghjkmnpqrstuvwxyz23456789");
      nextHostOctet = 3;
      nextUserId = 2;
      emitState();

      return hooks.collectContentFiles().then(function (contentFiles) {
        return new Promise(function (resolve, reject) {
          var w = new Worker("p2p-worker.js");
          worker = w;
          var settled = false;

          w.onmessage = function (ev) {
            var m = ev.data;
            if (!m || !m.type) return;

            if (m.type === "pkt") {
              var bytes = new Uint8Array(m.data);
              var dst = m.dstBinAddr >>> 0;
              if (dst === HOST_CLIENT_BIN_ADDR) {
                pushToForegroundClient(SERVER_BIN_ADDR, m.srcPort, m.dstPort, bytes);
              } else {
                var peer = hostPeersByBin.get(dst);
                if (peer && peer.raknetDc && peer.raknetDc.readyState === "open") {
                  try { peer.raknetDc.send(packDatagram(m.srcPort, m.dstPort, bytes)); } catch (e) {}
                }
              }
              return;
            }

            if (m.type === "players") {
              state.playerCount = m.count;
              emitState();
              return;
            }

            if (m.type === "log") {
              if (hooks.onLog) hooks.onLog(m.text, m.cls || "info");
              return;
            }

            if (m.type === "ready" && !settled) {
              settled = true;
              resolve();
              return;
            }

            if (m.type === "reloaded") {
              // Reconnect Host foreground client and notify all connected WebRTC peers to rejoin!
              connectForegroundClient(HOST_CLIENT_IP, 1, state.playerName);
              hostPeers.forEach(function (peer) {
                if (peer.ctrlDc && peer.ctrlDc.readyState === "open") {
                  try { peer.ctrlDc.send(JSON.stringify({ t: "rejoin", worldName: state.worldName })); } catch (e) {}
                }
              });
              return;
            }

            if (m.type === "error") {
              if (!settled) { settled = true; reject(new Error(m.message)); }
              else hooks.onLog("Server error: " + m.message, "error");
            }
          };

          w.onerror = function (err) {
            var msg = String(err && err.message || "Dedicated Server Worker crashed");
            if (!settled) { settled = true; reject(new Error(msg)); }
            else hooks.onLog(msg, "error");
          };

          localAvatar = hooks.getAvatar ? hooks.getAvatar() : localAvatar;
          customAssets.clear();
          registerHostCustomAsset(localAvatar, "");

          w.postMessage({
            type: "init",
            ip: SERVER_IP,
            port: SERVER_PORT,
            maxPlayers: Number(opts.maxPlayers) || 12,
            wasmBinary: hooks.getWasmBytes(),
            contentFiles: contentFiles,
            sceneKey: world.sceneKey,
            placeName: world.placeName,
            placeBytes: world.placeBytes,
            hostAvatar: localAvatar
          });
        });
      }).then(function () {
        // Wire Host's foreground NetworkClient (10.0.0.2) directly into the Worker!
        var M = ensureClientBridge();
        M._onNetSend = function (dstBinAddr, srcPort, dstPort, dataView) {
          if (!worker) return;
          var copy = new Uint8Array(dataView.length);
          copy.set(dataView);
          worker.postMessage({
            type: "pkt",
            srcBinAddr: HOST_CLIENT_BIN_ADDR,
            srcPort: srcPort | 0,
            dstPort: dstPort | 0,
            data: copy.buffer
          }, [copy.buffer]);
        };
        connectForegroundClient(HOST_CLIENT_IP, 1, state.playerName);

        // Start signaling bus for room code!
        signalBus = createSignalingBus(state.roomCode, function (msg) {
          if (state.mode !== "host") return;
          if (msg.kind === "hello-offer" && msg.from && msg.sdp) {
            createHostPeerSession(msg.from, msg.name || "Guest", msg.sdp, false).catch(function (e) {
              hooks.onLog("Failed handshake with peer: " + String(e && e.message || e), "warn");
            });
          } else if (msg.kind === "ice" && msg.to === hostPeerId && msg.from && msg.candidate) {
            var peer = hostPeers.get(msg.from);
            if (peer) {
              if (peer.remoteDescSet) peer.pc.addIceCandidate(msg.candidate).catch(function () {});
              else peer.pendingIce.push(msg.candidate);
            }
          } else if (msg.kind === "bye" && msg.from) {
            removeHostPeer(msg.from, "left room");
          }
        }, function (readyCount, totalCount, hasBc) {
          state.brokersReady = readyCount;
          state.brokersTotal = totalCount;
          state.localBusReady = hasBc;
          emitState();
        });

        state.phase = "hosting";
        hooks.onLog("Hosting P2P room " + state.roomCode + " on " + state.worldName + " (Server 10.0.0.1:53640).", "sys");
        emitState();
        return state;
      }).catch(function (err) {
        var msg = String(err && err.message || err);
        shutdownInternal(true);
        state.phase = "error";
        state.error = msg;
        emitState();
        throw err;
      });
    }

    /* ---------- Public Join Room API ---------- */
    function joinRoom(opts) {
      opts = opts || {};
      var code = String(opts.roomCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!code) return Promise.reject(new Error("Enter a room code to join."));

      shutdownInternal(true);
      ensureClientBridge();

      state.playerName = sanitizePlayerName(opts.playerName || state.playerName);
      state.roomCode = code;
      state.mode = "client";
      state.phase = "connecting";
      state.error = "";
      localPeerId = "peer_" + randomCode(8, "abcdefghjkmnpqrstuvwxyz23456789");
      emitState();

      return new Promise(function (resolve, reject) {
        var pc = new RTCPeerConnection(RTC_CONFIG);
        var raknetDc = pc.createDataChannel("raknet", { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
        var ctrlDc = pc.createDataChannel("ctrl", { negotiated: true, id: 1, ordered: true });
        raknetDc.binaryType = "arraybuffer";

        var conn = {
          pc: pc,
          raknetDc: raknetDc,
          ctrlDc: ctrlDc,
          hostId: "",
          hostName: "Host",
          assignedIp: "",
          assignedUserId: 2,
          state: "signaling",
          rttMs: null,
          pendingIce: [],
          remoteDescSet: false,
          answered: false,
          connected: false,
          retryTimer: 0,
          timeoutTimer: 0,
          pingTimer: 0
        };
        joinerConn = conn;

        signalBus = createSignalingBus(code, function (msg) {
          if (state.mode !== "client" || joinerConn !== conn) return;
          if (msg.kind === "welcome-answer" && msg.to === localPeerId && msg.sdp && !conn.answered) {
            conn.answered = true;
            conn.hostId = msg.from || "";
            conn.hostName = msg.hostName || "Host";
            conn.assignedIp = msg.assignedIp || "10.0.0.3";
            conn.assignedUserId = msg.assignedUserId || 2;
            state.worldName = msg.worldName || "Hosted Place";
            conn.state = "ice";
            if (conn.retryTimer) { clearInterval(conn.retryTimer); conn.retryTimer = 0; }
            emitState();

            pc.setRemoteDescription(msg.sdp).then(function () {
              conn.remoteDescSet = true;
              var q = conn.pendingIce.splice(0);
              return Promise.all(q.map(function (c) { return pc.addIceCandidate(c).catch(function () {}); }));
            }).catch(function (err) {
              failJoin("WebRTC answer error: " + String(err && err.message || err));
            });
          } else if (msg.kind === "ice" && msg.to === localPeerId && msg.candidate) {
            if (conn.remoteDescSet) pc.addIceCandidate(msg.candidate).catch(function () {});
            else conn.pendingIce.push(msg.candidate);
          } else if (msg.kind === "host-closed" && conn.hostId && msg.from === conn.hostId) {
            failJoin("Host closed the room.");
          }
        }, function (readyCount, totalCount, hasBc) {
          state.brokersReady = readyCount;
          state.brokersTotal = totalCount;
          state.localBusReady = hasBc;
          emitState();
        });

        function failJoin(reason) {
          if (joinerConn !== conn) return;
          var wasConnected = conn.connected;
          shutdownInternal(true);
          state.phase = "error";
          state.error = reason;
          hooks.onLog(reason, "error");
          emitState();
          if (wasConnected) {
            if (hooks.onDisconnectedFromHost) hooks.onDisconnectedFromHost(reason);
          } else {
            reject(new Error(reason));
          }
        }

        pc.onicecandidate = function (ev) {
          if (!ev.candidate || !signalBus) return;
          signalBus.publish({
            kind: "ice",
            room: code,
            from: localPeerId,
            to: conn.hostId || undefined,
            candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
          });
        };

        pc.onconnectionstatechange = function () {
          if (joinerConn !== conn) return;
          var cs = pc.connectionState;
          if (cs === "failed" || cs === "closed") {
            failJoin("Lost P2P connection to host (" + cs + ").");
          }
        };

        raknetDc.onopen = function () {
          if (joinerConn !== conn || conn.connected) return;
          conn.connected = true;
          conn.state = "connected";
          if (conn.retryTimer) { clearInterval(conn.retryTimer); conn.retryTimer = 0; }
          if (conn.timeoutTimer) { clearTimeout(conn.timeoutTimer); conn.timeoutTimer = 0; }

          var M = ensureClientBridge();
          M._onNetSend = function (dstBinAddr, srcPort, dstPort, dataView) {
            if (raknetDc.readyState !== "open") return;
            try { raknetDc.send(packDatagram(srcPort, dstPort, dataView)); } catch (e) {}
          };

          try {
            connectForegroundClient(conn.assignedIp || "10.0.0.3", conn.assignedUserId || 2, state.playerName);
            state.phase = "connected";
            hooks.onLog("Connected to P2P room " + code + " as " + state.playerName + " (" + (conn.assignedIp || "10.0.0.3") + ").", "sys");
            emitState();
            resolve(state);
          } catch (err) {
            failJoin(String(err && err.message || err));
          }
        };

        raknetDc.onclose = function () {
          if (joinerConn === conn && conn.connected) {
            failJoin("Host closed the room.");
          }
        };

        raknetDc.onmessage = function (ev) {
          if (!(ev.data instanceof ArrayBuffer) || ev.data.byteLength < 5) return;
          var view = new Uint8Array(ev.data);
          var srcPort = view[0] | (view[1] << 8);
          var dstPort = view[2] | (view[3] << 8);
          pushToForegroundClient(SERVER_BIN_ADDR, srcPort, dstPort, view.subarray(4));
        };

        ctrlDc.onopen = function () {
          localAvatar = hooks.getAvatar ? hooks.getAvatar() : localAvatar;
          if (localAvatar && ctrlDc.readyState === "open") {
            try { ctrlDc.send(JSON.stringify({ t: "avatar", avatar: localAvatar })); } catch (e) {}
          }
          conn.pingTimer = setInterval(function () {
            if (ctrlDc.readyState === "open") {
              try { ctrlDc.send(JSON.stringify({ t: "ping", ts: performance.now() })); } catch (e) {}
            }
          }, 2500);
        };
        ctrlDc.onmessage = function (ev) {
          try {
            var m = JSON.parse(ev.data);
            if (m.t === "ping" && ctrlDc.readyState === "open") {
              ctrlDc.send(JSON.stringify({ t: "pong", ts: m.ts }));
            } else if (m.t === "pong" && typeof m.ts === "number") {
              conn.rttMs = Math.max(1, Math.round(performance.now() - m.ts));
              emitState();
            } else if (m.t === "customAsset" && m.path && m.b64) {
              if (hooks.onCustomAsset) hooks.onCustomAsset(m.path, m.b64);
            } else if (m.t === "host-closed") {
              failJoin("Host closed the room.");
            } else if (m.t === "rejoin") {
              if (m.worldName) state.worldName = m.worldName;
              hooks.onLog("Host switched map to " + state.worldName + " — rejoining…", "sys");
              setTimeout(function () {
                if (joinerConn === conn && conn.connected) {
                  connectForegroundClient(conn.assignedIp, conn.assignedUserId, state.playerName);
                  emitState();
                }
              }, 120);
            }
          } catch (e) {}
        };

        pc.createOffer().then(function (offer) {
          return pc.setLocalDescription(offer);
        }).then(function () {
          return Promise.all([signalBus.waitReady(), waitIceGathering(pc, 750)]);
        }).then(function () {
          if (joinerConn !== conn || conn.answered) return;
          function sendHello() {
            if (!signalBus || joinerConn !== conn || conn.answered) return;
            signalBus.publish({
              kind: "hello-offer",
              room: code,
              from: localPeerId,
              name: state.playerName,
              sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            });
          }
          sendHello();
          conn.retryTimer = setInterval(sendHello, 2400);
          conn.timeoutTimer = setTimeout(function () {
            if (joinerConn === conn && !conn.connected) {
              failJoin("Timed out finding room " + code + ". Check that the Host tab is open and the code matches (or use Manual Invite Token below).");
            }
          }, 20000);
        }).catch(function (err) {
          failJoin(String(err && err.message || err));
        });
      });
    }

    /* ---------- Manual Serverless Invite Token Fallback ---------- */
    function createManualJoinOffer(playerName) {
      shutdownInternal(true);
      ensureClientBridge();

      state.playerName = sanitizePlayerName(playerName || state.playerName);
      state.roomCode = "MANUAL";
      state.mode = "client";
      state.phase = "connecting";
      state.error = "";
      emitState();

      var pc = new RTCPeerConnection(RTC_CONFIG);
      var raknetDc = pc.createDataChannel("raknet", { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
      var ctrlDc = pc.createDataChannel("ctrl", { negotiated: true, id: 1, ordered: true });
      raknetDc.binaryType = "arraybuffer";

      var conn = {
        pc: pc, raknetDc: raknetDc, ctrlDc: ctrlDc,
        hostName: "Host", assignedIp: "10.0.0.3", assignedUserId: 2,
        state: "awaiting-reply", rttMs: null, pendingIce: [], remoteDescSet: false,
        answered: false, connected: false, retryTimer: 0, timeoutTimer: 0, pingTimer: 0
      };
      joinerConn = conn;

      raknetDc.onopen = function () {
        if (joinerConn !== conn || conn.connected) return;
        conn.connected = true;
        conn.state = "connected";
        var M = ensureClientBridge();
        M._onNetSend = function (dstBinAddr, srcPort, dstPort, dataView) {
          if (raknetDc.readyState === "open") {
            try { raknetDc.send(packDatagram(srcPort, dstPort, dataView)); } catch (e) {}
          }
        };
        connectForegroundClient(conn.assignedIp, conn.assignedUserId, state.playerName);
        state.phase = "connected";
        hooks.onLog("Connected via manual P2P token (" + conn.assignedIp + ").", "sys");
        emitState();
      };
      raknetDc.onmessage = function (ev) {
        if (!(ev.data instanceof ArrayBuffer) || ev.data.byteLength < 5) return;
        var view = new Uint8Array(ev.data);
        pushToForegroundClient(SERVER_BIN_ADDR, view[0] | (view[1] << 8), view[2] | (view[3] << 8), view.subarray(4));
      };
      raknetDc.onclose = function () {
        if (joinerConn === conn && conn.connected) {
          shutdownInternal(true);
          if (hooks.onDisconnectedFromHost) hooks.onDisconnectedFromHost("Host closed the room.");
          emitState();
        }
      };
      ctrlDc.onopen = function () {
        localAvatar = hooks.getAvatar ? hooks.getAvatar() : localAvatar;
        if (localAvatar && ctrlDc.readyState === "open") {
          try { ctrlDc.send(JSON.stringify({ t: "avatar", avatar: localAvatar })); } catch (e) {}
        }
        conn.pingTimer = setInterval(function () {
          if (ctrlDc.readyState === "open") {
            try { ctrlDc.send(JSON.stringify({ t: "ping", ts: performance.now() })); } catch (e) {}
          }
        }, 2500);
      };
      ctrlDc.onmessage = function (ev) {
        try {
          var m = JSON.parse(ev.data);
          if (m.t === "ping" && ctrlDc.readyState === "open") {
            ctrlDc.send(JSON.stringify({ t: "pong", ts: m.ts }));
          } else if (m.t === "pong" && typeof m.ts === "number") {
            conn.rttMs = Math.max(1, Math.round(performance.now() - m.ts));
            emitState();
          } else if (m.t === "customAsset" && m.path && m.b64) {
            if (hooks.onCustomAsset) hooks.onCustomAsset(m.path, m.b64);
          } else if (m.t === "host-closed") {
            if (joinerConn === conn) {
              shutdownInternal(true);
              if (hooks.onDisconnectedFromHost) hooks.onDisconnectedFromHost("Host closed the room.");
              emitState();
            }
          } else if (m.t === "rejoin") {
            if (m.worldName) state.worldName = m.worldName;
            hooks.onLog("Host switched map to " + state.worldName + " — rejoining…", "sys");
            setTimeout(function () {
              if (joinerConn === conn && conn.connected) {
                connectForegroundClient(conn.assignedIp, conn.assignedUserId, state.playerName);
                emitState();
              }
            }, 120);
          }
        } catch (e) {}
      };

      return pc.createOffer().then(function (o) {
        return pc.setLocalDescription(o);
      }).then(function () {
        return waitIceGathering(pc, 1800);
      }).then(function () {
        return encodeBase64Url({
          v: 1,
          t: "o",
          n: state.playerName,
          sdp: pc.localDescription.sdp
        });
      });
    }

    function acceptManualJoinOffer(offerToken) {
      var parsed;
      try { parsed = decodeBase64Url(offerToken); } catch (e) {
        return Promise.reject(new Error("Invalid Join Request token."));
      }
      if (!parsed || parsed.t !== "o" || !parsed.sdp) {
        return Promise.reject(new Error("Token is not a valid Join Request."));
      }
      var ensureHosting = (state.mode === "host" && state.phase === "hosting")
        ? Promise.resolve()
        : hostRoom({ playerName: state.playerName });
      return ensureHosting.then(function () {
        var pid = "manual_" + randomCode(6, "abcdefghjkmnpqrstuvwxyz23456789");
        return createHostPeerSession(pid, parsed.n || "Guest", { type: "offer", sdp: parsed.sdp }, true);
      }).then(function (entry) {
        return encodeBase64Url({
          v: 1,
          t: "a",
          ip: entry.ip,
          uid: entry.userId,
          h: state.playerName,
          w: state.worldName,
          sdp: entry.answerSdp.sdp
        });
      });
    }

    function completeManualJoinAnswer(answerToken) {
      if (state.mode !== "client" || !joinerConn) {
        return Promise.reject(new Error("Generate a Join Request token first."));
      }
      var parsed;
      try { parsed = decodeBase64Url(answerToken); } catch (e) {
        return Promise.reject(new Error("Invalid Host Reply token."));
      }
      if (!parsed || parsed.t !== "a" || !parsed.sdp) {
        return Promise.reject(new Error("Token is not a valid Host Reply."));
      }
      joinerConn.assignedIp = parsed.ip || "10.0.0.3";
      joinerConn.assignedUserId = parsed.uid || 2;
      joinerConn.hostName = parsed.h || "Host";
      state.worldName = parsed.w || "Hosted Place";
      joinerConn.answered = true;
      return joinerConn.pc.setRemoteDescription({ type: "answer", sdp: parsed.sdp }).then(function () {
        joinerConn.remoteDescSet = true;
        emitState();
      });
    }

    return {
      getState: function () { return Object.assign({}, state); },
      setPlayerName: function (name) {
        state.playerName = sanitizePlayerName(name);
        emitState();
        return state.playerName;
      },
      setAvatar: function (av) {
        localAvatar = av;
        if (state.mode === "host" && worker) {
          var hadCustom = registerHostCustomAsset(av, "");
          setTimeout(function () {
            if (worker) {
              worker.postMessage({ type: "setAvatar", userId: 1, avatar: av, applyNow: true });
            }
          }, hadCustom ? 60 : 0);
          return true;
        }
        if (state.mode === "client" && joinerConn && joinerConn.ctrlDc && joinerConn.ctrlDc.readyState === "open") {
          try {
            joinerConn.ctrlDc.send(JSON.stringify({ t: "avatar", avatar: av }));
            return true;
          } catch (e) {}
        }
        return false;
      },
      hostRoom: hostRoom,
      joinRoom: joinRoom,
      disconnect: function () {
        var wasActive = state.mode !== "none";
        shutdownInternal(false);
        return wasActive;
      },
      runServerLua: function (code, chunk) {
        if (state.mode === "host" && worker) {
          worker.postMessage({ type: "lua", code: code, chunk: chunk || "host-lua" });
          return true;
        }
        return false;
      },
      serverFireBall: function () {
        if (state.mode === "host" && worker) {
          worker.postMessage({ type: "fireBall", playerName: state.playerName });
          return true;
        }
        return false;
      },
      serverSwapScene: function (sceneKey, label) {
        if (state.mode === "host" && worker) {
          state.worldName = label || sceneKey;
          worker.postMessage({ type: "swapScene", sceneKey: sceneKey });
          emitState();
          return true;
        }
        return false;
      },
      serverReloadPlace: function (placeName, placeBytes) {
        if (state.mode === "host" && worker) {
          state.worldName = placeName || "Place";
          var copy = new Uint8Array(placeBytes);
          worker.postMessage({ type: "reloadPlace", placeName: placeName, placeBytes: copy.buffer }, [copy.buffer]);
          emitState();
          return true;
        }
        return false;
      },
      tickClientStats: function () {
        if (state.mode === "client" && state.phase === "connected") {
          var api = hooks.getApi();
          if (api && api.playerCount) {
            var c = api.playerCount();
            if (c !== state.playerCount) {
              state.playerCount = c;
              emitState();
            }
          }
        }
      },
      createManualJoinOffer: createManualJoinOffer,
      acceptManualJoinOffer: acceptManualJoinOffer,
      completeManualJoinAnswer: completeManualJoinAnswer,
      sanitizePlayerName: sanitizePlayerName
    };
  }

  root.OPENRBX_P2P = {
    createController: createController,
    ipv4ToBin: ipv4ToBin,
    binToIpv4: binToIpv4,
    sanitizePlayerName: sanitizePlayerName
  };
})(typeof self !== "undefined" ? self : this);
