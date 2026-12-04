// Authentic 2007 Roblox Avatar Editor, 64-BrickColor Palette, Procedural 2007 Faces & T-Shirts,
// 3D Welded Accoutrement/Hat Builder, and Interactive 3D Canvas Turntable Preview for WASMBLOX2007.
// Shared between the browser frontend (index.html) and headless P2P server worker (p2p-worker.js).
(function (root) {
  "use strict";

  var STORAGE_KEY = "openrbx_avatar_v1";

  // Exact 64-color BrickColor table from OpenRBX 2007 BrickColor.cpp
  var BRICK_COLORS = [
    { id: 1, name: "White", rgb: [242, 243, 242] },
    { id: 208, name: "Light stone grey", rgb: [229, 228, 222] },
    { id: 194, name: "Medium stone grey", rgb: [163, 162, 164] },
    { id: 199, name: "Dark stone grey", rgb: [99, 95, 97] },
    { id: 26, name: "Black", rgb: [27, 42, 52] },
    { id: 21, name: "Bright red", rgb: [196, 40, 27] },
    { id: 24, name: "Bright yellow", rgb: [245, 205, 47] },
    { id: 226, name: "Cool yellow", rgb: [253, 234, 140] },
    { id: 23, name: "Bright blue", rgb: [13, 105, 171] },
    { id: 107, name: "Bright bluish green", rgb: [0, 143, 155] },
    { id: 102, name: "Medium blue", rgb: [110, 153, 201] },
    { id: 11, name: "Pastel Blue", rgb: [128, 187, 219] },
    { id: 45, name: "Light blue", rgb: [180, 210, 227] },
    { id: 135, name: "Sand blue", rgb: [116, 134, 156] },
    { id: 106, name: "Bright orange", rgb: [218, 133, 64] },
    { id: 105, name: "Br. yellowish orange", rgb: [226, 155, 63] },
    { id: 141, name: "Earth green", rgb: [39, 70, 44] },
    { id: 28, name: "Dark green", rgb: [40, 127, 70] },
    { id: 37, name: "Bright green", rgb: [75, 151, 74] },
    { id: 119, name: "Br. yellowish green", rgb: [164, 189, 70] },
    { id: 29, name: "Medium green", rgb: [161, 196, 139] },
    { id: 151, name: "Sand green", rgb: [120, 144, 129] },
    { id: 38, name: "Dark orange", rgb: [160, 95, 52] },
    { id: 192, name: "Reddish brown", rgb: [105, 64, 39] },
    { id: 104, name: "Bright violet", rgb: [107, 50, 123] },
    { id: 9, name: "Light reddish violet", rgb: [232, 186, 199] },
    { id: 101, name: "Medium red", rgb: [218, 134, 121] },
    { id: 5, name: "Brick yellow", rgb: [215, 197, 153] },
    { id: 153, name: "Sand red", rgb: [149, 121, 118] },
    { id: 217, name: "Brown", rgb: [124, 92, 69] },
    { id: 18, name: "Nougat", rgb: [204, 142, 104] },
    { id: 125, name: "Light orange", rgb: [234, 184, 145] },
    // Extended 2007 BrickColor set
    { id: 2, name: "Grey", rgb: [161, 165, 162] },
    { id: 3, name: "Light yellow", rgb: [249, 233, 153] },
    { id: 6, name: "Light green (Mint)", rgb: [194, 218, 184] },
    { id: 12, name: "Light orange brown", rgb: [203, 132, 66] },
    { id: 22, name: "Med. reddish violet", rgb: [196, 112, 160] },
    { id: 25, name: "Earth orange", rgb: [98, 71, 50] },
    { id: 27, name: "Dark grey", rgb: [109, 110, 108] },
    { id: 36, name: "Lig. Yellowich orange", rgb: [243, 207, 155] },
    { id: 39, name: "Light bluish violet", rgb: [193, 202, 222] },
    { id: 100, name: "Light red", rgb: [238, 196, 182] },
    { id: 103, name: "Light grey", rgb: [199, 193, 183] },
    { id: 108, name: "Earth yellow", rgb: [104, 92, 67] },
    { id: 110, name: "Bright bluish violet", rgb: [67, 84, 147] },
    { id: 112, name: "Medium bluish violet", rgb: [104, 116, 172] },
    { id: 115, name: "Med. yellowish green", rgb: [199, 210, 60] },
    { id: 116, name: "Med. bluish green", rgb: [85, 165, 175] },
    { id: 118, name: "Light bluish green", rgb: [183, 215, 213] },
    { id: 124, name: "Bright reddish violet", rgb: [146, 57, 120] },
    { id: 127, name: "Gold", rgb: [220, 188, 129] },
    { id: 128, name: "Dark nougat", rgb: [174, 122, 89] },
    { id: 131, name: "Silver", rgb: [156, 163, 168] },
    { id: 133, name: "Neon orange", rgb: [213, 115, 61] },
    { id: 134, name: "Neon green", rgb: [216, 221, 86] },
    { id: 140, name: "Earth blue", rgb: [32, 58, 86] },
    { id: 149, name: "Black metallic", rgb: [22, 29, 50] },
    { id: 154, name: "Dark red", rgb: [123, 46, 47] },
    { id: 190, name: "Fire Yellow", rgb: [249, 214, 46] },
    { id: 195, name: "Royal blue", rgb: [70, 103, 164] },
    { id: 196, name: "Dark Royal blue", rgb: [35, 71, 139] },
    { id: 211, name: "Turquoise", rgb: [121, 181, 181] },
    { id: 221, name: "Bright purple", rgb: [205, 98, 152] },
    { id: 268, name: "Medium lilac", rgb: [52, 43, 117] }
  ];

  var COLOR_BY_ID = {};
  for (var ci = 0; ci < BRICK_COLORS.length; ci++) {
    COLOR_BY_ID[BRICK_COLORS[ci].id] = BRICK_COLORS[ci];
  }

  var HEAD_SHAPES = [
    { id: "classic", label: "Classic Bevel", meshType: 0, scale: [1.25, 1.25, 1.25], hatLift: 0 },
    { id: "blockhead", label: "BlockHead", meshType: 3, scale: [0.625, 1.25, 1.25], hatLift: 0 },
    { id: "roundy", label: "Roundy", meshType: 4, scale: [0.675, 1.35, 1.35], hatLift: 0.04 },
    { id: "bighead", label: "BigHead", meshType: 0, scale: [1.75, 1.75, 1.75], hatLift: 0.28 },
    { id: "peabrain", label: "PeaBrain", meshType: 0, scale: [0.8, 0.8, 0.8], hatLift: -0.18 }
  ];

  var FINISHES = [
    { id: "plastic", label: "Classic Plastic", reflectance: 0 },
    { id: "glossy", label: "Glossy", reflectance: 0.22 },
    { id: "metallic", label: "Metallic Shine", reflectance: 0.52 }
  ];

  var FACES = [
    { id: "classic", label: "Classic Smile", asset: "rbxasset://textures/face.png", builtin: true },
    { id: "chill", label: "Chill", asset: "rbxasset://textures/avatar/face_chill.png" },
    { id: "silly", label: "Silly :P", asset: "rbxasset://textures/avatar/face_silly.png" },
    { id: "epic", label: "Epic Grin", asset: "rbxasset://textures/avatar/face_epic.png" },
    { id: "shades", label: "Deal With It", asset: "rbxasset://textures/avatar/face_shades.png" },
    { id: "determined", label: "Determined", asset: "rbxasset://textures/avatar/face_determined.png" },
    { id: "wink", label: "Wink ;)", asset: "rbxasset://textures/avatar/face_wink.png" },
    { id: "surprised", label: "Surprised O_O", asset: "rbxasset://textures/avatar/face_surprised.png" },
    { id: "pirate", label: "Eyepatch", asset: "rbxasset://textures/avatar/face_pirate.png" },
    { id: "faceless", label: "Faceless", asset: "" }
  ];

  var TSHIRTS = [
    { id: "default", label: "Classic 'R' Badge", asset: "__DEFAULT__" },
    { id: "none", label: "None (Clean)", asset: "" },
    { id: "bloxxer", label: "Bloxxer Tee", asset: "rbxasset://textures/avatar/tee_bloxxer.png" },
    { id: "tuxedo", label: "Formal Tuxedo", asset: "rbxasset://textures/avatar/tee_tuxedo.png" },
    { id: "knight", label: "Knight Armor", asset: "rbxasset://textures/avatar/tee_knight.png" },
    { id: "guest", label: "ROBLOX Guest", asset: "rbxasset://textures/avatar/tee_guest.png" },
    { id: "striker", label: "07 Jersey", asset: "rbxasset://textures/avatar/tee_striker.png" },
    { id: "sword", label: "Sword Crest", asset: "rbxasset://textures/Sword128.png", builtin: true },
    { id: "rocket", label: "Rocket Badge", asset: "rbxasset://textures/RocketBoots.png", builtin: true },
    { id: "firewand", label: "Fire Wand", asset: "rbxasset://textures/FireWand.png", builtin: true },
    { id: "custom", label: "Custom Upload", asset: "__CUSTOM__" }
  ];

  var HATS = [
    { id: "none", label: "No Hat", defaultColor: 21 },
    { id: "tophat", label: "Banded Top Hat", defaultColor: 21 },
    { id: "hardhat", label: "Builders Hard Hat", defaultColor: 24 },
    { id: "cap", label: "Baseball Cap", defaultColor: 21 },
    { id: "crown", label: "Royal Crown", defaultColor: 21 },
    { id: "domino", label: "Domino Crown", defaultColor: 1 },
    { id: "wizard", label: "Wizard Hat", defaultColor: 104 },
    { id: "knight", label: "Knight Visor Helm", defaultColor: 21 },
    { id: "space", label: "Astronaut Helmet", defaultColor: 11 },
    { id: "ninja", label: "Ninja Headband", defaultColor: 21 },
    { id: "beanie", label: "Propeller Beanie", defaultColor: 23 },
    { id: "halo", label: "Glowing Halo", defaultColor: 24 },
    { id: "viking", label: "Viking Horns", defaultColor: 192 }
  ];

  var PRESETS = [
    {
      id: "noob",
      label: "Classic Noob",
      avatar: {
        headColor: 24, torsoColor: 23, leftArmColor: 24, rightArmColor: 24, leftLegColor: 119, rightLegColor: 119,
        headShape: "classic", finish: "plastic", face: "classic", tshirt: "default", hat: "none", hatColor: 21
      }
    },
    {
      id: "builderman",
      label: "Builderman",
      avatar: {
        headColor: 24, torsoColor: 106, leftArmColor: 199, rightArmColor: 199, leftLegColor: 26, rightLegColor: 26,
        headShape: "classic", finish: "plastic", face: "chill", tshirt: "bloxxer", hat: "hardhat", hatColor: 24
      }
    },
    {
      id: "telamon",
      label: "Telamon",
      avatar: {
        headColor: 24, torsoColor: 104, leftArmColor: 24, rightArmColor: 24, leftLegColor: 26, rightLegColor: 26,
        headShape: "classic", finish: "plastic", face: "epic", tshirt: "sword", hat: "wizard", hatColor: 104
      }
    },
    {
      id: "erik",
      label: "erik.cassel",
      avatar: {
        headColor: 226, torsoColor: 102, leftArmColor: 226, rightArmColor: 226, leftLegColor: 199, rightLegColor: 199,
        headShape: "classic", finish: "plastic", face: "classic", tshirt: "tuxedo", hat: "tophat", hatColor: 23
      }
    },
    {
      id: "guest",
      label: "ROBLOX Guest",
      avatar: {
        headColor: 1, torsoColor: 26, leftArmColor: 26, rightArmColor: 26, leftLegColor: 26, rightLegColor: 26,
        headShape: "classic", finish: "plastic", face: "classic", tshirt: "guest", hat: "cap", hatColor: 21
      }
    },
    {
      id: "knight",
      label: "Crimson Knight",
      avatar: {
        headColor: 24, torsoColor: 194, leftArmColor: 199, rightArmColor: 199, leftLegColor: 199, rightLegColor: 199,
        headShape: "blockhead", finish: "glossy", face: "determined", tshirt: "knight", hat: "knight", hatColor: 21
      }
    },
    {
      id: "space",
      label: "Space Cadet",
      avatar: {
        headColor: 24, torsoColor: 1, leftArmColor: 1, rightArmColor: 1, leftLegColor: 195, rightLegColor: 195,
        headShape: "roundy", finish: "glossy", face: "wink", tshirt: "rocket", hat: "space", hatColor: 11
      }
    },
    {
      id: "ninja",
      label: "Shadow Ninja",
      avatar: {
        headColor: 226, torsoColor: 26, leftArmColor: 26, rightArmColor: 26, leftLegColor: 26, rightLegColor: 26,
        headShape: "classic", finish: "plastic", face: "determined", tshirt: "none", hat: "ninja", hatColor: 21
      }
    },
    {
      id: "goldblox",
      label: "Golden King",
      avatar: {
        headColor: 24, torsoColor: 127, leftArmColor: 24, rightArmColor: 24, leftLegColor: 26, rightLegColor: 26,
        headShape: "classic", finish: "metallic", face: "shades", tshirt: "bloxxer", hat: "domino", hatColor: 24
      }
    }
  ];

  function validColor(n, fallback) {
    var id = Number(n) | 0;
    return COLOR_BY_ID[id] ? id : fallback;
  }

  function validInList(list, id, fallback) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return id;
    }
    return fallback;
  }

  function defaultAvatar() {
    return {
      headColor: 24,
      torsoColor: 23,
      leftArmColor: 24,
      rightArmColor: 24,
      leftLegColor: 119,
      rightLegColor: 119,
      headShape: "classic",
      finish: "plastic",
      face: "classic",
      tshirt: "default",
      customTshirtId: "",
      customTshirtB64: "",
      hat: "none",
      hatColor: 21
    };
  }

  function sanitizeAvatar(raw) {
    var d = defaultAvatar();
    if (!raw || typeof raw !== "object") return d;
    var out = {
      headColor: validColor(raw.headColor, d.headColor),
      torsoColor: validColor(raw.torsoColor, d.torsoColor),
      leftArmColor: validColor(raw.leftArmColor, d.leftArmColor),
      rightArmColor: validColor(raw.rightArmColor, d.rightArmColor),
      leftLegColor: validColor(raw.leftLegColor, d.leftLegColor),
      rightLegColor: validColor(raw.rightLegColor, d.rightLegColor),
      headShape: validInList(HEAD_SHAPES, raw.headShape, d.headShape),
      finish: validInList(FINISHES, raw.finish, d.finish),
      face: validInList(FACES, raw.face, d.face),
      tshirt: validInList(TSHIRTS, raw.tshirt, d.tshirt),
      customTshirtId: typeof raw.customTshirtId === "string" ? raw.customTshirtId.replace(/[^a-zA-Z0-9_.\-]/g, "").slice(0, 48) : "",
      customTshirtB64: typeof raw.customTshirtB64 === "string" && raw.customTshirtB64.length <= 65536 ? raw.customTshirtB64.replace(/[^A-Za-z0-9+/=]/g, "") : "",
      hat: validInList(HATS, raw.hat, d.hat),
      hatColor: validColor(raw.hatColor, d.hatColor)
    };
    if (out.tshirt === "custom" && (!out.customTshirtId || !out.customTshirtB64)) {
      out.tshirt = "default";
    }
    return out;
  }

  function randomizeAvatar(existingCustom) {
    var skinChoices = [24, 226, 18, 125, 5, 1, 11, 29];
    var torsoChoices = [21, 23, 28, 104, 106, 26, 195, 107, 127, 154, 37];
    var legChoices = [119, 26, 199, 23, 140, 28, 192, 135, 1];
    var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
    var skin = pick(skinChoices);
    var sleeve = Math.random() < 0.7 ? skin : pick(torsoChoices);
    var leg = pick(legChoices);
    var facePool = FACES.filter(function (f) { return f.id !== "faceless"; });
    var teePool = TSHIRTS.filter(function (t) { return t.id !== "custom"; });
    var hatPool = HATS;
    var hatItem = pick(hatPool);
    var hatColors = [21, 23, 24, 104, 28, 106, 1, 26, 11, 127];
    return sanitizeAvatar({
      headColor: skin,
      torsoColor: pick(torsoChoices),
      leftArmColor: sleeve,
      rightArmColor: sleeve,
      leftLegColor: leg,
      rightLegColor: leg,
      headShape: Math.random() < 0.65 ? "classic" : pick(HEAD_SHAPES).id,
      finish: Math.random() < 0.75 ? "plastic" : pick(FINISHES).id,
      face: pick(facePool).id,
      tshirt: pick(teePool).id,
      customTshirtId: existingCustom && existingCustom.customTshirtId || "",
      customTshirtB64: existingCustom && existingCustom.customTshirtB64 || "",
      hat: hatItem.id,
      hatColor: pick(hatColors)
    });
  }

  function getColorInfo(id) {
    return COLOR_BY_ID[Number(id) | 0] || COLOR_BY_ID[194];
  }

  function getHeadShapeInfo(id) {
    for (var i = 0; i < HEAD_SHAPES.length; i++) if (HEAD_SHAPES[i].id === id) return HEAD_SHAPES[i];
    return HEAD_SHAPES[0];
  }

  function getFinishInfo(id) {
    for (var i = 0; i < FINISHES.length; i++) if (FINISHES[i].id === id) return FINISHES[i];
    return FINISHES[0];
  }

  function getFaceInfo(id) {
    for (var i = 0; i < FACES.length; i++) if (FACES[i].id === id) return FACES[i];
    return FACES[0];
  }

  function getTshirtInfo(id) {
    for (var i = 0; i < TSHIRTS.length; i++) if (TSHIRTS[i].id === id) return TSHIRTS[i];
    return TSHIRTS[0];
  }

  function luaQuote(s) {
    return '"' + String(s || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "").replace(/\n/g, "\\n") + '"';
  }

  function fnv1aHex(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("00000000" + h.toString(16)).slice(-8);
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* ---------- 2007 Lua Character Appearance & 3D Hat Generator ---------- */
  // MeshType enum values in OpenRBX 2007 (custommesh.cpp):
  // 0 = Head (vertical beveled cylinder), 1 = Torso, 2 = Wedge, 3 = Brick, 4 = Sphere, 5 = Cylinder (along X!)
  function buildHatLuaLines(hatId, hatColor, hatLift) {
    var hc = Number(hatColor) || 21;
    var lift = Number(hatLift) || 0;
    if (!hatId || hatId === "none") return [];

    var lines = [
      "local hat = Instance.new('Hat')",
      "hat.Name = 'AvatarHat'",
      "local function mkPart(name, bcol, mtype, sx, sy, sz, refl, transp)",
      "  local p = Instance.new('Part')",
      "  p.Name = name",
      "  p.Size = Vector3.new(1, 1, 1)",
      "  p.BrickColor = BrickColor.new(bcol)",
      "  p.CanCollide = false",
      "  p.Locked = true",
      "  p.TopSurface = 0",
      "  p.BottomSurface = 0",
      "  if refl and refl > 0 then p.Reflectance = refl end",
      "  if transp and transp > 0 then p.Transparency = transp end",
      "  local m = Instance.new('SpecialMesh', p)",
      "  m.MeshType = mtype",
      "  m.Scale = Vector3.new(sx, sy, sz)",
      "  p.Parent = hat",
      "  return p",
      "end",
      "local function weldPart(p0, p1, cf)",
      "  local w = Instance.new('Weld')",
      "  w.Part0 = p0",
      "  w.Part1 = p1",
      "  w.C0 = cf",
      "  w.Parent = p0",
      "end",
      "local Z90 = CFrame.fromEulerAnglesXYZ(0, 0, math.pi * 0.5)"
    ];

    if (hatId === "tophat") {
      // Classic Banded Top Hat: black stovepipe + colored satin ribbon + wide black brim
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.72 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', 26, 0, 1.38, 1.25, 1.38, 0.08, 0)",
        "local brim = mkPart('Brim', 26, 5, 0.14, 2.25, 2.25, 0.08, 0)",
        "weldPart(h, brim, CFrame.new(0, -0.56, 0) * Z90)",
        "local band = mkPart('Band', " + hc + ", 0, 1.43, 0.24, 1.43, 0.12, 0)",
        "weldPart(h, band, CFrame.new(0, -0.38, 0))"
      );
    } else if (hatId === "hardhat") {
      // Builders Club Hard Hat: domed helmet + front visor bill + top center rib
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.30 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 4, 1.56, 1.12, 1.66, 0.15, 0)",
        "local bill = mkPart('Bill', " + hc + ", 3, 1.32, 0.13, 0.72, 0.15, 0)",
        "weldPart(h, bill, CFrame.new(0, -0.22, -0.68))",
        "local rib = mkPart('Ridge', " + hc + ", 3, 0.26, 0.26, 1.44, 0.18, 0)",
        "weldPart(h, rib, CFrame.new(0, 0.46, -0.02))",
        "local badge = mkPart('Badge', 1, 3, 0.42, 0.30, 0.08, 0.1, 0)",
        "weldPart(h, badge, CFrame.new(0, 0.10, -0.78))"
      );
    } else if (hatId === "cap") {
      // Classic Baseball Cap: cap dome + forward visor + top button
      var billCol = (hc === 26) ? 199 : 26;
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.26 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 4, 1.46, 0.96, 1.50, 0, 0)",
        "local bill = mkPart('Visor', " + billCol + ", 3, 1.18, 0.11, 0.86, 0, 0)",
        "weldPart(h, bill, CFrame.new(0, -0.20, -0.74))",
        "local btn = mkPart('Button', " + billCol + ", 4, 0.24, 0.16, 0.24, 0, 0)",
        "weldPart(h, btn, CFrame.new(0, 0.46, 0))"
      );
    } else if (hatId === "crown") {
      // Royal Gold Crown: golden circlet + 4 royal spires + 4 colored jewel orbs
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.34 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', 24, 0, 1.48, 0.44, 1.48, 0.35, 0)",
        "for i = 0, 3 do",
        "  local ang = i * math.pi * 0.5",
        "  local spire = mkPart('Spire' .. i, 24, 3, 0.28, 0.46, 0.18, 0.35, 0)",
        "  weldPart(h, spire, CFrame.fromEulerAnglesXYZ(0, ang, 0) * CFrame.new(0, 0.34, -0.62))",
        "  local gem = mkPart('Gem' .. i, " + hc + ", 4, 0.24, 0.24, 0.18, 0.25, 0)",
        "  weldPart(h, gem, CFrame.fromEulerAnglesXYZ(0, ang, 0) * CFrame.new(0, 0.02, -0.71))",
        "end"
      );
    } else if (hatId === "domino") {
      // Iconic 2007 Domino Crown: 3 domino slabs with center divider bars & pips
      var pipCol = (hc === 26 || hc === 199) ? 1 : 26;
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.42 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', 24, 0, 1.32, 0.24, 1.32, 0.25, 0)",
        "local offsets = {",
        "  CFrame.new(-0.82, 0.22, 0) * CFrame.fromEulerAnglesXYZ(0, math.pi * 0.5, 0),",
        "  CFrame.new(0.82, 0.22, 0) * CFrame.fromEulerAnglesXYZ(0, -math.pi * 0.5, 0),",
        "  CFrame.new(0, 0.48, 0.78) * CFrame.fromEulerAnglesXYZ(0, math.pi, 0)",
        "}",
        "for i, cf in ipairs(offsets) do",
        "  local tile = mkPart('Tile' .. i, " + hc + ", 3, 0.76, 1.32, 0.20, 0.08, 0)",
        "  weldPart(h, tile, cf)",
        "  local bar = mkPart('Bar' .. i, " + pipCol + ", 3, 0.66, 0.07, 0.23, 0, 0)",
        "  weldPart(h, bar, cf)",
        "  local p1 = mkPart('PipA' .. i, " + pipCol + ", 4, 0.18, 0.18, 0.24, 0, 0)",
        "  weldPart(h, p1, cf * CFrame.new(-0.16, 0.34, 0))",
        "  local p2 = mkPart('PipB' .. i, " + pipCol + ", 4, 0.18, 0.18, 0.24, 0, 0)",
        "  weldPart(h, p2, cf * CFrame.new(0.16, -0.34, 0))",
        "end"
      );
    } else if (hatId === "wizard") {
      // Telamon Wizard Hat: wide brim + gold band + stacked tapering cone tiers
      var bandCol = (hc === 24) ? 104 : 24;
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.28 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 5, 0.14, 2.55, 2.55, 0, 0)",
        "hat.AttachmentRight = Vector3.new(0, 1, 0)",
        "hat.AttachmentUp = Vector3.new(-1, 0, 0)"
      );
      // Even cleaner: keep Handle upright (HeadMesh) so AttachmentPoint stays identity, and rotate only Brim!
      lines.length -= 3;
      lines.push(
        "local h = mkPart('Handle', " + hc + ", 0, 1.44, 0.55, 1.44, 0, 0)",
        "local brim = mkPart('Brim', " + hc + ", 5, 0.13, 2.55, 2.55, 0, 0)",
        "weldPart(h, brim, CFrame.new(0, -0.22, 0) * Z90)",
        "local band = mkPart('Band', " + bandCol + ", 0, 1.48, 0.18, 1.48, 0.2, 0)",
        "weldPart(h, band, CFrame.new(0, -0.10, 0))",
        "local c1 = mkPart('Cone1', " + hc + ", 0, 1.08, 0.62, 1.08, 0, 0)",
        "weldPart(h, c1, CFrame.new(0, 0.48, 0.06) * CFrame.fromEulerAnglesXYZ(-0.10, 0, 0))",
        "local c2 = mkPart('Cone2', " + hc + ", 0, 0.72, 0.60, 0.72, 0, 0)",
        "weldPart(h, c2, CFrame.new(0, 0.96, 0.16) * CFrame.fromEulerAnglesXYZ(-0.20, 0, 0))",
        "local tip = mkPart('Tip', " + hc + ", 4, 0.42, 0.56, 0.42, 0, 0)",
        "weldPart(h, tip, CFrame.new(0, 1.38, 0.30) * CFrame.fromEulerAnglesXYZ(-0.32, 0, 0))"
      );
    } else if (hatId === "knight") {
      // Crusader / Knight Visor Helm: steel helmet + brow/cheek visor + colored plume crest
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.08 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', 194, 0, 1.50, 1.34, 1.50, 0.32, 0)",
        "local brow = mkPart('Brow', 199, 3, 1.46, 0.22, 0.24, 0.32, 0)",
        "weldPart(h, brow, CFrame.new(0, 0.18, -0.68))",
        "local cheekL = mkPart('CheekL', 194, 3, 0.46, 0.68, 0.22, 0.32, 0)",
        "weldPart(h, cheekL, CFrame.new(-0.46, -0.24, -0.68))",
        "local cheekR = mkPart('CheekR', 194, 3, 0.46, 0.68, 0.22, 0.32, 0)",
        "weldPart(h, cheekR, CFrame.new(0.46, -0.24, -0.68))",
        "local crest = mkPart('Plume', " + hc + ", 3, 0.24, 0.56, 1.36, 0, 0)",
        "weldPart(h, crest, CFrame.new(0, 0.78, 0.08))"
      );
    } else if (hatId === "space") {
      // Astronaut Bubble Helmet: translucent tinted glass sphere + neck collar + antenna
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (0.08 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 4, 2.08, 2.08, 2.08, 0.28, 0.45)",
        "local ring = mkPart('Collar', 1, 5, 0.22, 1.66, 1.66, 0.15, 0)",
        "weldPart(h, ring, CFrame.new(0, -0.78, 0) * Z90)",
        "local ant = mkPart('Antenna', 194, 3, 0.10, 0.75, 0.10, 0.3, 0)",
        "weldPart(h, ant, CFrame.new(0.88, 0.55, 0))",
        "local tip = mkPart('Beacon', 21, 4, 0.24, 0.24, 0.24, 0.2, 0)",
        "weldPart(h, tip, CFrame.new(0.88, 0.96, 0))"
      );
    } else if (hatId === "ninja") {
      // Shadow Ninja Headband: cloth brow band + shiny metal plate + twin trailing ribbons
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (0.20 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 0, 1.36, 0.32, 1.36, 0, 0)",
        "local plate = mkPart('Plate', 131, 3, 0.78, 0.26, 0.12, 0.48, 0)",
        "weldPart(h, plate, CFrame.new(0, 0, -0.66))",
        "local knot = mkPart('Knot', " + hc + ", 4, 0.30, 0.30, 0.30, 0, 0)",
        "weldPart(h, knot, CFrame.new(0, -0.02, 0.68))",
        "local t1 = mkPart('Tail1', " + hc + ", 3, 0.18, 0.72, 0.10, 0, 0)",
        "weldPart(h, t1, CFrame.new(-0.18, -0.34, 0.92) * CFrame.fromEulerAnglesXYZ(0.55, 0, 0.28))",
        "local t2 = mkPart('Tail2', " + hc + ", 3, 0.18, 0.66, 0.10, 0, 0)",
        "weldPart(h, t2, CFrame.new(0.18, -0.32, 0.90) * CFrame.fromEulerAnglesXYZ(0.48, 0, -0.25))"
      );
    } else if (hatId === "beanie") {
      // Classic Propeller Beanie: dome + contrast brim + brass pin + propeller blades
      var altCol = (hc === 24) ? 21 : 24;
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.24 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 4, 1.44, 0.92, 1.44, 0, 0)",
        "local rim = mkPart('Rim', " + altCol + ", 0, 1.46, 0.20, 1.46, 0, 0)",
        "weldPart(h, rim, CFrame.new(0, -0.24, 0))",
        "local pin = mkPart('Spindle', 127, 0, 0.16, 0.42, 0.16, 0.35, 0)",
        "weldPart(h, pin, CFrame.new(0, 0.52, 0))",
        "local blade = mkPart('Propeller', 21, 3, 1.38, 0.08, 0.22, 0.1, 0)",
        "weldPart(h, blade, CFrame.new(0, 0.72, 0) * CFrame.fromEulerAnglesXYZ(0, 0.55, 0))"
      );
    } else if (hatId === "halo") {
      // Glowing Angel Halo: floating luminous 8-segment ring above the head
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.92 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 3, 0.52, 0.14, 0.16, 0.38, 0)",
        "h.CFrame = CFrame.new(0, 0, -0.60)",
        "for i = 0, 7 do",
        "  local ang = i * math.pi * 0.25",
        "  local seg = mkPart('Ring' .. i, " + hc + ", 3, 0.54, 0.14, 0.16, 0.38, 0)",
        "  weldPart(h, seg, CFrame.fromEulerAnglesXYZ(0, ang, 0) * CFrame.new(0, 0, -0.60))",
        "end",
        "h.Transparency = 1"
      );
    } else if (hatId === "viking") {
      // Viking Horned Helm: iron cap + bronze band + curved twin ivory horns
      lines.push(
        "hat.AttachmentPos = Vector3.new(0, " + (-0.22 - lift).toFixed(3) + ", 0)",
        "local h = mkPart('Handle', " + hc + ", 4, 1.48, 1.02, 1.48, 0.22, 0)",
        "local band = mkPart('Rim', 199, 0, 1.50, 0.24, 1.50, 0.35, 0)",
        "weldPart(h, band, CFrame.new(0, -0.22, 0))",
        "local hL1 = mkPart('HornL1', 1, 0, 0.34, 0.56, 0.34, 0.05, 0)",
        "weldPart(h, hL1, CFrame.new(-0.82, 0.08, 0) * CFrame.fromEulerAnglesXYZ(0, 0, 0.95))",
        "local hL2 = mkPart('HornL2', 1, 4, 0.24, 0.62, 0.24, 0.05, 0)",
        "weldPart(h, hL2, CFrame.new(-1.08, 0.48, 0) * CFrame.fromEulerAnglesXYZ(0, 0, 0.25))",
        "local hR1 = mkPart('HornR1', 1, 0, 0.34, 0.56, 0.34, 0.05, 0)",
        "weldPart(h, hR1, CFrame.new(0.82, 0.08, 0) * CFrame.fromEulerAnglesXYZ(0, 0, -0.95))",
        "local hR2 = mkPart('HornR2', 1, 4, 0.24, 0.62, 0.24, 0.05, 0)",
        "weldPart(h, hR2, CFrame.new(1.08, 0.48, 0) * CFrame.fromEulerAnglesXYZ(0, 0, -0.25))"
      );
    }

    lines.push("hat.Parent = ch");
    return lines;
  }

  function buildApplyAvatarLua(charExpr, rawAvatar) {
    var av = sanitizeAvatar(rawAvatar);
    var hs = getHeadShapeInfo(av.headShape);
    var fin = getFinishInfo(av.finish);
    var faceInfo = getFaceInfo(av.face);
    var teeInfo = getTshirtInfo(av.tshirt);

    var teeAsset = teeInfo.asset;
    if (av.tshirt === "custom" && av.customTshirtId) {
      teeAsset = "rbxasset://textures/avatar/" + av.customTshirtId;
    }

    var lines = [
      "do",
      "  local ch = " + charExpr,
      "  if ch and ch:FindFirstChild('Humanoid') then",
      "    -- Clean previous appearance & custom hats",
      "    for _, c in ipairs(ch:GetChildren()) do",
      "      if c.className == 'BodyColors' or c.className == 'Skin' or c.className == 'Shirt' or c.className == 'ShirtGraphic' or c.className == 'Hat' or c.className == 'Accoutrement' then",
      "        c:Remove()",
      "      end",
      "    end",
      "    local bc = Instance.new('BodyColors')",
      "    bc.HeadColor = BrickColor.new(" + av.headColor + ")",
      "    bc.TorsoColor = BrickColor.new(" + av.torsoColor + ")",
      "    bc.LeftArmColor = BrickColor.new(" + av.leftArmColor + ")",
      "    bc.RightArmColor = BrickColor.new(" + av.rightArmColor + ")",
      "    bc.LeftLegColor = BrickColor.new(" + av.leftLegColor + ")",
      "    bc.RightLegColor = BrickColor.new(" + av.rightLegColor + ")",
      "    bc.Parent = ch",
      "    local limbMap = {",
      "      { 'Head', " + av.headColor + " },",
      "      { 'Torso', " + av.torsoColor + " },",
      "      { 'Left Arm', " + av.leftArmColor + " },",
      "      { 'Right Arm', " + av.rightArmColor + " },",
      "      { 'Left Leg', " + av.leftLegColor + " },",
      "      { 'Right Leg', " + av.rightLegColor + " }",
      "    }",
      "    for _, pair in ipairs(limbMap) do",
      "      local p = ch:FindFirstChild(pair[1])",
      "      if p and p.className == 'Part' then",
      "        p.BrickColor = BrickColor.new(pair[2])",
      "        p.Reflectance = " + fin.reflectance,
      "      end",
      "    end",
      "    local head = ch:FindFirstChild('Head')",
      "    if head then",
      "      local hm = head:FindFirstChild('Mesh')",
      "      if not hm then hm = Instance.new('SpecialMesh', head) hm.Name = 'Mesh' end",
      "      hm.MeshType = " + hs.meshType,
      "      hm.Scale = Vector3.new(" + hs.scale[0] + ", " + hs.scale[1] + ", " + hs.scale[2] + ")",
      "      local fd = head:FindFirstChild('face')",
      "      if not fd then fd = Instance.new('Decal', head) fd.Name = 'face' fd.Face = 5 end",
      "      fd.Texture = " + luaQuote(faceInfo.asset),
      "    end",
      "    local torso = ch:FindFirstChild('Torso')",
      "    if torso then",
      "      local td = torso:FindFirstChild('roblox')",
      "      if not td then td = Instance.new('Decal', torso) td.Name = 'roblox' td.Face = 5 end",
      "      local origTag = torso:FindFirstChild('_OrigBadge')",
      "      if not origTag then",
      "        origTag = Instance.new('StringValue')",
      "        origTag.Name = '_OrigBadge'",
      "        origTag.Value = td.Texture",
      "        origTag.Parent = torso",
      "      end"
    ];

    if (teeAsset === "__DEFAULT__") {
      lines.push("      td.Texture = origTag.Value");
    } else {
      lines.push("      td.Texture = " + luaQuote(teeAsset));
    }
    lines.push("    end");

    var hatLines = buildHatLuaLines(av.hat, av.hatColor, hs.hatLift);
    for (var hi = 0; hi < hatLines.length; hi++) {
      lines.push("    " + hatLines[hi]);
    }

    lines.push("  end", "end");
    return lines.join("\n");
  }

  /* ---------- Browser Procedural 2007 Face & T-Shirt PNG Generator ---------- */
  function canvasToPngBytes(cv) {
    var dataUrl = cv.toDataURL("image/png");
    var idx = dataUrl.indexOf(",");
    return { b64: dataUrl.slice(idx + 1), dataUrl: dataUrl, bytes: b64ToBytes(dataUrl.slice(idx + 1)) };
  }

  function drawFaceOnCtx(ctx, id, w) {
    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    var s = w / 128;
    ctx.scale(s, s);

    if (id === "faceless") {
      ctx.restore();
      return;
    }

    if (id === "classic") {
      // Iconic 2007 Roblox Smile
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.ellipse(45, 46, 6.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(83, 46, 6.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.arc(64, 62, 26, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    } else if (id === "chill") {
      // Chill relaxed face
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.moveTo(35, 44); ctx.lineTo(54, 44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(74, 44); ctx.lineTo(93, 44); ctx.stroke();
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.arc(46, 49, 5.5, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(85, 49, 5.5, 0, Math.PI); ctx.fill();
      ctx.beginPath();
      ctx.arc(63, 66, 22, 0.15 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    } else if (id === "silly") {
      // Classic Silly :P tongue out
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.ellipse(44, 44, 6.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(84, 44, 6.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(64, 62, 24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      // Pink tongue
      ctx.fillStyle = "#f06277";
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(64, 83);
      ctx.quadraticCurveTo(64, 105, 76, 103);
      ctx.quadraticCurveTo(87, 101, 83, 81);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === "epic") {
      // 2007 Awesome / Epic Grin
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.arc(44, 43, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(84, 43, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#141414";
      ctx.beginPath(); ctx.arc(47, 41, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(87, 41, 5.5, 0, Math.PI * 2); ctx.fill();
      // Wide D mouth
      ctx.fillStyle = "#7a1424";
      ctx.beginPath();
      ctx.moveTo(32, 68);
      ctx.lineTo(96, 68);
      ctx.arc(64, 68, 32, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f47a8e";
      ctx.beginPath();
      ctx.arc(68, 92, 14, Math.PI * 1.08, Math.PI * 1.95);
      ctx.fill();
    } else if (id === "shades") {
      // Pixel Deal-With-It Sunglasses + Smirk
      ctx.fillStyle = "#111418";
      ctx.fillRect(22, 36, 84, 7);
      ctx.fillRect(28, 43, 30, 18);
      ctx.fillRect(70, 43, 30, 18);
      ctx.fillStyle = "#dfe9f5";
      ctx.fillRect(33, 46, 8, 5);
      ctx.fillRect(41, 51, 6, 5);
      ctx.fillRect(75, 46, 8, 5);
      ctx.fillRect(83, 51, 6, 5);
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.moveTo(46, 84);
      ctx.quadraticCurveTo(68, 90, 88, 76);
      ctx.stroke();
    } else if (id === "determined") {
      // Determined / Swordfighter >:)
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.ellipse(45, 48, 6.2, 8.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(83, 48, 6.2, 8.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5.8;
      ctx.beginPath(); ctx.moveTo(32, 33); ctx.lineTo(55, 41); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(96, 33); ctx.lineTo(73, 41); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(42, 82);
      ctx.quadraticCurveTo(64, 94, 88, 77);
      ctx.stroke();
    } else if (id === "wink") {
      // Classic Wink ;)
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.ellipse(45, 46, 6.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.moveTo(73, 42);
      ctx.lineTo(88, 47);
      ctx.lineTo(73, 53);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(64, 64, 24, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    } else if (id === "surprised") {
      // Surprised O_O
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(44, 45, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(84, 45, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.arc(44, 45, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(84, 45, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(64, 84, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    } else if (id === "pirate") {
      // Classic Pirate Eyepatch
      ctx.strokeStyle = "#161616";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(12, 28); ctx.lineTo(116, 56); ctx.stroke();
      ctx.fillStyle = "#161616";
      ctx.beginPath(); ctx.arc(44, 46, 13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(84, 46, 6.5, 9.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(42, 82);
      ctx.quadraticCurveTo(65, 95, 89, 77);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTshirtOnCtx(ctx, id, w) {
    ctx.clearRect(0, 0, w, w);
    ctx.save();
    var s = w / 128;
    ctx.scale(s, s);

    if (id === "default") {
      // Preview approximation of the 2006/2007 tilted red/white ROBLOX 'R' badge on upper-left chest
      ctx.translate(92, 34);
      ctx.rotate(0.22);
      ctx.fillStyle = "#d12419";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.fillRect(-18, -18, 36, 36);
      ctx.strokeRect(-18, -18, 36, 36);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-6, -6, 12, 12);
    } else if (id === "bloxxer") {
      // Iconic 2007 BLOXXER stencil graphic
      ctx.fillStyle = "rgba(18, 20, 24, 0.82)";
      ctx.fillRect(10, 34, 108, 56);
      ctx.strokeStyle = "#d92b22";
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 36, 104, 52);
      ctx.fillStyle = "#f23829";
      ctx.font = "900 22px Impact, Arial Black, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("BLOXXER", 64, 58);
      ctx.fillStyle = "#f5cd2f";
      ctx.font = "700 10px monospace";
      ctx.fillText("EST. 2007", 64, 78);
    } else if (id === "tuxedo") {
      // Classic 2007 Tuxedo front graphic
      ctx.fillStyle = "#181c22";
      ctx.fillRect(6, 4, 116, 120);
      // White V-shirt
      ctx.fillStyle = "#f4f6f8";
      ctx.beginPath();
      ctx.moveTo(38, 4);
      ctx.lineTo(90, 4);
      ctx.lineTo(64, 86);
      ctx.closePath();
      ctx.fill();
      // Satin lapels
      ctx.fillStyle = "#2b323d";
      ctx.beginPath(); ctx.moveTo(38, 4); ctx.lineTo(24, 34); ctx.lineTo(64, 88); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(90, 4); ctx.lineTo(104, 34); ctx.lineTo(64, 88); ctx.closePath(); ctx.fill();
      // Red tie
      ctx.fillStyle = "#c4281b";
      ctx.beginPath();
      ctx.moveTo(58, 12); ctx.lineTo(70, 12); ctx.lineTo(67, 24); ctx.lineTo(72, 62);
      ctx.lineTo(64, 76); ctx.lineTo(56, 62); ctx.lineTo(61, 24);
      ctx.closePath();
      ctx.fill();
      // Pocket square
      ctx.fillStyle = "#c4281b";
      ctx.fillRect(84, 44, 16, 7);
    } else if (id === "knight") {
      // Knight breastplate & shield crest
      var g = ctx.createLinearGradient(0, 0, 128, 128);
      g.addColorStop(0, "#cfd6de");
      g.addColorStop(0.5, "#8b95a1");
      g.addColorStop(1, "#555e69");
      ctx.fillStyle = g;
      ctx.fillRect(8, 8, 112, 112);
      ctx.strokeStyle = "#343a42";
      ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, 108, 108);
      // Shield
      ctx.fillStyle = "#c4281b";
      ctx.strokeStyle = "#f5cd2f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 28); ctx.lineTo(88, 28); ctx.lineTo(88, 66);
      ctx.quadraticCurveTo(88, 92, 64, 102);
      ctx.quadraticCurveTo(40, 92, 40, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cross on shield
      ctx.fillStyle = "#f5cd2f";
      ctx.fillRect(60, 34, 8, 58);
      ctx.fillRect(46, 54, 36, 8);
    } else if (id === "guest") {
      // Classic ROBLOX Guest front shirt graphic
      ctx.fillStyle = "#111419";
      ctx.fillRect(4, 4, 120, 120);
      ctx.save();
      ctx.translate(64, 52);
      ctx.rotate(-0.12);
      ctx.fillStyle = "#d92b22";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.fillRect(-48, -18, 96, 34);
      ctx.strokeRect(-48, -18, 96, 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 20px Impact, Arial Black, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ROBLOX", 0, 0);
      ctx.restore();
      ctx.fillStyle = "#b8c4d0";
      ctx.font = "700 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GUEST", 64, 98);
    } else if (id === "striker") {
      // 2007 Athletic #07 Striker Jersey
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(22, 10, 84, 108);
      ctx.fillStyle = "#0d69ab";
      ctx.fillRect(22, 10, 14, 108);
      ctx.fillRect(92, 10, 14, 108);
      ctx.fillStyle = "#1b2a34";
      ctx.font = "900 46px Impact, Arial Black, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("07", 64, 68);
    }
    ctx.restore();
  }

  var cachedGeneratedAssets = null;
  var cachedThumbUrls = {};

  function generateBuiltInTextureFiles() {
    if (cachedGeneratedAssets) return cachedGeneratedAssets;
    if (typeof document === "undefined") return [];

    var cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    var ctx = cv.getContext("2d");
    var files = [];

    for (var fi = 0; fi < FACES.length; fi++) {
      var f = FACES[fi];
      drawFaceOnCtx(ctx, f.id, 128);
      var fPng = canvasToPngBytes(cv);
      cachedThumbUrls["face:" + f.id] = fPng.dataUrl;
      if (!f.builtin && f.asset) {
        files.push({
          path: f.asset.replace(/^rbxasset:\/\//, ""),
          bytes: fPng.bytes,
          b64: fPng.b64
        });
      }
    }

    for (var ti = 0; ti < TSHIRTS.length; ti++) {
      var t = TSHIRTS[ti];
      if (t.id === "none" || t.id === "custom") continue;
      if (!t.builtin) {
        drawTshirtOnCtx(ctx, t.id, 128);
        var tPng = canvasToPngBytes(cv);
        cachedThumbUrls["tshirt:" + t.id] = tPng.dataUrl;
        if (t.asset && t.asset !== "__DEFAULT__") {
          files.push({
            path: t.asset.replace(/^rbxasset:\/\//, ""),
            bytes: tPng.bytes,
            b64: tPng.b64
          });
        }
      }
    }

    cachedGeneratedAssets = files;
    return files;
  }

  function convertImageFileToTshirt(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("No image selected."));
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Could not read image file.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Unsupported image format. Use PNG, JPG, GIF, or WebP.")); };
        img.onload = function () {
          // Encode at 96x96 or 128x128 so base64 stays compact (<24 KB) for localStorage + WebRTC sync
          var size = 96;
          var cv = document.createElement("canvas");
          cv.width = size;
          cv.height = size;
          var ctx = cv.getContext("2d");
          ctx.clearRect(0, 0, size, size);
          var scale = Math.min(size / img.width, size / img.height);
          var dw = Math.max(1, Math.round(img.width * scale));
          var dh = Math.max(1, Math.round(img.height * scale));
          ctx.drawImage(img, Math.round((size - dw) * 0.5), Math.round((size - dh) * 0.5), dw, dh);
          var png = canvasToPngBytes(cv);
          if (png.b64.length > 60000) {
            // Re-encode at 64x64 if extremely noisy photograph
            cv.width = 64; cv.height = 64;
            ctx = cv.getContext("2d");
            scale = Math.min(64 / img.width, 64 / img.height);
            dw = Math.max(1, Math.round(img.width * scale));
            dh = Math.max(1, Math.round(img.height * scale));
            ctx.drawImage(img, Math.round((64 - dw) * 0.5), Math.round((64 - dh) * 0.5), dw, dh);
            png = canvasToPngBytes(cv);
          }
          var id = "custom_" + fnv1aHex(png.b64) + ".png";
          resolve({
            id: id,
            path: "textures/avatar/" + id,
            b64: png.b64,
            bytes: png.bytes,
            dataUrl: png.dataUrl
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Persistence ---------- */
  function loadSavedAvatar() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (raw) return sanitizeAvatar(JSON.parse(raw));
    } catch (e) {}
    return defaultAvatar();
  }

  function saveAvatar(av) {
    var clean = sanitizeAvatar(av);
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }

  /* ---------- Interactive 3D Canvas Turntable Preview Renderer ---------- */
  function createTurntableRenderer(canvas) {
    var ctx = canvas.getContext("2d");
    var yaw = 0.42;
    var pitch = 0.16;
    var autoSpin = true;
    var walkAnim = true;
    var dragging = false;
    var lastX = 0, lastY = 0;
    var rafId = 0;
    var running = false;
    var avatar = defaultAvatar();
    var imgCache = {};

    function getImg(src) {
      if (!src) return null;
      if (imgCache[src]) return imgCache[src].complete ? imgCache[src] : null;
      var im = new Image();
      im.src = src;
      imgCache[src] = im;
      return null;
    }

    canvas.addEventListener("pointerdown", function (e) {
      dragging = true;
      autoSpin = false;
      lastX = e.clientX;
      lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.014;
      pitch = Math.max(-0.55, Math.min(0.65, pitch + (e.clientY - lastY) * 0.01));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    function endDrag() { dragging = false; }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    function rotVec(x, y, z, rx, ry, rz) {
      // Local rotation (rx, ry, rz)
      if (rz) { var cz = Math.cos(rz), sz = Math.sin(rz), nx = x * cz - y * sz; y = x * sz + y * cz; x = nx; }
      if (rx) { var cx = Math.cos(rx), sx = Math.sin(rx), ny = y * cx - z * sx; z = y * sx + z * cx; y = ny; }
      if (ry) { var cy = Math.cos(ry), sy = Math.sin(ry), nx2 = x * cy + z * sy; z = -x * sy + z * cy; x = nx2; }
      return [x, y, z];
    }

    function camTransform(wx, wy, wz, cy, sy, cp, sp) {
      // Note: OpenRBX front of character is -Z! Rotate so yaw=0 faces camera (+Z toward viewer):
      var tx = -wx, ty = wy - 2.65, tz = -wz;
      var rx = tx * cy + tz * sy;
      var rz = -tx * sy + tz * cy;
      var ry = ty * cp - rz * sp;
      var rz2 = ty * sp + rz * cp;
      return [rx, ry, rz2];
    }

    function shadeRgb(rgb, nx, ny, nz, refl) {
      // Classic 2007 G3D sun light direction + sky ambient + specular highlight
      var lx = 0.42, ly = 0.76, lz = 0.49;
      var ndotl = Math.max(0, nx * lx + ny * ly + nz * lz);
      var diff = 0.50 + 0.54 * ndotl;
      var spec = 0;
      if (refl > 0 || ndotl > 0.2) {
        var hx = lx * 0.5, hy = ly * 0.5, hz = (lz + 1) * 0.5;
        var hlen = Math.hypot(hx, hy, hz) || 1;
        var nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hlen);
        spec = Math.pow(nh, refl > 0.3 ? 12 : 22) * (0.14 + refl * 0.85);
      }
      var r = Math.min(255, Math.round(rgb[0] * diff + 255 * spec + refl * 38));
      var g = Math.min(255, Math.round(rgb[1] * diff + 255 * spec + refl * 42));
      var b = Math.min(255, Math.round(rgb[2] * diff + 255 * spec + refl * 48));
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    function buildBoxQuads(out, cx, cy0, cz, sx, sy, sz, rgb, opts) {
      opts = opts || {};
      var rx = opts.rx || 0, ry = opts.ry || 0, rz = opts.rz || 0;
      var px = opts.px || 0, py = opts.py || 0, pz = opts.pz || 0; // pivot offset before translation
      var hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      var corners = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
      ].map(function (c) {
        var v = rotVec(c[0] + px, c[1] + py, c[2] + pz, rx, ry, rz);
        return [v[0] + cx, v[1] + cy0, v[2] + cz];
      });
      var faces = [
        { idx: [0, 1, 2, 3], n: [0, 0, -1], tag: "front" },
        { idx: [5, 4, 7, 6], n: [0, 0, 1], tag: "back" },
        { idx: [4, 0, 3, 7], n: [-1, 0, 0], tag: "left" },
        { idx: [1, 5, 6, 2], n: [1, 0, 0], tag: "right" },
        { idx: [3, 2, 6, 7], n: [0, 1, 0], tag: "top" },
        { idx: [4, 5, 1, 0], n: [0, -1, 0], tag: "bottom" }
      ];
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        var rn = rotVec(f.n[0], f.n[1], f.n[2], rx, ry, rz);
        out.push({
          pts: [corners[f.idx[0]], corners[f.idx[1]], corners[f.idx[2]], corners[f.idx[3]]],
          n: rn,
          rgb: rgb,
          alpha: opts.alpha != null ? opts.alpha : 1,
          refl: opts.refl || 0,
          decal: f.tag === "front" ? opts.frontDecal : null
        });
      }
    }

    function buildCylYQuads(out, cx, cy0, cz, rxRadius, height, rzRadius, segs, rgb, opts) {
      opts = opts || {};
      var rx = opts.rx || 0, ry = opts.ry || 0, rz = opts.rz || 0;
      var hy = height * 0.5;
      var topRing = [], botRing = [];
      for (var i = 0; i < segs; i++) {
        var a = (i / segs) * Math.PI * 2;
        var lx = Math.sin(a) * rxRadius, lz = -Math.cos(a) * rzRadius;
        var vt = rotVec(lx, hy, lz, rx, ry, rz);
        var vb = rotVec(lx, -hy, lz, rx, ry, rz);
        topRing.push([vt[0] + cx, vt[1] + cy0, vt[2] + cz]);
        botRing.push([vb[0] + cx, vb[1] + cy0, vb[2] + cz]);
      }
      for (var j = 0; j < segs; j++) {
        var j2 = (j + 1) % segs;
        var am = ((j + 0.5) / segs) * Math.PI * 2;
        var rn = rotVec(Math.sin(am), 0, -Math.cos(am), rx, ry, rz);
        out.push({
          pts: [botRing[j], botRing[j2], topRing[j2], topRing[j]],
          n: rn,
          rgb: rgb,
          alpha: opts.alpha != null ? opts.alpha : 1,
          refl: opts.refl || 0,
          decal: (opts.frontDecal && j === 0) ? opts.frontDecal : null
        });
      }
      // Top & bottom caps as fan quads
      var tc = rotVec(0, hy, 0, rx, ry, rz);
      tc = [tc[0] + cx, tc[1] + cy0, tc[2] + cz];
      var tn = rotVec(0, 1, 0, rx, ry, rz);
      for (var k = 0; k < segs; k += 2) {
        var k1 = (k + 1) % segs, k2 = (k + 2) % segs;
        out.push({ pts: [tc, topRing[k], topRing[k1], topRing[k2]], n: tn, rgb: rgb, alpha: opts.alpha != null ? opts.alpha : 1, refl: opts.refl || 0 });
      }
    }

    function resolveFaceImgUrl(av) {
      if (av.face === "faceless") return null;
      if (av.face === "classic") return "content/textures/face.png";
      return cachedThumbUrls["face:" + av.face] || null;
    }

    function resolveTeeImgUrl(av) {
      if (av.tshirt === "none") return null;
      if (av.tshirt === "custom" && av.customTshirtB64) return "data:image/png;base64," + av.customTshirtB64;
      if (av.tshirt === "sword") return "content/textures/Sword128.png";
      if (av.tshirt === "rocket") return "content/textures/RocketBoots.png";
      if (av.tshirt === "firewand") return "content/textures/FireWand.png";
      return cachedThumbUrls["tshirt:" + av.tshirt] || null;
    }

    function renderFrame(ts) {
      if (!running) return;
      var w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Retro 2007 sky/baseplate backdrop inside preview canvas
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#1c3352");
      bg.addColorStop(0.62, "#2e5480");
      bg.addColorStop(0.63, "#274d28");
      bg.addColorStop(1, "#19331a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (autoSpin && !dragging) yaw += 0.011;
      var swing = walkAnim ? Math.sin((ts || 0) * 0.0045) * 0.36 : 0;

      var cy = Math.cos(yaw), sy = Math.sin(yaw);
      var cp = Math.cos(pitch), sp = Math.sin(pitch);

      var refl = getFinishInfo(avatar.finish).reflectance;
      var cHead = getColorInfo(avatar.headColor).rgb;
      var cTorso = getColorInfo(avatar.torsoColor).rgb;
      var cLArm = getColorInfo(avatar.leftArmColor).rgb;
      var cRArm = getColorInfo(avatar.rightArmColor).rgb;
      var cLLeg = getColorInfo(avatar.leftLegColor).rgb;
      var cRLeg = getColorInfo(avatar.rightLegColor).rgb;
      var cHat = getColorInfo(avatar.hatColor).rgb;

      var quads = [];

      // Green baseplate pedestal
      buildBoxQuads(quads, 0, -0.18, 0, 3.8, 0.36, 3.8, [75, 151, 74], { refl: 0 });
      buildBoxQuads(quads, 0, 0.02, 0, 2.8, 0.08, 2.8, [163, 162, 164], { refl: 0 });

      // Legs (pivot at hip y=2.0)
      buildBoxQuads(quads, -0.5, 2.0, 0, 1.0, 2.0, 1.0, cRLeg, { py: -1.0, rx: swing, refl: refl });
      buildBoxQuads(quads, 0.5, 2.0, 0, 1.0, 2.0, 1.0, cLLeg, { py: -1.0, rx: -swing, refl: refl });

      // Torso (center y=3.0)
      var teeImg = getImg(resolveTeeImgUrl(avatar));
      buildBoxQuads(quads, 0, 3.0, 0, 2.0, 2.0, 1.0, cTorso, { refl: refl, frontDecal: teeImg });

      // Arms (pivot at shoulder y=3.8)
      buildBoxQuads(quads, -1.5, 3.8, 0, 1.0, 2.0, 1.0, cRArm, { py: -0.8, rx: -swing, refl: refl });
      buildBoxQuads(quads, 1.5, 3.8, 0, 1.0, 2.0, 1.0, cLArm, { py: -0.8, rx: swing, refl: refl });

      // Head (center y=4.62)
      var hs = getHeadShapeInfo(avatar.headShape);
      var faceImg = getImg(resolveFaceImgUrl(avatar));
      var hScale = avatar.headShape === "bighead" ? 1.72 : (avatar.headShape === "peabrain" ? 0.82 : 1.25);
      if (avatar.headShape === "blockhead") {
        buildBoxQuads(quads, 0, 4.62, 0, 1.25, 1.25, 1.25, cHead, { refl: refl, frontDecal: faceImg });
      } else {
        buildCylYQuads(quads, 0, 4.62, 0, hScale * 0.52, hScale, hScale * 0.52, 12, cHead, { refl: refl });
        if (faceImg) {
          var fw = hScale * 0.44, fz = -hScale * 0.53;
          quads.push({
            pts: [[fw, 4.62 - fw, fz], [-fw, 4.62 - fw, fz], [-fw, 4.62 + fw, fz], [fw, 4.62 + fw, fz]],
            n: [0, 0, -1],
            rgb: cHead,
            alpha: 0,
            decal: faceImg
          });
        }
      }

      // Hat preview geometry on top of Head
      var hatBaseY = 5.20 + hs.hatLift;
      var hatId = avatar.hat;
      if (hatId === "tophat") {
        buildCylYQuads(quads, 0, hatBaseY + 0.04, 0, 1.12, 0.14, 1.12, 12, [27, 42, 52], {});
        buildCylYQuads(quads, 0, hatBaseY + 0.20, 0, 0.72, 0.22, 0.72, 12, cHat, {});
        buildCylYQuads(quads, 0, hatBaseY + 0.68, 0, 0.69, 0.96, 0.69, 12, [27, 42, 52], {});
      } else if (hatId === "hardhat") {
        buildCylYQuads(quads, 0, hatBaseY + 0.18, 0, 0.78, 0.68, 0.82, 12, cHat, { refl: 0.15 });
        buildBoxQuads(quads, 0, hatBaseY - 0.02, -0.64, 1.28, 0.12, 0.68, cHat, {});
        buildBoxQuads(quads, 0, hatBaseY + 0.54, 0, 0.26, 0.20, 1.38, cHat, {});
      } else if (hatId === "cap") {
        var billRgb = avatar.hatColor === 26 ? [99, 95, 97] : [27, 42, 52];
        buildCylYQuads(quads, 0, hatBaseY + 0.12, 0, 0.72, 0.56, 0.74, 12, cHat, {});
        buildBoxQuads(quads, 0, hatBaseY - 0.05, -0.70, 1.16, 0.11, 0.82, billRgb, {});
      } else if (hatId === "crown") {
        buildCylYQuads(quads, 0, hatBaseY + 0.16, 0, 0.74, 0.42, 0.74, 12, [245, 205, 47], { refl: 0.35 });
        for (var spIdx = 0; spIdx < 4; spIdx++) {
          var sa = spIdx * Math.PI * 0.5;
          buildBoxQuads(quads, Math.sin(sa) * 0.62, hatBaseY + 0.48, -Math.cos(sa) * 0.62, 0.26, 0.40, 0.20, [245, 205, 47], { ry: sa, refl: 0.35 });
          buildBoxQuads(quads, Math.sin(sa) * 0.72, hatBaseY + 0.18, -Math.cos(sa) * 0.72, 0.20, 0.20, 0.14, cHat, { ry: sa });
        }
      } else if (hatId === "domino") {
        var pipRgb = (avatar.hatColor === 26 || avatar.hatColor === 199) ? [242, 243, 242] : [27, 42, 52];
        buildBoxQuads(quads, -0.82, hatBaseY + 0.22, 0, 0.20, 1.28, 0.74, cHat, {});
        buildBoxQuads(quads, 0.82, hatBaseY + 0.22, 0, 0.20, 1.28, 0.74, cHat, {});
        buildBoxQuads(quads, 0, hatBaseY + 0.48, 0.78, 0.74, 1.28, 0.20, cHat, {});
        buildBoxQuads(quads, -0.84, hatBaseY + 0.22, 0, 0.22, 0.08, 0.64, pipRgb, {});
        buildBoxQuads(quads, 0.84, hatBaseY + 0.22, 0, 0.22, 0.08, 0.64, pipRgb, {});
      } else if (hatId === "wizard") {
        buildCylYQuads(quads, 0, hatBaseY + 0.02, 0, 1.25, 0.12, 1.25, 12, cHat, {});
        buildCylYQuads(quads, 0, hatBaseY + 0.16, 0, 0.74, 0.20, 0.74, 12, [245, 205, 47], {});
        buildCylYQuads(quads, 0, hatBaseY + 0.52, 0.05, 0.54, 0.58, 0.54, 10, cHat, {});
        buildCylYQuads(quads, 0, hatBaseY + 0.98, 0.14, 0.34, 0.54, 0.34, 10, cHat, {});
        buildCylYQuads(quads, 0, hatBaseY + 1.36, 0.24, 0.16, 0.42, 0.16, 8, cHat, {});
      } else if (hatId === "knight") {
        buildCylYQuads(quads, 0, hatBaseY - 0.35, 0, 0.76, 1.32, 0.76, 12, [163, 162, 164], { refl: 0.32 });
        buildBoxQuads(quads, 0, hatBaseY + 0.48, 0.06, 0.24, 0.52, 1.32, cHat, {});
      } else if (hatId === "space") {
        buildCylYQuads(quads, 0, hatBaseY - 0.56, 0, 1.02, 1.85, 1.02, 12, cHat, { alpha: 0.46, refl: 0.3 });
      } else if (hatId === "ninja") {
        buildCylYQuads(quads, 0, hatBaseY - 0.32, 0, 0.69, 0.32, 0.69, 12, cHat, {});
        buildBoxQuads(quads, 0, hatBaseY - 0.32, -0.70, 0.76, 0.24, 0.10, [180, 188, 196], { refl: 0.45 });
        buildBoxQuads(quads, -0.18, hatBaseY - 0.64, 0.88, 0.18, 0.68, 0.10, cHat, { rx: 0.5 });
        buildBoxQuads(quads, 0.18, hatBaseY - 0.62, 0.88, 0.18, 0.64, 0.10, cHat, { rx: 0.45 });
      } else if (hatId === "beanie") {
        buildCylYQuads(quads, 0, hatBaseY + 0.10, 0, 0.72, 0.56, 0.72, 12, cHat, {});
        buildBoxQuads(quads, 0, hatBaseY + 0.52, 0, 1.34, 0.08, 0.22, [196, 40, 27], { ry: (ts || 0) * 0.01 });
      } else if (hatId === "halo") {
        for (var hi2 = 0; hi2 < 8; hi2++) {
          var ha = hi2 * Math.PI * 0.25;
          buildBoxQuads(quads, Math.sin(ha) * 0.60, hatBaseY + 0.62, -Math.cos(ha) * 0.60, 0.52, 0.14, 0.16, cHat, { ry: ha, refl: 0.35 });
        }
      } else if (hatId === "viking") {
        buildCylYQuads(quads, 0, hatBaseY + 0.10, 0, 0.74, 0.60, 0.74, 12, cHat, { refl: 0.2 });
        buildBoxQuads(quads, -0.92, hatBaseY + 0.36, 0, 0.26, 0.72, 0.26, [242, 243, 242], { rz: -0.45 });
        buildBoxQuads(quads, 0.92, hatBaseY + 0.36, 0, 0.26, 0.72, 0.26, [242, 243, 242], { rz: 0.45 });
      }

      // Project & painter's sort
      var fov = Math.min(w, h) * 1.18;
      var camDist = 8.4;
      var projected = [];
      for (var qi = 0; qi < quads.length; qi++) {
        var q = quads[qi];
        var rn = camTransform(q.n[0], q.n[1] + 2.65, q.n[2], cy, sy, cp, sp);
        // Backface cull opaque quads (except decals/translucent)
        if (q.alpha === 1 && !q.decal && rn[2] < -0.18) continue;

        var screenPts = [];
        var zSum = 0;
        var behind = false;
        for (var pi = 0; pi < 4; pi++) {
          var cv3 = camTransform(q.pts[pi][0], q.pts[pi][1], q.pts[pi][2], cy, sy, cp, sp);
          var depth = camDist - cv3[2];
          if (depth < 0.8) { behind = true; break; }
          var scale = fov / depth;
          screenPts.push([w * 0.5 + cv3[0] * scale, h * 0.54 - cv3[1] * scale]);
          zSum += cv3[2];
        }
        if (behind) continue;
        // Translucent shells sort slightly towards front
        var sortKey = zSum * 0.25 + (q.alpha < 1 ? 0.35 : 0) + (q.alpha === 0 ? 0.08 : 0);
        projected.push({ q: q, pts: screenPts, z: sortKey, cz: rn[2] });
      }

      projected.sort(function (a, b) { return a.z - b.z; });

      for (var di = 0; di < projected.length; di++) {
        var item = projected[di];
        var pts = item.pts;
        var qq = item.q;
        if (qq.alpha > 0) {
          ctx.save();
          ctx.globalAlpha = qq.alpha;
          ctx.fillStyle = shadeRgb(qq.rgb, qq.n[0], qq.n[1], qq.n[2], qq.refl);
          ctx.strokeStyle = "rgba(10, 14, 20, 0.22)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          ctx.lineTo(pts[1][0], pts[1][1]);
          ctx.lineTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[3][0], pts[3][1]);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        if (qq.decal && item.cz > -0.05) {
          // Affine-mapped decal quad (2-triangle clip)
          var p0 = pts[3], p1 = pts[2], p2 = pts[1], p3 = pts[0]; // top-left, top-right, bottom-right, bottom-left
          var iw = qq.decal.width || 128, ih = qq.decal.height || 128;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]);
          ctx.closePath(); ctx.clip();
          ctx.transform(
            (p1[0] - p0[0]) / iw, (p1[1] - p0[1]) / iw,
            (p2[0] - p1[0]) / ih, (p2[1] - p1[1]) / ih,
            p0[0], p0[1]
          );
          ctx.drawImage(qq.decal, 0, 0, iw, ih);
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]);
          ctx.closePath(); ctx.clip();
          ctx.transform(
            (p2[0] - p3[0]) / iw, (p2[1] - p3[1]) / iw,
            (p3[0] - p0[0]) / ih, (p3[1] - p0[1]) / ih,
            p0[0], p0[1]
          );
          ctx.drawImage(qq.decal, 0, 0, iw, ih);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    }

    return {
      setAvatar: function (av) { avatar = sanitizeAvatar(av); },
      setWalkAnim: function (on) { walkAnim = !!on; },
      getWalkAnim: function () { return walkAnim; },
      resetView: function () { yaw = 0.42; pitch = 0.16; autoSpin = true; },
      start: function () {
        if (running) return;
        running = true;
        rafId = requestAnimationFrame(renderFrame);
      },
      stop: function () {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      }
    };
  }

  root.OPENRBX_AVATAR = {
    BRICK_COLORS: BRICK_COLORS,
    HEAD_SHAPES: HEAD_SHAPES,
    FINISHES: FINISHES,
    FACES: FACES,
    TSHIRTS: TSHIRTS,
    HATS: HATS,
    PRESETS: PRESETS,
    defaultAvatar: defaultAvatar,
    sanitizeAvatar: sanitizeAvatar,
    randomizeAvatar: randomizeAvatar,
    getColorInfo: getColorInfo,
    getHeadShapeInfo: getHeadShapeInfo,
    getFinishInfo: getFinishInfo,
    getFaceInfo: getFaceInfo,
    getTshirtInfo: getTshirtInfo,
    buildApplyAvatarLua: buildApplyAvatarLua,
    generateBuiltInTextureFiles: generateBuiltInTextureFiles,
    convertImageFileToTshirt: convertImageFileToTshirt,
    loadSavedAvatar: loadSavedAvatar,
    saveAvatar: saveAvatar,
    createTurntableRenderer: createTurntableRenderer,
    b64ToBytes: b64ToBytes,
    getThumbUrl: function (key) {
      generateBuiltInTextureFiles();
      return cachedThumbUrls[key] || "";
    }
  };
})(typeof self !== "undefined" ? self : (typeof globalThis !== "undefined" ? globalThis : this));
