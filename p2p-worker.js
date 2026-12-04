// Dedicated headless OpenRBX 2007 NetworkServer Web Worker for WASMBLOX2007 P2P multiplayer.
// Runs the authoritative 30 Hz physics, Lua, and RakNet 3.0 replication server at virtual IP 10.0.0.1:53640.
"use strict";

importScripts("openrbx.js", "scenes.js", "avatar.js");

var M = null;
var api = {};
var scratchPtr = 0;
var stepTimer = 0;
var lastPlayerCount = -1;
var lastStatSent = 0;
var serverIp = "10.0.0.1";
var serverPort = 53640;
var maxPlayers = 12;
var avatarsByUserId = {};

function post(msg, transfer) {
  if (transfer && transfer.length) self.postMessage(msg, transfer);
  else self.postMessage(msg);
}

function putFile(FS, root, parts, bytes) {
  var dir = root;
  for (var i = 0; i < parts.length - 1; i++) {
    var seg = parts[i], hit = null;
    try {
      var entries = FS.readdir(dir);
      for (var j = 0; j < entries.length; j++) {
        var n = entries[j];
        if (n !== "." && n !== ".." && n.toLowerCase() === seg.toLowerCase()) { hit = n; break; }
      }
    } catch (e) {}
    dir = dir + "/" + (hit || seg);
    if (!hit) FS.mkdir(dir);
  }
  var name = parts[parts.length - 1];
  try {
    var existing = FS.readdir(dir);
    for (var k = 0; k < existing.length; k++) {
      var en = existing[k];
      if (en !== "." && en !== ".." && en.toLowerCase() === name.toLowerCase() && en !== name) {
        FS.unlink(dir + "/" + en);
      }
    }
  } catch (e) {}
  FS.writeFile(dir + "/" + name, bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
}

function ensureSpawnAndServerLua(port, cap) {
  return [
    "local ws = game:GetService('Workspace')",
    "local players = game:GetService('Players')",
    "local ns = game:GetService('NetworkServer')",
    "local rs = game:GetService('RunService')",
    "players.MaxPlayers = " + (Number(cap) || 12),
    "",
    "-- Ensure a SpawnLocation exists so built-in scenes spawn players cleanly",
    "local hasSpawn = false",
    "local function scanSpawn(p)",
    "  for _, c in ipairs(p:GetChildren()) do",
    "    if c.className == 'SpawnLocation' then hasSpawn = true return end",
    "    if #c:GetChildren() > 0 then scanSpawn(c) if hasSpawn then return end end",
    "  end",
    "end",
    "scanSpawn(ws)",
    "if not hasSpawn then",
    "  local sp = Instance.new('SpawnLocation')",
    "  sp.Name = 'SpawnLocation'",
    "  sp.Size = Vector3.new(12, 1.2, 12)",
    "  sp.Position = Vector3.new(0, 1.2, 26)",
    "  sp.BrickColor = BrickColor.new('Medium stone grey')",
    "  sp.Anchored = true",
    "  sp.Parent = ws",
    "end",
    "",
    "_G._PlayerAvatarFns = _G._PlayerAvatarFns or {}",
    "local torsoPalette = { 23, 21, 28, 24, 104, 106, 107, 101 }",
    "local function hookPlayer(plr)",
    "  if not plr or plr.className ~= 'Player' then return end",
    "  local function setupChar(ch)",
    "    if not ch then return end",
    "    coroutine.resume(coroutine.create(function()",
    "      wait(0.03)",
    "      if plr.Character ~= ch then return end",
    "      local fn = _G._PlayerAvatarFns and _G._PlayerAvatarFns[plr.userId]",
    "      if fn then",
    "        fn(ch)",
    "      elseif plr.Neutral then",
    "        local torso = ch:FindFirstChild('Torso')",
    "        if torso and torso.BrickColor == BrickColor.new(23) then",
    "          local idx = (math.abs(plr.userId) % #torsoPalette) + 1",
    "          torso.BrickColor = BrickColor.new(torsoPalette[idx])",
    "        end",
    "      end",
    "    end))",
    "    local hum = ch:FindFirstChild('Humanoid')",
    "    if hum then",
    "      hum.Died:connect(function()",
    "        local deadChar = ch",
    "        wait(5.5)",
    "        if plr.Parent == players and plr.Character == deadChar then",
    "          plr:LoadCharacter()",
    "        end",
    "      end)",
    "    end",
    "  end",
    "  plr.Changed:connect(function(prop)",
    "    if prop == 'Character' and plr.Character then",
    "      setupChar(plr.Character)",
    "    end",
    "  end)",
    "  if plr.Character then setupChar(plr.Character) end",
    "end",
    "",
    "players.ChildAdded:connect(hookPlayer)",
    "for _, p in ipairs(players:GetChildren()) do hookPlayer(p) end",
    "",
    "-- Void-fall recovery loop",
    "coroutine.resume(coroutine.create(function()",
    "  while true do",
    "    wait(0.6)",
    "    for _, p in ipairs(players:GetChildren()) do",
    "      if p.className == 'Player' and p.Character then",
    "        local t = p.Character:FindFirstChild('Torso')",
    "        if t and t.Position.y < -300 then",
    "          p:LoadCharacter()",
    "        end",
    "      end",
    "    end",
    "  end",
    "end))",
    "",
    "ns:Start(" + (Number(port) || 53640) + ", 0)",
    "rs:Run()"
  ].join("\n");
}

function installAvatarInLua(uid, rawAvatar, applyImmediately) {
  var AV = self.OPENRBX_AVATAR;
  if (!AV || !M || !uid) return;
  var clean = AV.sanitizeAvatar(rawAvatar);
  avatarsByUserId[uid] = clean;
  if (clean.tshirt === "custom" && clean.customTshirtId && clean.customTshirtB64) {
    try {
      putFile(M.FS, "/content", ["textures", "avatar", clean.customTshirtId], AV.b64ToBytes(clean.customTshirtB64));
    } catch (e) {}
  }
  var body = AV.buildApplyAvatarLua("targetChar", clean);
  var lua = [
    "_G._PlayerAvatarFns = _G._PlayerAvatarFns or {}",
    "_G._PlayerAvatarFns[" + (uid | 0) + "] = function(targetChar)",
    body,
    "end"
  ];
  if (applyImmediately) {
    lua.push(
      "for _, p in ipairs(game:GetService('Players'):GetChildren()) do",
      "  if p.className == 'Player' and p.userId == " + (uid | 0) + " and p.Character then",
      "    _G._PlayerAvatarFns[" + (uid | 0) + "](p.Character)",
      "  end",
      "end"
    );
  }
  api.lua(lua.join("\n"), "set-avatar-" + (uid | 0));
}

function loadWorldIntoServer(cfg, isReload) {
  if (isReload) {
    api.reset();
    api.setIp(serverIp);
  }
  if (cfg.placeBytes && cfg.placeBytes.byteLength > 0) {
    M.FS.mkdirTree("/place");
    var safe = "/place/" + String(cfg.placeName || "hosted.rbxl").replace(/[^\w.\-]/g, "_");
    M.FS.writeFile(safe, new Uint8Array(cfg.placeBytes));
    var prc = api.place(safe);
    if (prc !== 0) {
      post({ type: "log", cls: "error", text: "[Server] Failed to parse place " + (cfg.placeName || "") });
    }
  } else {
    var S = self.OPENRBX_SCENES;
    var key = (cfg.sceneKey && S && S.scenes[cfg.sceneKey]) ? cfg.sceneKey : (S ? S.defaultScene : "wall");
    if (S && S.scenes[key]) {
      api.lua(S.scenes[key].lua, "server-scene:" + key);
    }
  }
  var brc = api.lua(ensureSpawnAndServerLua(serverPort, maxPlayers), "server-mp-boot");
  if (brc !== 0) {
    throw new Error("Failed to start NetworkServer in worker");
  }
  var uids = Object.keys(avatarsByUserId);
  for (var i = 0; i < uids.length; i++) {
    installAvatarInLua(Number(uids[i]) | 0, avatarsByUserId[uids[i]], false);
  }
  lastPlayerCount = -1;
}

function startStepLoop() {
  if (stepTimer) clearInterval(stepTimer);
  stepTimer = setInterval(function () {
    if (!M) return;
    api.stepHeadless(18);
    var cnt = api.playerCount();
    var now = performance.now();
    if (cnt !== lastPlayerCount || now - lastStatSent > 1000) {
      lastPlayerCount = cnt;
      lastStatSent = now;
      post({ type: "players", count: cnt });
    }
  }, 33);
}

self.onmessage = function (ev) {
  var msg = ev.data;
  if (!msg || !msg.type) return;

  if (msg.type === "pkt") {
    if (!M || !scratchPtr || !msg.data) return;
    var bytes = msg.data instanceof Uint8Array ? msg.data : new Uint8Array(msg.data);
    if (bytes.length === 0 || bytes.length > 16384) return;
    M.HEAPU8.set(bytes, scratchPtr);
    M._rbx_net_push(msg.srcBinAddr >>> 0, msg.srcPort | 0, msg.dstPort | 0, scratchPtr, bytes.length);
    M._rbx_net_poll();
    return;
  }

  if (msg.type === "init") {
    serverIp = msg.ip || "10.0.0.1";
    serverPort = msg.port || 53640;
    maxPlayers = msg.maxPlayers || 12;

    self.createOpenRBX({
      wasmBinary: msg.wasmBinary,
      print: function (s) {
        post({ type: "log", text: "[Server] " + s });
      },
      printErr: function (s) {
        if (!/^(cache:|em\+\+)/.test(s)) post({ type: "log", cls: "warn", text: "[Server] " + s });
      }
    }).then(function (mod) {
      M = mod;
      scratchPtr = M._malloc(16384);
      api.initHeadless = M.cwrap("rbx_init_headless", "number", ["string"]);
      api.reset = M.cwrap("rbx_reset", "number", []);
      api.stepHeadless = M.cwrap("rbx_step_headless", "number", ["number"]);
      api.setIp = M.cwrap("rbx_net_set_ip", null, ["string"]);
      api.poll = M.cwrap("rbx_net_poll", null, []);
      api.dropPeer = M.cwrap("rbx_net_drop_peer", "number", ["string"]);
      api.playerCount = M.cwrap("rbx_get_player_count", "number", []);
      api.lua = M.cwrap("rbx_run_lua", "number", ["string", "string"]);
      api.place = M.cwrap("rbx_load_place", "number", ["string"]);

      M._onNetSend = function (dstBinAddr, srcPort, dstPort, dataView) {
        var copy = new Uint8Array(dataView.length);
        copy.set(dataView);
        post({
          type: "pkt",
          dstBinAddr: dstBinAddr >>> 0,
          srcPort: srcPort | 0,
          dstPort: dstPort | 0,
          data: copy.buffer
        }, [copy.buffer]);
      };
      M._onChat = function (sender, message) {
        post({ type: "chat", sender: sender, message: message });
      };

      M.FS.mkdirTree("/content");
      var files = msg.contentFiles || [];
      for (var i = 0; i < files.length; i++) {
        putFile(M.FS, "/content", files[i].parts, files[i].bytes);
      }

      api.setIp(serverIp);
      var rc = api.initHeadless("/content/");
      if (rc !== 0) throw new Error("Headless engine init failed (" + rc + ")");

      if (msg.hostAvatar) {
        avatarsByUserId[1] = msg.hostAvatar;
      }
      loadWorldIntoServer(msg, false);
      startStepLoop();
      post({ type: "ready", ip: serverIp, port: serverPort });
    }).catch(function (err) {
      post({ type: "error", message: String(err && err.message || err) });
    });
    return;
  }

  if (!M) return;

  if (msg.type === "putAsset") {
    if (msg.path && msg.bytes) {
      putFile(M.FS, "/content", String(msg.path).split("/"), msg.bytes);
    }
    return;
  }

  if (msg.type === "setAvatar") {
    installAvatarInLua(Number(msg.userId) | 0, msg.avatar, !!msg.applyNow);
    return;
  }

  if (msg.type === "dropPeer") {
    api.dropPeer(String(msg.ip || ""));
    var nextCnt = api.playerCount();
    lastPlayerCount = nextCnt;
    post({ type: "players", count: nextCnt });
    return;
  }

  if (msg.type === "lua") {
    api.lua(String(msg.code || ""), String(msg.chunk || "server-console"));
    return;
  }

  if (msg.type === "fireBall") {
    var who = String(msg.playerName || "").replace(/["\\]/g, "");
    var fireLua = [
      "local ws = game:GetService('Workspace')",
      "local ch = ws:FindFirstChild(\"" + who + "\")",
      "local torso = ch and ch:FindFirstChild('Torso')",
      "local pos = Vector3.new(0, 12, 24)",
      "local dir = Vector3.new(0, -0.15, -1).unit",
      "if torso then",
      "  dir = torso.CFrame.lookVector",
      "  pos = torso.Position + dir * 5 + Vector3.new(0, 1.5, 0)",
      "end",
      "local b = Instance.new('Part')",
      "b.Size = Vector3.new(3, 3, 3)",
      "b.Shape = 'Ball'",
      "b.BrickColor = BrickColor.new('Really red')",
      "b.Position = pos",
      "b.Velocity = dir * 85 + Vector3.new(0, 10, 0)",
      "b.Parent = ws"
    ].join("\n");
    api.lua(fireLua, "server-fireball");
    return;
  }

  if (msg.type === "swapScene") {
    var S = self.OPENRBX_SCENES;
    var k = msg.sceneKey;
    if (S && S.scenes[k]) {
      // Swap scene bricks without dropping connected players; respawn players cleanly on the new pad.
      var keepCharsLua = [
        "local ws = game:GetService('Workspace')",
        "local players = game:GetService('Players')",
        "local charSet = {}",
        "for _, p in ipairs(players:GetChildren()) do",
        "  if p.className == 'Player' and p.Character then charSet[p.Character] = true end",
        "end",
        "for _, c in ipairs(ws:GetChildren()) do",
        "  if c.className ~= 'Camera' and not charSet[c] then c:Remove() end",
        "end"
      ].join("\n");
      api.lua(keepCharsLua, "clear-nonchars");
      // Run scene body without its clearWorld() wipe so characters stay valid, then respawn everyone!
      var rawScene = S.scenes[k].lua.replace("clearWorld()", "-- keep characters");
      api.lua(rawScene, "swap-scene:" + k);
      api.lua([
        "local ws = game:GetService('Workspace')",
        "local sp = Instance.new('SpawnLocation')",
        "sp.Size = Vector3.new(12, 1.2, 12)",
        "sp.Position = Vector3.new(0, 1.2, 26)",
        "sp.BrickColor = BrickColor.new('Medium stone grey')",
        "sp.Anchored = true",
        "sp.Parent = ws",
        "for _, p in ipairs(game:GetService('Players'):GetChildren()) do",
        "  if p.className == 'Player' then p:LoadCharacter() end",
        "end"
      ].join("\n"), "respawn-all");
    }
    return;
  }

  if (msg.type === "reloadPlace") {
    try {
      loadWorldIntoServer(msg, true);
      post({ type: "reloaded" });
    } catch (e) {
      post({ type: "error", message: String(e && e.message || e) });
    }
    return;
  }

  if (msg.type === "shutdown") {
    if (stepTimer) { clearInterval(stepTimer); stepTimer = 0; }
    try { api.reset(); } catch (e) {}
    self.close();
  }
};
