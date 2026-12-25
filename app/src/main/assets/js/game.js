(function(global) {
  'use strict';

  // ==================== CONSTANTS & PRODUCT CATALOG ====================
  var STORAGE_KEY_SAVE = 'indomaret_life3d_save_v1';
  var STORAGE_KEY_SETTINGS = 'indomaret_life3d_settings_v1';

  var PRODUCTS = [
    { id: 'indomie', name: 'Indomie Goreng', price: 3500, cost: 2400, shelfId: 'mie', color: 0xeab308 },
    { id: 'chitato', name: 'Chitato BBQ', price: 11500, cost: 8000, shelfId: 'snack', color: 0xdc2626 },
    { id: 'roti', name: 'Roti Sobek Cokelat', price: 13000, cost: 9000, shelfId: 'snack', color: 0xd97706 },
    { id: 'teh', name: 'Teh Pucuk Dingin', price: 4500, cost: 2900, shelfId: 'chiller', color: 0x92400e },
    { id: 'aqua', name: 'Air Mineral 600ml', price: 4000, cost: 2300, shelfId: 'chiller', color: 0x38bdf8 },
    { id: 'kopi', name: 'Kopi Susu Botol', price: 8500, cost: 5800, shelfId: 'chiller', color: 0x78350f },
    { id: 'eskrim', name: 'Es Krim Cornetto', price: 7000, cost: 4500, shelfId: 'freezer', color: 0xec4899 },
    { id: 'minyak', name: 'Minyak Goreng 1L', price: 17500, cost: 13500, shelfId: 'sembako', color: 0xf59e0b },
    { id: 'sabun', name: 'Sabun Cair 450ml', price: 22000, cost: 16500, shelfId: 'home', color: 0x06b6d4 }
  ];

  var UPGRADES = [
    { id: 'fastScan', name: 'Scanner Laser Turbo', desc: 'Otomatis scan 2x lebih cepat + bonus tip Rp 1.000', price: 150000 },
    { id: 'promoJSM', name: 'Spanduk Promo JSM', desc: 'Pelanggan datang 35% lebih ramai & belanja lebih banyak', price: 220000 },
    { id: 'autoCashier', name: 'Asisten Kasir Shift', desc: 'Rekan kasir ikut melayani antrean otomatis', price: 450000 },
    { id: 'energyCoffee', name: 'Mesin Kopi Point', desc: 'Stamina hemat 40% & isi penuh seketika', price: 180000 }
  ];

  // ==================== GLOBAL STATE ====================
  var settings = loadSettings();
  var saveData = loadSaveData();
  var audio = new global.AudioEngine();
  var cloudSync = new global.CloudSync();
  var autoSyncTimer = null;

  var scene, camera, renderer, clock;
  var sunLight, hemiLight, storeLights = [], neonLights = [], streetLampLights = [];
  var floorMaterial = null;
  var skyMesh = null, sunOrb = null;
  var slidingDoorL = null, slidingDoorR = null;
  var doorOpenAmount = 0;
  var doorChimeCooldown = 0;

  var shelves = [];      // { id, label, pos, stock, maxStock, itemMeshes: [] }
  var spills = [];       // { mesh, pos, active }
  var trees = [];        // { group, phase }
  var clouds = [];       // { mesh, speed }
  var trafficCars = [];  // { mesh, dir, laneZ, speed }
  var npcs = [];         // realistic human shoppers
  var jukirNpc = null;
  var assistantNpc = null;

  var appMode = 'intro'; // 'intro' | 'menu' | 'playing' | 'paused'
  var cameraMode = 'first'; // 'first' | 'third'
  var player = {
    pos: new THREE.Vector3(0, 0, 3.6),
    yaw: Math.PI,
    pitch: 0,
    speed: 3.8,
    sprint: false,
    carryingBox: false,
    stepTimer: 0,
    avatar: null
  };

  var joyState = { active: false, id: null, dx: 0, dy: 0 };
  var lookState = { active: false, id: null, lastX: 0, lastY: 0 };
  var keys = {};

  var activeInteractable = null;
  var activePosCustomer = null;
  var posState = null;

  var introProgress = 0;
  var introCameraAngle = 0.55;
  var spawnTimer = 2.0;
  var spillTimer = 35.0;
  var fpsFrames = 0;
  var fpsAcc = 0;

  // Store bounds & simple AABB colliders for smooth collision
  var colliders = [];

  function loadSettings() {
    var def = {
      musicVol: 0.55,
      sfxVol: 0.80,
      ambientVol: 0.45,
      graphics: 'medium',
      sensitivity: 1.0,
      showFps: false
    };
    try {
      var raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in def) {
          if (parsed[k] !== undefined) def[k] = parsed[k];
        }
      }
    } catch (e) {}
    return def;
  }

  function persistSettings() {
    try { localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings)); } catch (e) {}
  }

  function loadSaveData() {
    var def = {
      storeName: 'Indomaret Cabang Utama',
      money: 250000,
      day: 1,
      timeMinutes: 7 * 60, // 07:00
      rating: 4.7,
      energy: 100,
      warehouseCrates: 8,
      customersServed: 0,
      todayIncome: 0,
      todayServed: 0,
      totalRevenue: 0,
      shelvesStock: { mie: 10, snack: 10, sembako: 10, home: 10, chiller: 10, freezer: 10 },
      updatedAt: '',
      upgrades: {
        fastScan: false,
        promoJSM: false,
        autoCashier: false,
        energyCoffee: false
      }
    };
    try {
      var raw = localStorage.getItem(STORAGE_KEY_SAVE);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in def) {
          if (parsed[k] !== undefined) def[k] = parsed[k];
        }
      }
    } catch (e) {}
    return def;
  }

  function snapshotShelvesStock() {
    var map = {};
    for (var i = 0; i < shelves.length; i++) {
      map[shelves[i].id] = shelves[i].stock;
    }
    if (shelves.length > 0) saveData.shelvesStock = map;
  }

  function applyShelvesStockFromSave() {
    if (!saveData.shelvesStock) return;
    for (var i = 0; i < shelves.length; i++) {
      var sh = shelves[i];
      if (typeof saveData.shelvesStock[sh.id] === 'number') {
        sh.stock = Math.max(0, Math.min(sh.maxStock, saveData.shelvesStock[sh.id]));
        refreshShelfVisuals(sh);
      }
    }
  }

  function persistSave(immediateCloud) {
    snapshotShelvesStock();
    saveData.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY_SAVE, JSON.stringify(saveData)); } catch (e) {}
    if (cloudSync) {
      cloudSync.scheduleSave(saveData, !!immediateCloud);
    }
  }

  function applyLoadedCloudData(remoteData) {
    if (!remoteData) return;
    saveData.storeName = remoteData.storeName || saveData.storeName;
    saveData.money = remoteData.money;
    saveData.day = remoteData.day;
    saveData.timeMinutes = remoteData.timeMinutes;
    saveData.rating = remoteData.rating;
    saveData.energy = remoteData.energy;
    saveData.warehouseCrates = remoteData.warehouseCrates;
    saveData.customersServed = remoteData.customersServed;
    saveData.todayIncome = remoteData.todayIncome;
    saveData.todayServed = remoteData.todayServed;
    saveData.totalRevenue = remoteData.totalRevenue || 0;
    saveData.upgrades = Object.assign(
      { fastScan: false, promoJSM: false, autoCashier: false, energyCoffee: false },
      remoteData.upgrades || {}
    );
    if (remoteData.shelvesStock) saveData.shelvesStock = remoteData.shelvesStock;
    saveData.updatedAt = remoteData.updatedAt || new Date().toISOString();

    try { localStorage.setItem(STORAGE_KEY_SAVE, JSON.stringify(saveData)); } catch (e) {}
    applyShelvesStockFromSave();
    if (assistantNpc) assistantNpc.root.visible = !!saveData.upgrades.autoCashier;
    updateHud();
  }

  function syncCloudOnStartup() {
    if (!cloudSync) return;
    cloudSync.pullFromCloud().then(function(res) {
      if (res && res.ok && res.found && res.data) {
        var localTime = saveData.updatedAt ? Date.parse(saveData.updatedAt) : 0;
        var remoteTime = res.data.updatedAt ? Date.parse(res.data.updatedAt) : 0;
        // Gunakan data Cloud jika lebih baru atau progres lebih tinggi
        if (remoteTime >= localTime || res.data.customersServed > saveData.customersServed) {
          applyLoadedCloudData(res.data);
          showToast('Data toko dipulihkan otomatis dari Cloud!');
        } else {
          cloudSync.scheduleSave(saveData, true);
        }
      } else if (res && res.ok && !res.found) {
        // Akun baru di database -> buat baris awal di Cloud
        cloudSync.scheduleSave(saveData, true);
      }
    });
  }

  function formatRp(num) {
    return 'Rp ' + Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function showToast(msg) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function() {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2800);
  }

  // ==================== THREE.JS SCENE SETUP ====================
  function initThree() {
    var canvas = document.getElementById('game-canvas');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(window.innerWidth, window.innerHeight);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.Fog(0xbae6fd, 28, 95);

    camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.12, 180);
    clock = new THREE.Clock();

    // Lighting
    hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.78);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    sunLight.position.set(18, 28, 22);
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    buildSkyAndClouds();
    buildWorld();
    buildPlayerAvatar();
    applyGraphicsQuality(settings.graphics, true);

    window.addEventListener('resize', onWindowResize);
  }

  function onWindowResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ==================== GRAPHICS QUALITY ENGINE ====================
  function applyGraphicsQuality(level, silent) {
    settings.graphics = level;
    persistSettings();

    var dpr = window.devicePixelRatio || 1;
    if (level === 'low') {
      renderer.setPixelRatio(Math.min(dpr, 0.75));
      renderer.shadowMap.enabled = false;
      sunLight.castShadow = false;
      scene.fog.near = 22;
      scene.fog.far = 62;
      if (floorMaterial) { floorMaterial.roughness = 0.78; floorMaterial.metalness = 0.0; }
      setPointLightsVisible(false);
      setTrafficDensity(3);
    } else if (level === 'medium') {
      renderer.setPixelRatio(Math.min(dpr, 1.25));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      scene.fog.near = 30;
      scene.fog.far = 92;
      if (floorMaterial) { floorMaterial.roughness = 0.45; floorMaterial.metalness = 0.08; }
      setPointLightsVisible(true, 0.85);
      setTrafficDensity(5);
    } else {
      // HIGH
      renderer.setPixelRatio(Math.min(dpr, 2.0));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      scene.fog.near = 40;
      scene.fog.far = 140;
      if (floorMaterial) { floorMaterial.roughness = 0.22; floorMaterial.metalness = 0.16; }
      setPointLightsVisible(true, 1.2);
      setTrafficDensity(7);
    }

    updateSettingsUI();
    if (!silent) {
      var labels = { low: 'RENDAH (Lancar 60 FPS)', medium: 'SEDANG (Seimbang)', high: 'TINGGI (Ultra Realistis)' };
      showToast('Grafik diubah ke: ' + (labels[level] || level));
    }
  }

  function setPointLightsVisible(visible, intensityScale) {
    var scale = intensityScale || 1;
    for (var i = 0; i < storeLights.length; i++) {
      storeLights[i].visible = visible;
      storeLights[i].intensity = 0.65 * scale;
    }
    for (var j = 0; j < neonLights.length; j++) {
      neonLights[j].visible = visible;
    }
  }

  function setTrafficDensity(count) {
    for (var i = 0; i < trafficCars.length; i++) {
      trafficCars[i].mesh.visible = i < count;
    }
  }

  // ==================== SKY, SUN & CLOUDS ====================
  function buildSkyAndClouds() {
    sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    sunOrb.position.set(22, 32, -26);
    scene.add(sunOrb);

    var cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    for (var i = 0; i < 10; i++) {
      var cg = new THREE.Group();
      for (var p = 0; p < 3; p++) {
        var puff = new THREE.Mesh(new THREE.SphereGeometry(2.0 + Math.random() * 1.4, 10, 8), cloudMat);
        puff.position.set((p - 1) * 2.1, Math.random() * 0.6, Math.random() * 1.0);
        puff.scale.set(1.2, 0.58, 0.9);
        cg.add(puff);
      }
      cg.position.set(-45 + Math.random() * 90, 22 + Math.random() * 8, -32 + Math.random() * 55);
      scene.add(cg);
      clouds.push({ mesh: cg, speed: 0.4 + Math.random() * 0.45 });
    }
  }

  // ==================== WORLD BUILDER (INDOMARET + STREET) ====================
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ });
  }

  function buildWorld() {
    var Tex = global.TexGen;

    // 1. Wide ground base (grass/neighborhood)
    var grassMat = new THREE.MeshStandardMaterial({ color: 0x4d7c46, roughness: 0.95 });
    var grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 140), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.04;
    grass.receiveShadow = true;
    scene.add(grass);

    // 2. Parking Lot (Paving Block)
    var pavingMat = new THREE.MeshStandardMaterial({ map: Tex.pavingBlock(), roughness: 0.85 });
    var parking = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), pavingMat);
    parking.rotation.x = -Math.PI / 2;
    parking.position.set(0, 0.0, 11.5);
    parking.receiveShadow = true;
    scene.add(parking);

    // Sidewalk curb between parking & road
    var curb = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.16, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
    );
    curb.position.set(0, 0.06, 18.8);
    curb.receiveShadow = true;
    scene.add(curb);

    // 3. Asphalt 2-Lane Road
    var roadMat = new THREE.MeshStandardMaterial({ map: Tex.asphaltRoad(), roughness: 0.82 });
    var road = new THREE.Mesh(new THREE.PlaneGeometry(140, 10), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 24.5);
    road.receiveShadow = true;
    scene.add(road);

    // 4. INDOMARET BUILDING (X: -7..7, Z: -7..5, Height: 4.2)
    floorMaterial = new THREE.MeshStandardMaterial({ map: Tex.ceramicFloor(), roughness: 0.42, metalness: 0.08 });
    var storeFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), floorMaterial);
    storeFloor.rotation.x = -Math.PI / 2;
    storeFloor.position.set(0, 0.02, -1);
    storeFloor.receiveShadow = true;
    scene.add(storeFloor);

    // Terrace front porch
    var porch = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.08, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.6 })
    );
    porch.position.set(0, 0.02, 6.0);
    porch.receiveShadow = true;
    scene.add(porch);

    // Welcome mat
    var matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.025, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.95 })
    );
    matMesh.position.set(0, 0.055, 5.4);
    scene.add(matMesh);

    var wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x0c4da2, roughness: 0.55 });
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.36
    });
    var frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });

    // Back Wall (Z = -7)
    var backWall = new THREE.Mesh(new THREE.BoxGeometry(14.2, 4.2, 0.25), wallMat);
    backWall.position.set(0, 2.1, -7);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);
    addCollider(-7.2, 7.2, -7.4, -6.7);

    // Left Wall (X = -7)
    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 12.2), wallMat);
    leftWall.position.set(-7, 2.1, -1);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);
    addCollider(-7.4, -6.7, -7.2, 5.2);

    // Right Wall (X = 7)
    var rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 12.2), wallMat);
    rightWall.position.set(7, 2.1, -1);
    rightWall.receiveShadow = true;
    rightWall.castShadow = true;
    scene.add(rightWall);
    addCollider(6.7, 7.4, -7.2, 5.2);

    // Front Glass Storefront (Z = 5) with 2.6m central automatic sliding door opening
    // Left glass window (X: -7..-1.3)
    var frontBaseL = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.75, 0.2), trimMat);
    frontBaseL.position.set(-4.15, 0.38, 5);
    scene.add(frontBaseL);
    var frontGlassL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.75, 0.06), glassMat);
    frontGlassL.position.set(-4.15, 2.12, 5);
    scene.add(frontGlassL);
    addCollider(-7.2, -1.35, 4.75, 5.25);

    // Right glass window (X: 1.3..7)
    var frontBaseR = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.75, 0.2), trimMat);
    frontBaseR.position.set(4.15, 0.38, 5);
    scene.add(frontBaseR);
    var frontGlassR = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.75, 0.06), glassMat);
    frontGlassR.position.set(4.15, 2.12, 5);
    scene.add(frontGlassR);
    addCollider(1.35, 7.2, 4.75, 5.25);

    // Upper header above door & windows
    var frontHeader = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.75, 0.24), wallMat);
    frontHeader.position.set(0, 3.85, 5);
    scene.add(frontHeader);

    // Automatic Sliding Glass Doors
    function makeDoorLeaf() {
      var g = new THREE.Group();
      var pane = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.68, 0.05), glassMat);
      g.add(pane);
      var fTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.07), frameMat);
      fTop.position.y = 1.34;
      g.add(fTop);
      var fBot = fTop.clone();
      fBot.position.y = -1.34;
      g.add(fBot);
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      stripe.position.y = -0.1;
      g.add(stripe);
      return g;
    }

    slidingDoorL = makeDoorLeaf();
    slidingDoorL.position.set(-0.65, 1.38, 4.98);
    scene.add(slidingDoorL);

    slidingDoorR = makeDoorLeaf();
    slidingDoorR.position.set(0.65, 1.38, 4.98);
    scene.add(slidingDoorR);

    // Ceiling & Roof Slab
    var ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.24, 12.8),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
    );
    ceiling.position.set(0, 4.28, -1);
    ceiling.castShadow = true;
    scene.add(ceiling);

    // Iconic Indomaret Roof Fascia Overhang + Illuminated Signboard
    var canopy = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 1.25, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0c4da2, roughness: 0.45 })
    );
    canopy.position.set(0, 4.55, 6.0);
    canopy.castShadow = true;
    scene.add(canopy);

    var signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(13.8, 1.15),
      new THREE.MeshStandardMaterial({
        map: Tex.indomaretSign(),
        emissive: 0xffffff,
        emissiveMap: Tex.indomaretSign(),
        emissiveIntensity: 0.35,
        roughness: 0.35
      })
    );
    signMesh.position.set(0, 4.55, 7.12);
    scene.add(signMesh);

    // Neon canopy light
    var signLight = new THREE.PointLight(0xe0f2fe, 0.9, 14);
    signLight.position.set(0, 3.8, 7.4);
    scene.add(signLight);
    neonLights.push(signLight);

    // Interior Ceiling LED Panels + Point Lights
    var ledMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    var ledCoords = [[-3.5, -3.2], [3.5, -3.2], [-3.5, 1.5], [3.5, 1.5]];
    for (var i = 0; i < ledCoords.length; i++) {
      var lx = ledCoords[i][0], lz = ledCoords[i][1];
      var panel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.45), ledMat);
      panel.position.set(lx, 4.14, lz);
      scene.add(panel);

      var pl = new THREE.PointLight(0xf8fafc, 0.65, 12);
      pl.position.set(lx, 3.85, lz);
      scene.add(pl);
      storeLights.push(pl);
    }

    // Wall-mounted AC Unit
    var acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.36, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    acUnit.position.set(4.5, 3.45, -6.72);
    scene.add(acUnit);

    // ==================== INTERIOR FIXTURES & REAL-TIME SHELVES ====================
    buildCashierCounter();
    buildGondolaShelf('mie', 'Rak Mie Instan', -1.8, -0.5, 0xfacc15, 0xeab308);
    buildGondolaShelf('snack', 'Rak Snack & Roti', 1.8, -0.5, 0xdc2626, 0xef4444);
    buildGondolaShelf('sembako', 'Rak Sembako & Minyak', 4.6, -0.5, 0xf59e0b, 0xd97706);
    buildGondolaShelf('home', 'Rak Sabun & Rumah', 4.6, 2.3, 0x06b6d4, 0x0891b2);
    buildBeverageChiller();
    buildIceCreamFreezer();
    buildStorageWarehouse();
    buildCoffeePantry();
    buildSpillSpots();

    // ==================== EXTERIOR PROPS, NEIGHBORHOOD & TRAFFIC ====================
    buildExteriorDetails();
    buildTreesAndRuko();
    buildTraffic();
    buildSpecialNpcs();
  }

  function buildCashierCounter() {
    var counterGroup = new THREE.Group();
    counterGroup.position.set(-4.4, 0, 2.1);
    scene.add(counterGroup);

    var baseMat = new THREE.MeshStandardMaterial({ color: 0x0c4da2, roughness: 0.45 });
    var topMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

    // L-shaped cashier counter
    var mainDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.98, 0.85), baseMat);
    mainDesk.position.set(0, 0.49, 0);
    mainDesk.castShadow = true;
    mainDesk.receiveShadow = true;
    counterGroup.add(mainDesk);

    var counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 0.94), topMat);
    counterTop.position.set(0, 1.0, 0);
    counterGroup.add(counterTop);

    var yellowAccent = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.12, 0.87), trimMat);
    yellowAccent.position.set(0, 0.86, 0);
    counterGroup.add(yellowAccent);

    // POS Monitor
    var monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    monitorStand.position.set(-0.3, 1.14, 0);
    counterGroup.add(monitorStand);

    var monitor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.05), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    monitor.position.set(-0.3, 1.36, 0);
    counterGroup.add(monitor);

    var screen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.30), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    screen.position.set(-0.3, 1.36, -0.028);
    screen.rotation.y = Math.PI;
    counterGroup.add(screen);

    // Cash Drawer & Barcode Scanner
    var drawer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.42), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4 }));
    drawer.position.set(0.4, 1.08, 0.05);
    counterGroup.add(drawer);

    // QRIS Standee
    var qris = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.26, 0.03),
      new THREE.MeshStandardMaterial({ map: global.TexGen.qrisStandee(), roughness: 0.4 })
    );
    qris.position.set(1.05, 1.17, 0.24);
    counterGroup.add(qris);

    // Hanging KASIR header sign
    var kasirSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.45, 0.08),
      new THREE.MeshStandardMaterial({ map: global.TexGen.kasirHeader(), roughness: 0.4 })
    );
    kasirSign.position.set(0, 3.25, 0);
    counterGroup.add(kasirSign);

    addCollider(-6.15, -2.65, 1.55, 2.65);
  }

  function buildGondolaShelf(id, label, x, z, accentColor, itemColor) {
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var metalMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5, metalness: 0.2 });
    var accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45 });

    // Spine back panel
    var spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 2.4), metalMat);
    spine.position.y = 0.925;
    spine.castShadow = true;
    grp.add(spine);

    // Top price header
    var topSign = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 2.42), accentMat);
    topSign.position.y = 1.92;
    grp.add(topSign);

    var itemMeshes = [];
    var levels = [0.35, 0.82, 1.28];
    var palette = [itemColor, 0x22c55e, 0x3b82f6, 0xf97316, 0xec4899];

    for (var l = 0; l < levels.length; l++) {
      var board = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 2.38), metalMat);
      board.position.y = levels[l];
      board.receiveShadow = true;
      grp.add(board);

      // Populate real 3D product boxes on both sides
      for (var side = -1; side <= 1; side += 2) {
        for (var col = 0; col < 5; col++) {
          var pCol = palette[(l * 3 + col) % palette.length];
          var box = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.28, 0.34),
            new THREE.MeshStandardMaterial({ color: pCol, roughness: 0.45 })
          );
          box.position.set(side * 0.22, levels[l] + 0.165, -0.88 + col * 0.44);
          box.castShadow = true;
          grp.add(box);
          itemMeshes.push(box);
        }
      }
    }

    addCollider(x - 0.55, x + 0.55, z - 1.32, z + 1.32);

    shelves.push({
      id: id,
      label: label,
      pos: new THREE.Vector3(x, 0, z),
      browsePos: new THREE.Vector3(x + (x < 0 ? 1.05 : -1.05), 0, z),
      stock: 10,
      maxStock: 10,
      itemMeshes: itemMeshes
    });
  }

  function buildBeverageChiller() {
    var x = 1.6, z = -6.25;
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var body = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.35, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 })
    );
    body.position.y = 1.18;
    body.castShadow = true;
    grp.add(body);

    var innerBack = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 1.9),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    innerBack.position.set(0, 1.2, 0.42);
    grp.add(innerBack);

    var itemMeshes = [];
    var drinkCols = [0x38bdf8, 0x92400e, 0x22c55e, 0xdc2626, 0xfacc15];
    for (var row = 0; row < 3; row++) {
      var shelfY = 0.58 + row * 0.52;
      for (var c = 0; c < 10; c++) {
        var bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.065, 0.28, 8),
          new THREE.MeshStandardMaterial({ color: drinkCols[(row + c) % drinkCols.length], roughness: 0.2 })
        );
        bottle.position.set(-1.8 + c * 0.4, shelfY, 0.25);
        grp.add(bottle);
        itemMeshes.push(bottle);
      }
    }

    // Glass doors front
    var glass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.95),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.08 })
    );
    glass.position.set(0, 1.2, 0.49);
    grp.add(glass);

    // Chiller light
    var chillLight = new THREE.PointLight(0x7dd3fc, 0.55, 6);
    chillLight.position.set(x, 2.0, z + 0.9);
    scene.add(chillLight);
    storeLights.push(chillLight);

    addCollider(x - 2.3, x + 2.3, z - 0.6, z + 0.65);

    shelves.push({
      id: 'chiller',
      label: 'Chiller Minuman Dingin',
      pos: new THREE.Vector3(x, 0, z + 0.7),
      browsePos: new THREE.Vector3(x, 0, z + 1.45),
      stock: 10,
      maxStock: 10,
      itemMeshes: itemMeshes
    });
  }

  function buildIceCreamFreezer() {
    var x = 2.6, z = 3.5;
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var box = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.85, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    box.position.y = 0.425;
    box.castShadow = true;
    grp.add(box);

    var band = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.22, 0.94),
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 })
    );
    band.position.y = 0.58;
    grp.add(band);

    var itemMeshes = [];
    for (var i = 0; i < 10; i++) {
      var tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.09, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf472b6 : 0xfde047 })
      );
      tub.position.set(-0.68 + (i % 5) * 0.34, 0.84, i < 5 ? -0.18 : 0.18);
      grp.add(tub);
      itemMeshes.push(tub);
    }

    addCollider(x - 1.05, x + 1.05, z - 0.55, z + 0.55);

    shelves.push({
      id: 'freezer',
      label: 'Freezer Es Krim',
      pos: new THREE.Vector3(x, 0, z),
      browsePos: new THREE.Vector3(x, 0, z - 1.05),
      stock: 10,
      maxStock: 10,
      itemMeshes: itemMeshes
    });
  }

  function buildStorageWarehouse() {
    // Back-left storage stack (X: -5.4, Z: -5.6)
    var boxTex = global.TexGen.cardboardBox();
    var boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.85 });
    var positions = [
      [-5.6, 0.35, -5.8], [-4.8, 0.35, -5.8], [-5.2, 1.02, -5.8],
      [-5.6, 0.35, -5.0], [-4.8, 0.35, -5.0]
    ];
    for (var i = 0; i < positions.length; i++) {
      var p = positions[i];
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 0.68), boxMat);
      b.position.set(p[0], p[1], p[2]);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
    }
    addCollider(-6.2, -4.3, -6.3, -4.5);
  }

  function buildCoffeePantry() {
    // Small Indomaret Point Coffee counter on back-left wall (-2.8, -6.3)
    var desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.95, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.6 })
    );
    desk.position.set(-2.6, 0.475, -6.35);
    desk.castShadow = true;
    scene.add(desk);

    var machine = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.52, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.5 })
    );
    machine.position.set(-2.6, 1.21, -6.35);
    scene.add(machine);

    addCollider(-3.45, -1.75, -6.8, -5.9);
  }

  function buildSpillSpots() {
    var coords = [[0.0, 1.2], [3.2, -2.4], [-0.4, -3.5]];
    var spillMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.72
    });
    for (var i = 0; i < coords.length; i++) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), spillMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(coords[i][0], 0.035, coords[i][1]);
      m.visible = false;
      scene.add(m);
      spills.push({ mesh: m, pos: new THREE.Vector3(coords[i][0], 0, coords[i][1]), active: false });
    }
  }

  function buildExteriorDetails() {
    // Promo standing banner outside door
    var banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 1.55, 0.06),
      new THREE.MeshStandardMaterial({ map: global.TexGen.promoBanner(), roughness: 0.45 })
    );
    banner.position.set(2.4, 0.85, 6.45);
    banner.rotation.y = -0.22;
    banner.castShadow = true;
    scene.add(banner);

    // ATM Kiosk on front-left porch
    var atm = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.05, 0.82),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 })
    );
    atm.position.set(-5.8, 1.05, 5.9);
    atm.castShadow = true;
    scene.add(atm);
    var atmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.42),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa })
    );
    atmScreen.position.set(-5.8, 1.32, 6.32);
    scene.add(atmScreen);

    // Outdoor Terrace Bench & Trash Bin
    var bench = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.46, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0c4da2, roughness: 0.5 })
    );
    bench.position.set(5.1, 0.26, 6.1);
    bench.castShadow = true;
    scene.add(bench);

    var trash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.20, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })
    );
    trash.position.set(-2.2, 0.38, 6.35);
    trash.castShadow = true;
    scene.add(trash);

    // Parked 3D Motorcycles (Matic Scooters) in parking lot
    var bikeColors = [0xdc2626, 0x111827, 0xf8fafc, 0x2563eb];
    for (var i = 0; i < 4; i++) {
      var moto = buildMotorcycleMesh(bikeColors[i]);
      moto.position.set(-5.6 + i * 2.1, 0, 11.4);
      moto.rotation.y = Math.PI * 0.08;
      scene.add(moto);
    }

    // Street Lamps along sidewalk
    var lampXs = [-11, 11];
    for (var j = 0; j < lampXs.length; j++) {
      var lx = lampXs[j];
      var pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 5.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 })
      );
      pole.position.set(lx, 2.9, 18.4);
      pole.castShadow = true;
      scene.add(pole);

      var bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      bulb.position.set(lx, 5.7, 18.8);
      scene.add(bulb);

      var sl = new THREE.PointLight(0xfde68a, 0.0, 18);
      sl.position.set(lx, 5.3, 18.8);
      scene.add(sl);
      streetLampLights.push(sl);
    }
  }

  function buildMotorcycleMesh(bodyColor) {
    var g = new THREE.Group();
    var wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    var bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.25 });
    var seatMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });

    var w1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 12), wheelMat);
    w1.rotation.y = Math.PI / 2;
    w1.position.set(0, 0.28, 0.62);
    g.add(w1);

    var w2 = w1.clone();
    w2.position.z = -0.62;
    g.add(w2);

    var chassis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 1.35), bodyMat);
    chassis.position.set(0, 0.56, 0);
    chassis.castShadow = true;
    g.add(chassis);

    var frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.22), bodyMat);
    frontShield.position.set(0, 0.78, 0.55);
    frontShield.rotation.x = -0.22;
    g.add(frontShield);

    var handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.08, 0.48);
    g.add(handlebar);

    var seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), seatMat);
    seat.position.set(0, 0.78, -0.24);
    g.add(seat);

    return g;
  }

  function buildTreesAndRuko() {
    // Realistic Wind-Swaying Multi-Layer Trees
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
    var leafColors = [0x15803d, 0x166534, 0x22c55e];
    var treeCoords = [[-13.5, 8], [-15, 16], [13.5, 8], [15.5, 16], [-18, -4], [18, -4], [-10, 32], [12, 32]];

    for (var i = 0; i < treeCoords.length; i++) {
      var tg = new THREE.Group();
      tg.position.set(treeCoords[i][0], 0, treeCoords[i][1]);

      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.8, 8), trunkMat);
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      tg.add(trunk);

      var crown = new THREE.Group();
      crown.position.y = 2.9;
      tg.add(crown);

      for (var c = 0; c < 4; c++) {
        var lMat = new THREE.MeshStandardMaterial({ color: leafColors[c % leafColors.length], roughness: 0.85 });
        var foli = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 + (c === 0 ? 0.35 : 0), 1), lMat);
        foli.position.set(
          c === 0 ? 0 : Math.cos(c * 2.1) * 0.85,
          c === 0 ? 0.9 : 0.2,
          c === 0 ? 0 : Math.sin(c * 2.1) * 0.85
        );
        foli.castShadow = true;
        crown.add(foli);
      }

      scene.add(tg);
      trees.push({ group: crown, phase: Math.random() * Math.PI * 2 });
    }

    // Neighboring Indonesian Ruko (Shophouses)
    var rukoSpecs = [
      { x: -16.5, z: -2, w: 9, h: 7.5, d: 10, col: 0xe2e8f0, roof: 0x991b1b },
      { x: 16.5, z: -2, w: 9, h: 6.8, d: 10, col: 0xfef3c7, roof: 0x1e40af },
      { x: -14, z: 36, w: 12, h: 7.2, d: 9, col: 0xdbeafe, roof: 0x334155 },
      { x: 12, z: 36, w: 11, h: 8.0, d: 9, col: 0xfde68a, roof: 0x9a3412 }
    ];
    for (var r = 0; r < rukoSpecs.length; r++) {
      var s = rukoSpecs[r];
      var b = new THREE.Mesh(
        new THREE.BoxGeometry(s.w, s.h, s.d),
        new THREE.MeshStandardMaterial({ color: s.col, roughness: 0.82 })
      );
      b.position.set(s.x, s.h / 2, s.z);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);

      var rf = new THREE.Mesh(
        new THREE.BoxGeometry(s.w + 0.4, 0.5, s.d + 0.4),
        new THREE.MeshStandardMaterial({ color: s.roof, roughness: 0.65 })
      );
      rf.position.set(s.x, s.h + 0.25, s.z);
      scene.add(rf);
    }
  }

  function buildTraffic() {
    var carColors = [0xdc2626, 0x2563eb, 0xf8fafc, 0x1f2937, 0x16a34a, 0xeab308, 0x64748b];
    for (var i = 0; i < 7; i++) {
      var dir = i % 2 === 0 ? 1 : -1;
      var laneZ = dir === 1 ? 26.8 : 22.2;
      var car = new THREE.Group();

      var bodyMat = new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.32, metalness: 0.35 });
      var lower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.82, 1.72), bodyMat);
      lower.position.y = 0.65;
      lower.castShadow = true;
      car.add(lower);

      var cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 1.56), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 }));
      cabin.position.set(-0.15, 1.32, 0);
      car.add(cabin);

      var wMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
      var wPos = [[-1.15, -0.86], [1.15, -0.86], [-1.15, 0.86], [1.15, 0.86]];
      for (var w = 0; w < wPos.length; w++) {
        var wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10), wMat);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(wPos[w][0], 0.34, wPos[w][1]);
        car.add(wh);
      }

      // Headlights
      var hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
      var hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.28), hlMat);
      hl1.position.set(1.92, 0.68, 0.55);
      car.add(hl1);
      var hl2 = hl1.clone();
      hl2.position.z = -0.55;
      car.add(hl2);

      if (dir === -1) car.rotation.y = Math.PI;
      car.position.set(-55 + i * 18, 0, laneZ);
      scene.add(car);

      trafficCars.push({ mesh: car, dir: dir, laneZ: laneZ, speed: 6.5 + Math.random() * 4.5 });
    }
  }

  function buildSpecialNpcs() {
    // 1. Friendly Parking Attendant (Jukir) outside in parking lot
    jukirNpc = global.HumanFactory.create({ role: 'jukir', name: 'Pak Ujang (Parkir)' });
    jukirNpc.root.position.set(5.4, 0, 12.2);
    jukirNpc.root.rotation.y = -0.45;
    scene.add(jukirNpc.root);

    // 2. Store Assistant NPC behind cashier (visible when upgrade purchased)
    assistantNpc = global.HumanFactory.create({ role: 'employee', gender: 'female', name: 'Mba Sari (Kasir)' });
    assistantNpc.root.position.set(-4.9, 0, 1.15);
    assistantNpc.root.rotation.y = 0;
    assistantNpc.root.visible = !!saveData.upgrades.autoCashier;
    scene.add(assistantNpc.root);
  }

  function buildPlayerAvatar() {
    player.avatar = global.HumanFactory.create({ role: 'employee', gender: 'male', name: 'Kamu' });
    player.avatar.root.visible = false;
    scene.add(player.avatar.root);
  }

  // ==================== REALISTIC NPC SHOPPER AI ====================
  function spawnCustomerNpc() {
    var maxNpcs = saveData.upgrades.promoJSM ? 6 : 4;
    if (npcs.length >= maxNpcs) return;

    var isOjol = Math.random() < 0.2;
    var human = global.HumanFactory.create({ role: isOjol ? 'ojol' : 'customer' });
    var spawnFromLeft = Math.random() < 0.5;
    human.root.position.set(spawnFromLeft ? -11 : 11, 0, 14.5 + Math.random() * 2.5);
    scene.add(human.root);

    // Pick 1 to 3 random shelves to visit
    var targetShelves = [];
    var wantCount = 1 + Math.floor(Math.random() * (saveData.upgrades.promoJSM ? 3 : 2));
    for (var i = 0; i < wantCount; i++) {
      var sh = shelves[Math.floor(Math.random() * shelves.length)];
      targetShelves.push(sh);
    }

    npcs.push({
      human: human,
      state: 'walking_to_door',
      targetShelves: targetShelves,
      shelfIdx: 0,
      cart: [],
      timer: 0,
      speed: 1.55 + Math.random() * 0.4,
      paymentMethod: Math.random() < 0.55 ? 'Tunai' : 'QRIS',
      autoCheckoutTimer: 0
    });
  }

  function getQueuePosition(npc) {
    var qIndex = 0;
    for (var i = 0; i < npcs.length; i++) {
      if (npcs[i] === npc) break;
      if (npcs[i].state === 'queuing' || npcs[i].state === 'at_cashier') qIndex++;
    }
    return new THREE.Vector3(-4.2, 0, 3.35 + qIndex * 1.15);
  }

  function moveNpcTowards(npc, targetPos, dt) {
    var pos = npc.human.root.position;
    var dx = targetPos.x - pos.x;
    var dz = targetPos.z - pos.z;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.18) {
      return true;
    }
    var step = Math.min(dist, npc.speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;

    var desiredYaw = Math.atan2(dx, dz);
    var diff = desiredYaw - npc.human.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    npc.human.root.rotation.y += diff * Math.min(1, dt * 8);
    return false;
  }

  function updateNpcs(dt) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCustomerNpc();
      spawnTimer = saveData.upgrades.promoJSM ? 6.5 : 9.5;
    }

    for (var i = npcs.length - 1; i >= 0; i--) {
      var n = npcs[i];
      var movingSpeed = 0;
      var animMode = 'idle';

      if (n.state === 'walking_to_door') {
        movingSpeed = n.speed;
        if (moveNpcTowards(n, new THREE.Vector3(0, 0, 4.3), dt)) {
          n.state = 'walking_to_shelf';
        }
      } else if (n.state === 'walking_to_shelf') {
        var sh = n.targetShelves[n.shelfIdx];
        if (!sh) {
          n.state = 'queuing';
        } else {
          movingSpeed = n.speed;
          if (moveNpcTowards(n, sh.browsePos, dt)) {
            n.state = 'browsing';
            n.timer = 2.0 + Math.random() * 1.6;
            // Face the shelf
            var lookDx = sh.pos.x - n.human.root.position.x;
            var lookDz = sh.pos.z - n.human.root.position.z;
            n.human.root.rotation.y = Math.atan2(lookDx, lookDz);
          }
        }
      } else if (n.state === 'browsing') {
        animMode = 'reaching';
        n.timer -= dt;
        if (n.timer <= 0) {
          var curSh = n.targetShelves[n.shelfIdx];
          if (curSh && curSh.stock > 0) {
            curSh.stock--;
            refreshShelfVisuals(curSh);
            var matching = PRODUCTS.filter(function(p) { return p.shelfId === curSh.id; });
            var chosen = matching[Math.floor(Math.random() * matching.length)] || PRODUCTS[0];
            n.cart.push(chosen);
            n.human.basket.visible = true;
          } else {
            // Shelf empty lowers rating slightly
            saveData.rating = Math.max(3.0, +(saveData.rating - 0.04).toFixed(2));
            showToast(curSh.label + ' kosong! Segera restok.');
          }
          n.shelfIdx++;
          if (n.shelfIdx < n.targetShelves.length) {
            n.state = 'walking_to_shelf';
          } else if (n.cart.length > 0) {
            n.state = 'queuing';
          } else {
            n.state = 'exiting_door';
          }
        }
      } else if (n.state === 'queuing' || n.state === 'at_cashier') {
        var qPos = getQueuePosition(n);
        if (!moveNpcTowards(n, qPos, dt)) {
          movingSpeed = n.speed;
        } else {
          // Face cashier counter
          n.human.root.rotation.y += (Math.PI - n.human.root.rotation.y) * Math.min(1, dt * 6);
          if (qPos.z < 3.6) {
            n.state = 'at_cashier';
            // If player bought Assistant Cashier upgrade, auto-process after 5 seconds
            if (saveData.upgrades.autoCashier && activePosCustomer !== n) {
              n.autoCheckoutTimer += dt;
              if (n.autoCheckoutTimer >= 5.0) {
                completeCheckoutForNpc(n, true);
              }
            }
          }
        }
      } else if (n.state === 'exiting_door') {
        movingSpeed = n.speed;
        if (moveNpcTowards(n, new THREE.Vector3(0, 0, 6.8), dt)) {
          n.state = 'leaving';
        }
      } else if (n.state === 'leaving') {
        movingSpeed = n.speed;
        if (moveNpcTowards(n, new THREE.Vector3(14, 0, 15.5), dt)) {
          scene.remove(n.human.root);
          npcs.splice(i, 1);
          continue;
        }
      }

      global.HumanFactory.animate(n.human, dt, movingSpeed, animMode);
    }

    // Animate Jukir & Assistant
    if (jukirNpc) {
      global.HumanFactory.animate(jukirNpc, dt, 0, 'waving');
    }
    if (assistantNpc && assistantNpc.root.visible) {
      global.HumanFactory.animate(assistantNpc, dt, 0, 'idle');
    }
  }

  function refreshShelfVisuals(sh) {
    var totalMeshes = sh.itemMeshes.length;
    var visibleCount = Math.ceil((sh.stock / sh.maxStock) * totalMeshes);
    for (var i = 0; i < totalMeshes; i++) {
      sh.itemMeshes[i].visible = i < visibleCount;
    }
  }

  // ==================== AUTOMATIC SLIDING DOORS ====================
  function updateSlidingDoors(dt) {
    if (doorChimeCooldown > 0) doorChimeCooldown -= dt;

    var someoneNear = false;
    var doorCenter = new THREE.Vector3(0, 0, 5.0);

    if (appMode === 'playing' && player.pos.distanceTo(doorCenter) < 2.6) {
      someoneNear = true;
    }
    for (var i = 0; i < npcs.length; i++) {
      if (npcs[i].human.root.position.distanceTo(doorCenter) < 2.6) {
        someoneNear = true;
        break;
      }
    }

    var target = someoneNear ? 1.0 : 0.0;
    if (target > 0.5 && doorOpenAmount < 0.15 && doorChimeCooldown <= 0 && appMode === 'playing') {
      audio.playDoorChime();
      doorChimeCooldown = 3.5;
    }

    doorOpenAmount += (target - doorOpenAmount) * Math.min(1, dt * 6.5);
    if (slidingDoorL && slidingDoorR) {
      slidingDoorL.position.x = -0.65 - doorOpenAmount * 1.12;
      slidingDoorR.position.x = 0.65 + doorOpenAmount * 1.12;
    }
  }

  // ==================== DAY-NIGHT CYCLE & ENVIRONMENT ====================
  function updateEnvironment(dt) {
    // Wind-swaying trees
    var windTime = clock.elapsedTime;
    for (var t = 0; t < trees.length; t++) {
      var tr = trees[t];
      tr.group.rotation.z = Math.sin(windTime * 1.5 + tr.phase) * 0.045;
      tr.group.rotation.x = Math.cos(windTime * 1.1 + tr.phase) * 0.03;
    }

    // Drifting clouds
    for (var c = 0; c < clouds.length; c++) {
      clouds[c].mesh.position.x += clouds[c].speed * dt;
      if (clouds[c].mesh.position.x > 55) clouds[c].mesh.position.x = -55;
    }

    // Moving street traffic
    for (var v = 0; v < trafficCars.length; v++) {
      var car = trafficCars[v];
      if (!car.mesh.visible) continue;
      car.mesh.position.x += car.dir * car.speed * dt;
      if (car.dir === 1 && car.mesh.position.x > 65) car.mesh.position.x = -65;
      if (car.dir === -1 && car.mesh.position.x < -65) car.mesh.position.x = 65;
    }

    // Day-Night Time Progression (when playing)
    if (appMode === 'playing') {
      saveData.timeMinutes += dt * 3.0; // 1 in-game hour = 20 real seconds
      if (saveData.timeMinutes >= 22 * 60) {
        endDayShift();
      }

      // Random floor spill event
      spillTimer -= dt;
      if (spillTimer <= 0) {
        spillTimer = 42 + Math.random() * 25;
        for (var s = 0; s < spills.length; s++) {
          if (!spills[s].active) {
            spills[s].active = true;
            spills[s].mesh.visible = true;
            showToast('Ada tumpahan di lantai! Bersihkan agar rating tetap bagus.');
            break;
          }
        }
      }
    }

    // Dynamic Sky & Lighting by Time of Day
    var hour = saveData.timeMinutes / 60;
    var sunAngle = ((hour - 6) / 14) * Math.PI;
    var sunY = Math.max(2, Math.sin(sunAngle) * 32);
    var sunX = Math.cos(sunAngle) * 32;
    sunLight.position.set(sunX, sunY, 18);
    if (sunOrb) sunOrb.position.set(sunX * 1.4, Math.max(-5, sunY * 1.2), -30);

    var isNight = hour >= 18.5 || hour < 6.2;
    var isSunset = hour >= 16.8 && hour < 18.5;

    if (isNight) {
      scene.background.setHex(0x0b132b);
      scene.fog.color.setHex(0x0f172a);
      sunLight.intensity = 0.25;
      sunLight.color.setHex(0x93c5fd);
      hemiLight.intensity = 0.42;
      for (var l = 0; l < streetLampLights.length; l++) streetLampLights[l].intensity = 1.4;
    } else if (isSunset) {
      scene.background.setHex(0xfb923c);
      scene.fog.color.setHex(0xfdba74);
      sunLight.intensity = 0.85;
      sunLight.color.setHex(0xfdba74);
      hemiLight.intensity = 0.65;
      for (var l2 = 0; l2 < streetLampLights.length; l2++) streetLampLights[l2].intensity = 0.7;
    } else {
      scene.background.setHex(0x7dd3fc);
      scene.fog.color.setHex(0xbae6fd);
      sunLight.intensity = 1.15;
      sunLight.color.setHex(0xfff7ed);
      hemiLight.intensity = 0.78;
      for (var l3 = 0; l3 < streetLampLights.length; l3++) streetLampLights[l3].intensity = 0.0;
    }
  }

  function endDayShift() {
    audio.playSuccess();
    var summary = 'Shift Hari ' + saveData.day + ' Selesai! Dilayani: ' + saveData.todayServed +
      ' pelanggan | Omzet: ' + formatRp(saveData.todayIncome);
    showToast(summary);

    var finishedDay = saveData.day;
    var finishedServed = saveData.todayServed;
    var finishedIncome = saveData.todayIncome;
    var finishedMoney = saveData.money;
    var finishedRating = saveData.rating;

    saveData.day += 1;
    saveData.timeMinutes = 7 * 60;
    saveData.energy = 100;
    saveData.todayIncome = 0;
    saveData.todayServed = 0;
    persistSave(true);
    if (cloudSync) {
      cloudSync.logShiftHistory(finishedDay, finishedServed, finishedIncome, finishedMoney, finishedRating);
    }
    updateHud();
  }

  // ==================== PLAYER MOVEMENT & INTERACTION ====================
  function isBlocked(x, z) {
    if (x < -19 || x > 19 || z < -6.6 || z > 18.0) return true;
    var r = 0.34;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  function updatePlayer(dt) {
    var moveX = joyState.dx;
    var moveZ = joyState.dy;

    // Keyboard fallback for testing on desktop
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    var len = Math.sqrt(moveX * moveX + moveZ * moveZ);
    var curSpeed = 0;

    if (len > 0.08) {
      if (len > 1) { moveX /= len; moveZ /= len; }
      var spd = player.speed * (player.sprint && saveData.energy > 5 ? 1.55 : 1.0);
      if (saveData.energy <= 5) spd *= 0.65;

      var sinY = Math.sin(player.yaw);
      var cosY = Math.cos(player.yaw);

      // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
      var wx = (-sinY * (-moveZ) + cosY * moveX) * spd * dt;
      var wz = (-cosY * (-moveZ) - sinY * moveX) * spd * dt;

      if (!isBlocked(player.pos.x + wx, player.pos.z)) player.pos.x += wx;
      if (!isBlocked(player.pos.x, player.pos.z + wz)) player.pos.z += wz;

      curSpeed = spd * Math.min(1, len);

      // Stamina drain
      var drain = (player.sprint ? 2.4 : 0.45) * (saveData.upgrades.energyCoffee ? 0.6 : 1.0);
      saveData.energy = Math.max(0, saveData.energy - drain * dt);

      // Footsteps SFX
      player.stepTimer -= dt * (player.sprint ? 1.45 : 1.0);
      if (player.stepTimer <= 0) {
        player.stepTimer = 0.46;
        audio.playFootstep(player.pos.z < 5.0);
      }
    }

    // Update indoor/outdoor ambient mix based on player Z position
    audio.setIndoorMix(player.pos.z < 5.1);

    // Camera Placement (First-person vs Third-person)
    if (cameraMode === 'first') {
      player.avatar.root.visible = false;
      camera.position.set(player.pos.x, 1.62, player.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
    } else {
      player.avatar.root.visible = true;
      player.avatar.root.position.copy(player.pos);
      player.avatar.root.rotation.y = player.yaw + Math.PI;
      global.HumanFactory.animate(player.avatar, dt, curSpeed, 'idle');

      var camDist = 3.2;
      var cx = player.pos.x + Math.sin(player.yaw) * camDist;
      var cz = player.pos.z + Math.cos(player.yaw) * camDist;
      var cy = 2.35 - player.pitch * 1.4;
      camera.position.set(cx, Math.max(1.1, Math.min(3.8, cy)), cz);
      camera.lookAt(player.pos.x, 1.38, player.pos.z);
    }

    detectInteractables();
  }

  function detectInteractables() {
    activeInteractable = null;
    var bestDist = 2.65;

    // 1. Check Customer waiting at Cashier
    var waitingNpc = null;
    for (var i = 0; i < npcs.length; i++) {
      if (npcs[i].state === 'at_cashier') { waitingNpc = npcs[i]; break; }
    }
    var cashierPos = new THREE.Vector3(-4.2, 0, 1.6);
    var distCashier = player.pos.distanceTo(cashierPos);
    if (waitingNpc && distCashier < 2.9) {
      activeInteractable = { type: 'cashier', label: 'LAYANI KASIR (' + waitingNpc.human.name + ')', npc: waitingNpc };
      bestDist = distCashier;
    }

    // 2. Check Warehouse Stock Boxes
    var warePos = new THREE.Vector3(-5.0, 0, -4.6);
    var dWare = player.pos.distanceTo(warePos);
    if (!player.carryingBox && dWare < bestDist) {
      activeInteractable = { type: 'warehouse', label: 'AMBIL KARDUS STOK (' + saveData.warehouseCrates + ')' };
      bestDist = dWare;
    }

    // 3. Check Shelves for Restocking
    for (var s = 0; s < shelves.length; s++) {
      var sh = shelves[s];
      var dSh = player.pos.distanceTo(sh.pos);
      if (dSh < 2.35 && dSh < bestDist && sh.stock < sh.maxStock) {
        activeInteractable = {
          type: 'shelf',
          shelf: sh,
          label: player.carryingBox ? ('RESTOK ' + sh.label.toUpperCase()) : (sh.label + ' (' + sh.stock + '/' + sh.maxStock + ') - Ambil Kardus')
        };
        bestDist = dSh;
      }
    }

    // 4. Check Active Floor Spills
    for (var sp = 0; sp < spills.length; sp++) {
      if (!spills[sp].active) continue;
      var dSp = player.pos.distanceTo(spills[sp].pos);
      if (dSp < 2.1 && dSp < bestDist) {
        activeInteractable = { type: 'spill', spill: spills[sp], label: 'BERSIHKAN TUMPAHAN' };
        bestDist = dSp;
      }
    }

    // 5. Check Coffee Pantry (Restore Stamina)
    var coffeePos = new THREE.Vector3(-2.6, 0, -5.4);
    var dCof = player.pos.distanceTo(coffeePos);
    if (dCof < 2.2 && dCof < bestDist && saveData.energy < 95) {
      activeInteractable = { type: 'coffee', label: 'MINUM KOPI (+ENERGI)' };
      bestDist = dCof;
    }

    // Update HUD Prompt & Action Button
    var ch = document.getElementById('crosshair');
    var hint = document.getElementById('interact-hint');
    var btn = document.getElementById('btn-action');

    if (activeInteractable) {
      ch.classList.add('interact');
      hint.textContent = activeInteractable.label;
      hint.classList.add('visible');
      btn.textContent = activeInteractable.type === 'cashier' ? 'SCAN KASIR' :
        activeInteractable.type === 'warehouse' ? 'AMBIL KARDUS' :
        activeInteractable.type === 'shelf' ? 'RESTOK RAK' :
        activeInteractable.type === 'spill' ? 'PEL LANTAI' : 'MINUM KOPI';
      btn.classList.add('ready');
    } else {
      ch.classList.remove('interact');
      hint.classList.remove('visible');
      btn.textContent = 'INTERAKSI';
      btn.classList.remove('ready');
    }
  }

  function triggerInteraction() {
    audio.unlock();
    if (!activeInteractable) {
      showToast('Dekati kasir, rak, gudang, atau tumpahan untuk berinteraksi.');
      return;
    }

    var it = activeInteractable;
    if (it.type === 'cashier') {
      openCashierModal(it.npc);
    } else if (it.type === 'warehouse') {
      if (saveData.warehouseCrates <= 0) {
        showToast('Stok gudang habis! Pesan di HP Toko.');
        return;
      }
      saveData.warehouseCrates--;
      player.carryingBox = true;
      audio.playRestock();
      document.getElementById('carrying-badge').classList.add('visible');
      showToast('Membawa Kardus Stok! Dekati rak yang berkurang untuk mengisi.');
      persistSave();
    } else if (it.type === 'shelf') {
      if (!player.carryingBox) {
        showToast('Ambil kardus stok di Gudang belakang kiri terlebih dahulu!');
        return;
      }
      it.shelf.stock = it.shelf.maxStock;
      refreshShelfVisuals(it.shelf);
      player.carryingBox = false;
      document.getElementById('carrying-badge').classList.remove('visible');
      audio.playRestock();
      saveData.rating = Math.min(5.0, +(saveData.rating + 0.03).toFixed(2));
      showToast(it.shelf.label + ' penuh kembali!');
      persistSave();
    } else if (it.type === 'spill') {
      it.spill.active = false;
      it.spill.mesh.visible = false;
      audio.playClean();
      saveData.rating = Math.min(5.0, +(saveData.rating + 0.05).toFixed(2));
      saveData.money += 5000;
      showToast('Lantai bersih! Bonus kebersihan +Rp 5.000');
      persistSave();
    } else if (it.type === 'coffee') {
      saveData.energy = 100;
      audio.playSuccess();
      showToast('Segar kembali! Stamina 100%');
      persistSave();
    }
    updateHud();
  }

  // ==================== INTERACTIVE CASHIER POS SYSTEM ====================
  function openCashierModal(npc) {
    activePosCustomer = npc;
    posState = {
      items: npc.cart.map(function(p) { return { product: p, scanned: false }; }),
      total: 0,
      method: npc.paymentMethod
    };
    renderPosModal();
    document.getElementById('pos-modal').classList.add('open');
    audio.playClick();
  }

  function renderPosModal() {
    if (!activePosCustomer || !posState) return;
    document.getElementById('pos-customer-name').textContent = activePosCustomer.human.name;
    document.getElementById('pos-pay-method').textContent = 'Metode: ' + posState.method;

    var list = document.getElementById('pos-items-list');
    list.innerHTML = '';
    var allScanned = true;
    var total = 0;

    posState.items.forEach(function(entry, idx) {
      if (entry.scanned) total += entry.product.price;
      else allScanned = false;

      var row = document.createElement('div');
      row.className = 'pos-item' + (entry.scanned ? ' scanned' : '');

      var info = document.createElement('div');
      info.innerHTML = '<strong>' + entry.product.name + '</strong><br><span style="color:#94a3b8;font-size:11px">' + formatRp(entry.product.price) + '</span>';

      var btn = document.createElement('button');
      btn.className = 'scan-btn';
      btn.textContent = entry.scanned ? 'TERSCAN ✓' : 'SCAN';
      btn.disabled = entry.scanned;
      btn.onclick = function() {
        entry.scanned = true;
        audio.playBeep();
        // Turbo scanner upgrade scans next item automatically too
        if (saveData.upgrades.fastScan && posState.items[idx + 1] && !posState.items[idx + 1].scanned) {
          posState.items[idx + 1].scanned = true;
        }
        renderPosModal();
      };

      row.appendChild(info);
      row.appendChild(btn);
      list.appendChild(row);
    });

    posState.total = total;
    document.getElementById('pos-total-price').textContent = formatRp(total);
    var payBtn = document.getElementById('btn-pos-complete');
    payBtn.disabled = !allScanned;
    payBtn.textContent = posState.method === 'QRIS' ? 'KONFIRMASI BAYAR QRIS' : 'TERIMA TUNAI & KEMBALIAN';
  }

  function completeCheckoutForNpc(npc, isAuto) {
    if (!npc) return;
    var sum = 0;
    for (var i = 0; i < npc.cart.length; i++) sum += npc.cart[i].price;
    if (saveData.upgrades.fastScan) sum += 1000;

    saveData.money += sum;
    saveData.todayIncome += sum;
    saveData.totalRevenue = (saveData.totalRevenue || 0) + sum;
    saveData.customersServed += 1;
    saveData.todayServed += 1;
    saveData.rating = Math.min(5.0, +(saveData.rating + 0.02).toFixed(2));
    persistSave();

    npc.state = 'exiting_door';
    audio.playCash();
    showToast((isAuto ? '[Asisten] ' : '') + npc.human.name + ' selesai belanja (+' + formatRp(sum) + ')');
    updateHud();
  }

  // ==================== STORE SMARTPHONE (ORDER STOCK & UPGRADES) ====================
  function openPhoneModal(tab) {
    renderPhoneModal(tab || 'stock');
    document.getElementById('phone-modal').classList.add('open');
    audio.playClick();
  }

  function renderPhoneModal(activeTab) {
    var tabs = document.querySelectorAll('.phone-tab');
    tabs.forEach(function(t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === activeTab);
    });

    var body = document.getElementById('phone-body');
    body.innerHTML = '';

    if (activeTab === 'stock') {
      var packages = [
        { label: 'Paket 3 Kardus Stok', qty: 3, price: 36000, desc: 'Isi ulang 3 rak kosong di toko.' },
        { label: 'Paket 6 Kardus Stok', qty: 6, price: 66000, desc: 'Hemat! Cocok untuk shift ramai.' },
        { label: 'Paket 12 Kardus Grosir', qty: 12, price: 120000, desc: 'Stok penuh gudang Indomaret.' },
        { label: 'Restok Semua Rak Instan', qty: 0, price: 85000, desc: 'Langsung penuhkan seluruh rak 100%.' }
      ];
      var grid = document.createElement('div');
      grid.className = 'shop-grid';
      packages.forEach(function(pk) {
        var card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = '<h4>' + pk.label + '</h4><p>' + pk.desc + '</p>';
        var btn = document.createElement('button');
        btn.className = 'buy-btn';
        btn.textContent = 'BELI ' + formatRp(pk.price);
        btn.disabled = saveData.money < pk.price;
        btn.onclick = function() {
          if (saveData.money < pk.price) return;
          saveData.money -= pk.price;
          if (pk.qty > 0) {
            saveData.warehouseCrates += pk.qty;
            showToast('+' + pk.qty + ' kardus tiba di Gudang belakang!');
          } else {
            shelves.forEach(function(sh) { sh.stock = sh.maxStock; refreshShelfVisuals(sh); });
            showToast('Seluruh rak toko terisi penuh!');
          }
          audio.playCash();
          persistSave();
          updateHud();
          renderPhoneModal('stock');
        };
        card.appendChild(btn);
        grid.appendChild(card);
      });
      body.appendChild(grid);
    } else if (activeTab === 'upgrades') {
      var uGrid = document.createElement('div');
      uGrid.className = 'shop-grid';
      UPGRADES.forEach(function(up) {
        var owned = !!saveData.upgrades[up.id];
        var card = document.createElement('div');
        card.className = 'shop-card';
        card.innerHTML = '<h4>' + up.name + '</h4><p>' + up.desc + '</p>';
        var btn = document.createElement('button');
        btn.className = 'buy-btn';
        btn.textContent = owned ? 'SUDAH AKTIF ✓' : ('UPGRADE ' + formatRp(up.price));
        btn.disabled = owned || saveData.money < up.price;
        btn.onclick = function() {
          if (owned || saveData.money < up.price) return;
          saveData.money -= up.price;
          saveData.upgrades[up.id] = true;
          if (up.id === 'autoCashier' && assistantNpc) assistantNpc.root.visible = true;
          audio.playSuccess();
          showToast('Upgrade aktif: ' + up.name);
          persistSave();
          updateHud();
          renderPhoneModal('upgrades');
        };
        card.appendChild(btn);
        uGrid.appendChild(card);
      });
      body.appendChild(uGrid);
    } else if (activeTab === 'stats') {
      body.innerHTML =
        '<div class="shop-card" style="margin-bottom:10px;">' +
          '<h4>Laporan Shift Indomaret — Hari ke-' + saveData.day + '</h4>' +
          '<p>ID Toko (Cloud): <strong style="color:#93c5fd;font-family:monospace">' + cloudSync.playerId + '</strong></p>' +
          '<p>Saldo Kas Toko: <strong style="color:#4ade80">' + formatRp(saveData.money) + '</strong></p>' +
          '<p>Omzet Hari Ini: <strong style="color:#fde047">' + formatRp(saveData.todayIncome) + '</strong></p>' +
          '<p>Total Omzet Keseluruhan: <strong style="color:#38bdf8">' + formatRp(saveData.totalRevenue || 0) + '</strong></p>' +
          '<p>Pelanggan Hari Ini: <strong>' + saveData.todayServed + '</strong> (Total: ' + saveData.customersServed + ')</p>' +
          '<p>Stok Kardus Gudang: <strong>' + saveData.warehouseCrates + ' kardus</strong></p>' +
          '<p>Rating Kepuasan Pelanggan: <strong style="color:#93c5fd">★ ' + saveData.rating.toFixed(2) + ' / 5.00</strong></p>' +
        '</div>' +
        '<div class="shop-card">' +
          '<h4>Riwayat Shift Harian</h4>' +
          '<div id="cloud-history-list"><p>Memuat riwayat shift...</p></div>' +
        '</div>';

      cloudSync.fetchShiftHistory().then(function(rows) {
        var box = document.getElementById('cloud-history-list');
        if (!box) return;
        if (!rows || rows.length === 0) {
          box.innerHTML = '<p>Belum ada riwayat shift tersimpan. Selesaikan Hari ke-1 (jam 22:00) untuk mencatat log otomatis.</p>';
          return;
        }
        box.innerHTML = rows.map(function(r) {
          return '<div class="history-row">' +
            '<span>Hari ke-' + r.day_number + ' (' + r.customers_served + ' pembeli)</span>' +
            '<strong style="color:#4ade80">+' + formatRp(r.daily_income) + '</strong>' +
          '</div>';
        }).join('');
      });
    } else if (activeTab === 'cloud') {
      body.innerHTML =
        '<div class="cloud-form-box">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<strong style="font-size:13px;color:#fde047;">Status Penyimpanan Cloud</strong>' +
            '<span style="font-size:11.5px;color:#86efac;">' + cloudSync.statusText + '</span>' +
          '</div>' +
          '<p style="font-size:11.5px;color:#cbd5e1;">ID Toko kamu: <strong style="color:#93c5fd;font-family:monospace">' + cloudSync.playerId + '</strong> (simpan kode ini untuk memulihkan progres toko di HP lain).</p>' +
          '<div class="cloud-btn-inline">' +
            '<button id="btn-cloud-save-now" class="buy-btn" style="background:#16a34a;">☁️ SIMPAN SEKARANG</button>' +
            '<button id="btn-cloud-load-now" class="buy-btn">⬇ MUAT DARI CLOUD</button>' +
          '</div>' +
        '</div>' +
        '<div class="cloud-form-box">' +
          '<strong style="font-size:12.5px;color:#f8fafc;">Pulihkan Toko dengan ID Toko</strong>' +
          '<input id="input-restore-id" class="cloud-input" placeholder="Contoh: IND-8X9K2M" value="' + cloudSync.playerId + '" />' +
          '<button id="btn-cloud-restore-id" class="buy-btn" style="background:#d97706;">PULIHKAN PROGRES TOKO</button>' +
        '</div>';

      document.getElementById('btn-cloud-save-now').onclick = function() {
        audio.playClick();
        snapshotShelvesStock();
        cloudSync.pushNow(saveData).then(function(res) {
          showToast(res.ok ? 'Statistik toko berhasil disimpan ke Cloud!' : 'Koneksi tidak stabil, data aman tersimpan lokal.');
          renderPhoneModal('cloud');
        });
      };

      document.getElementById('btn-cloud-load-now').onclick = function() {
        audio.playClick();
        cloudSync.pullFromCloud().then(function(res) {
          if (res.ok && res.found && res.data) {
            applyLoadedCloudData(res.data);
            showToast('Data terbaru berhasil dimuat dari Cloud!');
          } else {
            showToast('Belum ada data tersimpan di Cloud untuk ID ini.');
          }
          renderPhoneModal('cloud');
        });
      };

      document.getElementById('btn-cloud-restore-id').onclick = function() {
        audio.playClick();
        var entered = document.getElementById('input-restore-id').value;
        if (!cloudSync.setPlayerId(entered)) {
          showToast('ID Toko minimal 4 karakter!');
          return;
        }
        cloudSync.pullFromCloud(cloudSync.playerId).then(function(res) {
          if (res.ok && res.found && res.data) {
            applyLoadedCloudData(res.data);
            showToast('Toko ' + cloudSync.playerId + ' berhasil dipulihkan!');
          } else {
            showToast('ID diganti ke ' + cloudSync.playerId + ' (belum ada data di Cloud).');
          }
          updateHud();
          renderPhoneModal('cloud');
        });
      };
    }
  }

  // ==================== HUD & UI SYNC ====================
  function updateHud() {
    var h = Math.floor(saveData.timeMinutes / 60);
    var m = Math.floor(saveData.timeMinutes % 60);
    var timeStr = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;

    document.getElementById('hud-money').textContent = formatRp(saveData.money);
    document.getElementById('hud-time').textContent = 'Hari ' + saveData.day + ' • ' + timeStr;
    document.getElementById('hud-rating').textContent = '★ ' + saveData.rating.toFixed(1);
    document.getElementById('hud-energy-fill').style.width = Math.round(saveData.energy) + '%';

    // Update Main Menu live summary
    document.getElementById('menu-stat-day').textContent = 'Hari ke-' + saveData.day;
    document.getElementById('menu-stat-money').textContent = formatRp(saveData.money);
    document.getElementById('menu-stat-served').textContent = saveData.customersServed + ' orang';
    document.getElementById('menu-stat-rating').textContent = '★ ' + saveData.rating.toFixed(1);
    document.getElementById('menu-stat-revenue').textContent = formatRp(saveData.totalRevenue || 0);
    document.getElementById('menu-player-id').textContent = cloudSync.playerId;

    // Dynamic smart mission hint
    var waitingCount = npcs.filter(function(n) { return n.state === 'at_cashier' || n.state === 'queuing'; }).length;
    var lowShelf = shelves.find(function(s) { return s.stock <= 3; });
    var activeSpill = spills.find(function(s) { return s.active; });

    var missionEl = document.getElementById('hud-mission');
    if (waitingCount > 0) {
      missionEl.textContent = 'Tugas: ' + waitingCount + ' pelanggan antre di Meja Kasir!';
    } else if (activeSpill) {
      missionEl.textContent = 'Tugas: Bersihkan tumpahan minuman di lantai toko.';
    } else if (lowShelf) {
      missionEl.textContent = 'Tugas: ' + lowShelf.label + ' menipis! Ambil kardus di Gudang.';
    } else {
      missionEl.textContent = 'Tugas: Layani pembeli, jaga stok rak & raih omzet tinggi!';
    }
  }

  function updateSettingsUI() {
    document.getElementById('slider-music').value = Math.round(settings.musicVol * 100);
    document.getElementById('val-music').textContent = Math.round(settings.musicVol * 100) + '%';

    document.getElementById('slider-sfx').value = Math.round(settings.sfxVol * 100);
    document.getElementById('val-sfx').textContent = Math.round(settings.sfxVol * 100) + '%';

    document.getElementById('slider-ambient').value = Math.round(settings.ambientVol * 100);
    document.getElementById('val-ambient').textContent = Math.round(settings.ambientVol * 100) + '%';

    document.getElementById('slider-sens').value = Math.round(settings.sensitivity * 100);
    document.getElementById('val-sens').textContent = Math.round(settings.sensitivity * 100) + '%';

    document.getElementById('toggle-fps').checked = !!settings.showFps;
    document.getElementById('fps-badge').classList.toggle('visible', !!settings.showFps);

    document.querySelectorAll('.quality-btn').forEach(function(btn) {
      btn.classList.toggle('active', btn.getAttribute('data-quality') === settings.graphics);
    });
  }

  // ==================== INPUT BINDINGS ====================
  function bindInputs() {
    // Intro enter / skip
    function finishIntro() {
      audio.unlock();
      audio.setVolumes(settings.musicVol, settings.sfxVol, settings.ambientVol);
      audio.playIntroJingle();
      document.getElementById('intro-screen').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
      appMode = 'menu';
      updateHud();
    }
    document.getElementById('btn-enter-game').addEventListener('click', finishIntro);
    document.getElementById('btn-skip-intro').addEventListener('click', finishIntro);

    // Main menu buttons
    document.getElementById('btn-play').addEventListener('click', function() {
      audio.unlock();
      audio.playClick();
      audio.playDoorChime();
      document.getElementById('main-menu').classList.add('hidden');
      document.getElementById('hud').classList.add('active');
      appMode = 'playing';
      if (npcs.length === 0) spawnCustomerNpc();
      updateHud();
    });

    document.getElementById('btn-menu-settings').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('settings-modal').classList.add('open');
    });

    document.getElementById('btn-menu-guide').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('guide-modal').classList.add('open');
    });

    document.getElementById('btn-menu-reset').addEventListener('click', function() {
      audio.playClick();
      localStorage.removeItem(STORAGE_KEY_SAVE);
      saveData = loadSaveData();
      shelves.forEach(function(sh) { sh.stock = sh.maxStock; refreshShelfVisuals(sh); });
      if (assistantNpc) assistantNpc.root.visible = false;
      persistSave(true);
      updateHud();
      showToast('Data shift direset ke Hari 1 & disinkron ke Cloud!');
    });

    // HUD buttons
    document.getElementById('btn-hud-cam').addEventListener('click', function() {
      audio.playClick();
      cameraMode = cameraMode === 'first' ? 'third' : 'first';
      this.textContent = cameraMode === 'first' ? 'Kamera: 1st' : 'Kamera: 3rd';
    });

    document.getElementById('btn-hud-phone').addEventListener('click', function() {
      openPhoneModal('stock');
    });

    document.getElementById('btn-hud-pause').addEventListener('click', function() {
      audio.playClick();
      appMode = 'paused';
      document.getElementById('pause-modal').classList.add('open');
    });

    document.getElementById('btn-action').addEventListener('click', triggerInteraction);

    var sprintBtn = document.getElementById('btn-sprint');
    sprintBtn.addEventListener('click', function() {
      player.sprint = !player.sprint;
      sprintBtn.classList.toggle('active', player.sprint);
      audio.playClick();
    });

    // Pause Modal buttons
    document.getElementById('btn-resume').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('pause-modal').classList.remove('open');
      appMode = 'playing';
    });

    document.getElementById('btn-pause-settings').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('pause-modal').classList.remove('open');
      document.getElementById('settings-modal').classList.add('open');
    });

    document.getElementById('btn-back-menu').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('pause-modal').classList.remove('open');
      document.getElementById('hud').classList.remove('active');
      document.getElementById('main-menu').classList.remove('hidden');
      appMode = 'menu';
      persistSave();
      updateHud();
    });

    // Settings Modal close & live sliders
    document.getElementById('close-settings').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('settings-modal').classList.remove('open');
      if (appMode === 'paused') appMode = 'playing';
    });

    document.getElementById('close-guide').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('guide-modal').classList.remove('open');
    });

    document.getElementById('close-phone').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('phone-modal').classList.remove('open');
    });

    document.getElementById('close-pos').addEventListener('click', function() {
      audio.playClick();
      document.getElementById('pos-modal').classList.remove('open');
      activePosCustomer = null;
    });

    document.getElementById('btn-pos-complete').addEventListener('click', function() {
      if (!activePosCustomer) return;
      var customer = activePosCustomer;
      activePosCustomer = null;
      document.getElementById('pos-modal').classList.remove('open');
      completeCheckoutForNpc(customer, false);
    });

    document.querySelectorAll('.phone-tab').forEach(function(tabBtn) {
      tabBtn.addEventListener('click', function() {
        audio.playClick();
        renderPhoneModal(this.getAttribute('data-tab'));
      });
    });

    // Live Audio Sliders
    document.getElementById('slider-music').addEventListener('input', function() {
      settings.musicVol = parseInt(this.value, 10) / 100;
      document.getElementById('val-music').textContent = this.value + '%';
      audio.unlock();
      audio.setVolumes(settings.musicVol, settings.sfxVol, settings.ambientVol);
      persistSettings();
    });

    document.getElementById('slider-sfx').addEventListener('input', function() {
      settings.sfxVol = parseInt(this.value, 10) / 100;
      document.getElementById('val-sfx').textContent = this.value + '%';
      audio.unlock();
      audio.setVolumes(settings.musicVol, settings.sfxVol, settings.ambientVol);
      persistSettings();
    });
    document.getElementById('slider-sfx').addEventListener('change', function() {
      audio.playBeep();
    });

    document.getElementById('slider-ambient').addEventListener('input', function() {
      settings.ambientVol = parseInt(this.value, 10) / 100;
      document.getElementById('val-ambient').textContent = this.value + '%';
      audio.unlock();
      audio.setVolumes(settings.musicVol, settings.sfxVol, settings.ambientVol);
      persistSettings();
    });

    document.getElementById('slider-sens').addEventListener('input', function() {
      settings.sensitivity = parseInt(this.value, 10) / 100;
      document.getElementById('val-sens').textContent = this.value + '%';
      persistSettings();
    });

    document.getElementById('toggle-fps').addEventListener('change', function() {
      settings.showFps = this.checked;
      document.getElementById('fps-badge').classList.toggle('visible', settings.showFps);
      persistSettings();
    });

    document.querySelectorAll('.quality-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        audio.playClick();
        applyGraphicsQuality(this.getAttribute('data-quality'), false);
      });
    });

    // Virtual Analog Joystick
    var joyZone = document.getElementById('joystick-zone');
    var joyKnob = document.getElementById('joystick-knob');
    var maxR = 40;

    function updateJoy(clientX, clientY) {
      var rect = joyZone.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      joyState.dx = dx / maxR;
      joyState.dy = dy / maxR;
    }

    joyZone.addEventListener('touchstart', function(e) {
      e.preventDefault();
      audio.unlock();
      var t = e.changedTouches[0];
      joyState.active = true;
      joyState.id = t.identifier;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', function(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyState.id) {
          updateJoy(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
        }
      }
    }, { passive: false });

    function resetJoy() {
      joyState.active = false;
      joyState.id = null;
      joyState.dx = 0;
      joyState.dy = 0;
      joyKnob.style.transform = 'translate(0px,0px)';
    }
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);

    // Touch Camera Look Zone
    var lookZone = document.getElementById('look-zone');
    lookZone.addEventListener('touchstart', function(e) {
      audio.unlock();
      if (lookState.active) return;
      var t = e.changedTouches[0];
      lookState.active = true;
      lookState.id = t.identifier;
      lookState.lastX = t.clientX;
      lookState.lastY = t.clientY;
    }, { passive: true });

    lookZone.addEventListener('touchmove', function(e) {
      if (!lookState.active) return;
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === lookState.id) {
          var dx = t.clientX - lookState.lastX;
          var dy = t.clientY - lookState.lastY;
          lookState.lastX = t.clientX;
          lookState.lastY = t.clientY;
          var s = 0.0048 * settings.sensitivity;
          player.yaw -= dx * s;
          player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * s));
        }
      }
    }, { passive: true });

    function endLook(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookState.id) {
          lookState.active = false;
          lookState.id = null;
        }
      }
    }
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);

    // Desktop Mouse Drag & Keyboard support
    var mouseDrag = false;
    lookZone.addEventListener('mousedown', function(e) { mouseDrag = true; lookState.lastX = e.clientX; lookState.lastY = e.clientY; });
    window.addEventListener('mouseup', function() { mouseDrag = false; });
    window.addEventListener('mousemove', function(e) {
      if (!mouseDrag || appMode !== 'playing') return;
      var dx = e.clientX - lookState.lastX;
      var dy = e.clientY - lookState.lastY;
      lookState.lastX = e.clientX;
      lookState.lastY = e.clientY;
      player.yaw -= dx * 0.004 * settings.sensitivity;
      player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch - dy * 0.004 * settings.sensitivity));
    });

    window.addEventListener('keydown', function(e) {
      keys[e.code] = true;
      if (e.code === 'KeyE' && appMode === 'playing') triggerInteraction();
    });
    window.addEventListener('keyup', function(e) { keys[e.code] = false; });

    // Android lifecycle hooks
    global.onAppPause = function() {
      persistSave(true);
      audio.pauseAll();
    };
    window.addEventListener('beforeunload', function() {
      persistSave(true);
    });
    window.addEventListener('online', function() {
      persistSave(true);
    });
    global.onAppResume = function() {
      audio.resumeAll();
    };
    global.handleAndroidBack = function() {
      var openModal = document.querySelector('.modal-backdrop.open');
      if (openModal) {
        openModal.classList.remove('open');
        if (appMode === 'paused') appMode = 'playing';
        return 'handled';
      }
      if (appMode === 'playing') {
        appMode = 'paused';
        document.getElementById('pause-modal').classList.add('open');
        return 'handled';
      }
      return 'exit';
    };
  }

  // ==================== INTRO SEQUENCE & MAIN LOOP ====================
  function runIntroProgress() {
    var bar = document.getElementById('intro-progress-bar');
    var status = document.getElementById('intro-status');
    var enterBtn = document.getElementById('btn-enter-game');
    var steps = [
      'Menyiapkan Mesin 3D Indomaret...',
      'Membangun Rak, Chiller & Meja Kasir...',
      'Memuat Karakter NPC 3D Realistis...',
      'Mengaktifkan Musik, Efek Suara & Ambient...',
      'Siap Memulai Shift!'
    ];

    var timer = setInterval(function() {
      introProgress += 5;
      bar.style.width = Math.min(100, introProgress) + '%';
      var sIdx = Math.min(steps.length - 1, Math.floor(introProgress / 22));
      status.textContent = steps[sIdx];

      if (introProgress >= 100) {
        clearInterval(timer);
        enterBtn.classList.add('ready');
      }
    }, 85);
  }

  var hudSyncTimer = 0;

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.08);

    // FPS Counter
    fpsFrames++;
    fpsAcc += dt;
    if (fpsAcc >= 0.5) {
      var fps = Math.round(fpsFrames / fpsAcc);
      var badge = document.getElementById('fps-badge');
      if (badge) badge.textContent = fps + ' FPS';
      fpsFrames = 0;
      fpsAcc = 0;
    }

    updateEnvironment(dt);
    updateSlidingDoors(dt);

    if (appMode === 'intro' || appMode === 'menu') {
      // Smooth cinematic orbiting camera around illuminated Indomaret 3D store
      introCameraAngle += dt * 0.16;
      var rad = appMode === 'intro' ? 16.5 : 14.5;
      camera.position.set(
        Math.sin(introCameraAngle) * rad,
        appMode === 'intro' ? 5.2 : 4.1,
        5.5 + Math.cos(introCameraAngle) * (rad * 0.65)
      );
      camera.lookAt(0, 2.0, 2.0);
      updateNpcs(dt);
    } else if (appMode === 'playing') {
      updatePlayer(dt);
      updateNpcs(dt);

      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.4) {
        hudSyncTimer = 0;
        updateHud();
      }
    }

    renderer.render(scene, camera);
  }

  // ==================== BOOTSTRAP ====================
  window.addEventListener('DOMContentLoaded', function() {
    if (typeof THREE === 'undefined') {
      document.getElementById('intro-status').textContent = 'Gagal memuat Three.js. Pastikan koneksi internet aktif saat pertama membuka.';
      return;
    }
    initThree();
    applyShelvesStockFromSave();
    updateSettingsUI();
    bindInputs();

    // Update badge status Cloud di Menu Utama secara real-time
    function renderCloudBadge(st) {
      var badge = document.getElementById('menu-cloud-badge');
      var txt = document.getElementById('menu-cloud-text');
      var pid = document.getElementById('menu-player-id');
      if (badge) badge.className = 'cloud-badge ' + (st.status || '');
      if (txt) txt.textContent = st.text || 'Siap';
      if (pid) pid.textContent = st.playerId || '';
    }
    cloudSync.onStatusChange(renderCloudBadge);
    renderCloudBadge({ status: cloudSync.status, text: cloudSync.statusText, playerId: cloudSync.playerId });

    // Tarik data terbaru dari Cloud saat aplikasi dibuka
    syncCloudOnStartup();

    // Auto-save berkala tiap 20 detik saat bermain
    var intervalMs = (global.APP_CONFIG && global.APP_CONFIG.AUTO_SYNC_INTERVAL_MS) || 20000;
    autoSyncTimer = setInterval(function() {
      if (appMode === 'playing') persistSave(false);
    }, intervalMs);

    // Spawn 2 initial background customers so the live menu looks vibrant
    spawnCustomerNpc();
    spawnCustomerNpc();
    runIntroProgress();
    animate();
  });
})(window);
