(function(global) {
  'use strict';

  // ==================== CONSTANTS & PRODUCT CATALOG ====================
  var STORAGE_KEY_SAVE = 'indomaret_life3d_save_v1';
  var STORAGE_KEY_SETTINGS = 'indomaret_life3d_settings_v1';

  var PRODUCTS = [
    { id: 'indomie', name: 'Indomie Goreng', price: 3500, cost: 2400, shelfId: 'mie', tex: 'indomie' },
    { id: 'sedaap', name: 'Mie Sedaap Soto', price: 3500, cost: 2400, shelfId: 'mie', tex: 'sedaap' },
    { id: 'chitato', name: 'Chitato Sapi Panggang', price: 11500, cost: 8000, shelfId: 'snack', tex: 'chitato' },
    { id: 'roti', name: 'Sari Roti Sobek', price: 13500, cost: 9200, shelfId: 'snack', tex: 'roti' },
    { id: 'teh', name: 'Teh Pucuk Harum 350ml', price: 4500, cost: 2900, shelfId: 'chiller', tex: 'teh' },
    { id: 'aqua', name: 'AQUA Botol 600ml', price: 4000, cost: 2300, shelfId: 'chiller', tex: 'aqua' },
    { id: 'susu', name: 'Ultra Milk Cokelat', price: 7500, cost: 5200, shelfId: 'chiller', tex: 'ultra' },
    { id: 'eskrim', name: 'Es Krim Cornetto', price: 7000, cost: 4500, shelfId: 'freezer', tex: 'chitato' },
    { id: 'minyak', name: 'Bimoli Minyak Goreng 1L', price: 18500, cost: 14200, shelfId: 'sembako', tex: 'minyak' },
    { id: 'sabun', name: 'Lifebuoy Body Wash', price: 22500, cost: 16800, shelfId: 'home', tex: 'sabun' }
  ];

  var UPGRADES = [
    { id: 'fastScan', name: 'Scanner Laser Turbo', desc: 'Scan 2x lebih cepat + bonus pelayanan Rp 1.000', price: 150000 },
    { id: 'promoJSM', name: 'Spanduk Promo JSM', desc: 'Pengunjung datang 35% lebih ramai & belanja lebih banyak', price: 220000 },
    { id: 'autoCashier', name: 'Rekan Kasir Shift', desc: 'Rekan kasir ikut melayani antrean secara otomatis', price: 450000 },
    { id: 'energyCoffee', name: 'Mesin Point Coffee Pro', desc: 'Stamina hemat 40% & pemulihan lebih cepat', price: 180000 }
  ];

  // ==================== GLOBAL STATE ====================
  var settings = loadSettings();
  var saveData = loadSaveData();
  var audio = new global.AudioEngine();
  var cloudSync = new global.CloudSync();
  var autoSyncTimer = null;

  var scene, camera, renderer, clock;
  var envMapRT = null;
  var skyUniforms = null;
  var sunLight, hemiLight, storeLights = [], neonLights = [], streetLampLights = [];
  var floorMaterial = null;
  var sunOrb = null;
  var slidingDoorL = null, slidingDoorR = null;
  var doorOpenAmount = 0;
  var doorChimeCooldown = 0;

  var shelves = [];
  var spills = [];
  var trees = [];
  var clouds = [];
  var trafficCars = [];
  var shoppers = [];
  var jukirPerson = null;
  var assistantPerson = null;

  var appMode = 'intro'; // 'intro' | 'menu' | 'playing' | 'paused'
  var cameraMode = 'first'; // 'first' | 'third'
  var player = {
    pos: new THREE.Vector3(0, 0, 3.6),
    yaw: Math.PI,
    pitch: 0,
    speed: 3.7,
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
  var introCameraAngle = 0.52;
  var spawnTimer = 2.0;
  var spillTimer = 38.0;
  var fpsFrames = 0;
  var fpsAcc = 0;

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
      timeMinutes: 7 * 60,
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
    if (assistantPerson) assistantPerson.root.visible = !!saveData.upgrades.autoCashier;
    updateHud();
  }

  function syncCloudOnStartup() {
    if (!cloudSync) return;
    cloudSync.pullFromCloud().then(function(res) {
      if (res && res.ok && res.found && res.data) {
        var localTime = saveData.updatedAt ? Date.parse(saveData.updatedAt) : 0;
        var remoteTime = res.data.updatedAt ? Date.parse(res.data.updatedAt) : 0;
        if (remoteTime >= localTime || res.data.customersServed > saveData.customersServed) {
          applyLoadedCloudData(res.data);
          showToast('Data toko dipulihkan otomatis dari Cloud!');
        } else {
          cloudSync.scheduleSave(saveData, true);
        }
      } else if (res && res.ok && !res.found) {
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

  // ==================== PROCEDURAL HDR-LIKE ENVIRONMENT REFLECTION MAP ====================
  function createProceduralEnvMap() {
    try {
      if (typeof THREE.PMREMGenerator === 'undefined') return null;
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      var envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0xc8dcf0);

      // Warm ceiling bounce + cool sky light panels for realistic PBR reflections on ceramic/glass/metal
      var topPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      topPanel.rotation.x = Math.PI / 2;
      topPanel.position.y = 10;
      envScene.add(topPanel);

      var warmStrip1 = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.3, 1.5),
        new THREE.MeshBasicMaterial({ color: 0xfff8eb })
      );
      warmStrip1.position.set(0, 8, -4);
      envScene.add(warmStrip1);

      var warmStrip2 = warmStrip1.clone();
      warmStrip2.position.set(0, 8, 4);
      envScene.add(warmStrip2);

      var groundPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.MeshBasicMaterial({ color: 0x6b7280, side: THREE.DoubleSide })
      );
      groundPanel.rotation.x = -Math.PI / 2;
      groundPanel.position.y = -6;
      envScene.add(groundPanel);

      var rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      return rt;
    } catch (e) {
      return null;
    }
  }

  // ==================== THREE.JS PHOTOREALISTIC SCENE SETUP ====================
  function initThree() {
    var canvas = document.getElementById('game-canvas');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.physicallyCorrectLights = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setSize(window.innerWidth, window.innerHeight);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b8e6);
    scene.fog = new THREE.FogExp2(0xcbdff2, 0.0085);

    envMapRT = createProceduralEnvMap();

    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 200);
    clock = new THREE.Clock();

    // Natural Photorealistic Lighting (Sky Hemisphere + Crisp Daylight Sun)
    hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x6b655c, 0.72);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff6e5, 1.18);
    sunLight.position.set(20, 30, 22);
    sunLight.shadow.camera.left = -24;
    sunLight.shadow.camera.right = 24;
    sunLight.shadow.camera.top = 24;
    sunLight.shadow.camera.bottom = -24;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    buildAtmosphericSky();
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

  // ==================== REAL-TIME GRAPHICS QUALITY (LOW / MEDIUM / HIGH) ====================
  function applyGraphicsQuality(level, silent) {
    settings.graphics = level;
    persistSettings();

    var dpr = window.devicePixelRatio || 1;
    if (level === 'low') {
      renderer.setPixelRatio(Math.min(dpr, 0.78));
      renderer.shadowMap.enabled = false;
      sunLight.castShadow = false;
      scene.environment = null;
      scene.fog.density = 0.012;
      if (floorMaterial) { floorMaterial.roughness = 0.65; floorMaterial.metalness = 0.02; floorMaterial.envMapIntensity = 0.0; }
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
      scene.environment = envMapRT ? envMapRT.texture : null;
      scene.fog.density = 0.008;
      if (floorMaterial) { floorMaterial.roughness = 0.28; floorMaterial.metalness = 0.08; floorMaterial.envMapIntensity = 0.55; }
      setPointLightsVisible(true, 0.90);
      setTrafficDensity(5);
    } else {
      // HIGH (ULTRA REAL-LIFE PBR)
      renderer.setPixelRatio(Math.min(dpr, 2.0));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      scene.environment = envMapRT ? envMapRT.texture : null;
      scene.fog.density = 0.0055;
      if (floorMaterial) { floorMaterial.roughness = 0.16; floorMaterial.metalness = 0.14; floorMaterial.envMapIntensity = 0.95; }
      setPointLightsVisible(true, 1.15);
      setTrafficDensity(7);
    }

    updateSettingsUI();
    if (!silent) {
      var labels = { low: 'RENDAH (Lancar 60 FPS)', medium: 'SEDANG (Real-Life Seimbang)', high: 'TINGGI (Ultra Real-Life PBR)' };
      showToast('Grafik diubah ke: ' + (labels[level] || level));
    }
  }

  function setPointLightsVisible(visible, intensityScale) {
    var scale = intensityScale || 1;
    for (var i = 0; i < storeLights.length; i++) {
      storeLights[i].visible = visible;
      storeLights[i].intensity = 0.62 * scale;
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

  // ==================== REAL-LIFE ATMOSPHERIC SKY & SOFT CLOUDS ====================
  function buildAtmosphericSky() {
    skyUniforms = {
      topColor: { value: new THREE.Color(0x2b6cb0) },
      horizonColor: { value: new THREE.Color(0xdbeafe) },
      bottomColor: { value: new THREE.Color(0x94a3b8) }
    };

    var skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: [
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 horizonColor;',
        'uniform vec3 bottomColor;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  float h = normalize(vWorldPos).y;',
        '  vec3 col = h >= 0.0 ? mix(horizonColor, topColor, pow(max(h, 0.0), 0.55)) : mix(horizonColor, bottomColor, pow(min(-h, 1.0), 0.7));',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      depthWrite: false
    });

    var skyDome = new THREE.Mesh(new THREE.SphereGeometry(145, 24, 16), skyMat);
    scene.add(skyDome);

    // Subtle soft sun halo
    sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
    );
    sunOrb.position.set(28, 42, -38);
    scene.add(sunOrb);

    // Soft realistic translucent wispy cloud layers (Canvas radial alpha texture, zero cartoon spheres)
    var cCanvas = document.createElement('canvas');
    cCanvas.width = 256; cCanvas.height = 128;
    var cctx = cCanvas.getContext('2d');
    var blobs = [[70, 66, 52], [128, 52, 62], [184, 68, 48], [104, 72, 46], [156, 72, 46]];
    for (var b = 0; b < blobs.length; b++) {
      var bx = blobs[b][0], by = blobs[b][1], br = blobs[b][2];
      var rg = cctx.createRadialGradient(bx, by, 4, bx, by, br);
      rg.addColorStop(0, 'rgba(255,255,255,0.68)');
      rg.addColorStop(0.55, 'rgba(241,245,249,0.28)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      cctx.fillStyle = rg;
      cctx.fillRect(0, 0, 256, 128);
    }
    var cloudTex = new THREE.CanvasTexture(cCanvas);
    var cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    for (var i = 0; i < 12; i++) {
      var cm = new THREE.Mesh(new THREE.PlaneGeometry(18 + Math.random() * 14, 9 + Math.random() * 5), cloudMat);
      cm.rotation.x = Math.PI / 2;
      cm.position.set(-65 + Math.random() * 130, 32 + Math.random() * 12, -45 + Math.random() * 80);
      scene.add(cm);
      clouds.push({ mesh: cm, speed: 0.35 + Math.random() * 0.45 });
    }
  }

  // ==================== REAL-LIFE INDOMARET BUILDING & WORLD ====================
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ });
  }

  function buildWorld() {
    var Tex = global.TexGen;

    // 1. Natural neighborhood ground
    var groundMat = new THREE.MeshStandardMaterial({ color: 0x4b5d44, roughness: 0.96 });
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 160), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // 2. Concrete Paving Block Parking Lot with Bump Map
    var pavingMat = new THREE.MeshStandardMaterial({
      map: Tex.pavingBlock(),
      bumpMap: Tex.pavingBump(),
      bumpScale: 0.035,
      roughness: 0.88
    });
    var parking = new THREE.Mesh(new THREE.PlaneGeometry(25, 15.5), pavingMat);
    parking.rotation.x = -Math.PI / 2;
    parking.position.set(0, 0.0, 11.6);
    parking.receiveShadow = true;
    scene.add(parking);

    // Concrete drainage curb & sidewalk between parking and road
    var curbMat = new THREE.MeshStandardMaterial({ color: 0xbec6cf, roughness: 0.85 });
    var curb = new THREE.Mesh(new THREE.BoxGeometry(38, 0.16, 1.35), curbMat);
    curb.position.set(0, 0.06, 19.0);
    curb.receiveShadow = true;
    scene.add(curb);

    // Painted black-and-white Indonesian street curb markings
    for (var k = -16; k <= 16; k += 2) {
      var stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.17, 0.18),
        new THREE.MeshStandardMaterial({ color: (Math.abs(k) % 4 === 0) ? 0x1e293b : 0xf1f5f9, roughness: 0.8 })
      );
      stripe.position.set(k, 0.065, 19.62);
      scene.add(stripe);
    }

    // 3. Weathered Indonesian 2-Lane Asphalt Road
    var roadMat = new THREE.MeshStandardMaterial({ map: Tex.asphaltRoad(), roughness: 0.86 });
    var road = new THREE.Mesh(new THREE.PlaneGeometry(160, 10.5), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 24.8);
    road.receiveShadow = true;
    scene.add(road);

    // 4. REAL-LIFE INDOMARET STORE INTERIOR (X: -7..7, Z: -7..5, Height: 4.25m)
    floorMaterial = new THREE.MeshStandardMaterial({
      map: Tex.ceramicFloor(),
      bumpMap: Tex.ceramicFloorBump(),
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.10,
      envMapIntensity: 0.7
    });
    var storeFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), floorMaterial);
    storeFloor.rotation.x = -Math.PI / 2;
    storeFloor.position.set(0, 0.02, -1);
    storeFloor.receiveShadow = true;
    scene.add(storeFloor);

    // Front Porch Tiled Terrace
    var porch = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.10, 2.3),
      new THREE.MeshStandardMaterial({ map: Tex.ceramicFloor(), roughness: 0.45 })
    );
    porch.position.set(0, 0.01, 6.05);
    porch.receiveShadow = true;
    scene.add(porch);

    // Heavy-duty Entrance Rubber Mat
    var matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.022, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.96 })
    );
    matMesh.position.set(0, 0.068, 5.45);
    scene.add(matMesh);

    var wallMat = new THREE.MeshStandardMaterial({ map: Tex.plasterWall(), roughness: 0.86 });
    var acpBlueMat = new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.36, metalness: 0.32 });
    var acpRedMat = new THREE.MeshStandardMaterial({ color: 0xe31e24, roughness: 0.38, metalness: 0.24 });
    var acpYellowMat = new THREE.MeshStandardMaterial({ color: 0xffd100, roughness: 0.38, metalness: 0.22 });
    var aluFrameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.78 });
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe, roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.28, envMapIntensity: 1.2
    });

    // Back, Left & Right Interior Walls
    var backWall = new THREE.Mesh(new THREE.BoxGeometry(14.3, 4.25, 0.28), wallMat);
    backWall.position.set(0, 2.125, -7);
    backWall.receiveShadow = true; backWall.castShadow = true;
    scene.add(backWall);
    addCollider(-7.2, 7.2, -7.4, -6.7);

    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.25, 12.3), wallMat);
    leftWall.position.set(-7, 2.125, -1);
    leftWall.receiveShadow = true; leftWall.castShadow = true;
    scene.add(leftWall);
    addCollider(-7.4, -6.7, -7.2, 5.2);

    var rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.25, 12.3), wallMat);
    rightWall.position.set(7, 2.125, -1);
    rightWall.receiveShadow = true; rightWall.castShadow = true;
    scene.add(rightWall);
    addCollider(6.7, 7.4, -7.2, 5.2);

    // Interior Wall Blue-Yellow-Red Accent Ribbon
    var wallAccent = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.14, 0.04), acpBlueMat);
    wallAccent.position.set(0, 3.65, -6.84);
    scene.add(wallAccent);

    // Exterior Structural Pillars (Left & Right Front Corners)
    var pillarMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.55 });
    [-7.0, 7.0].forEach(function(px) {
      var pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.3, 0.62), pillarMat);
      pil.position.set(px, 2.15, 5.05);
      pil.castShadow = true; pil.receiveShadow = true;
      scene.add(pil);
    });

    // Front Full-Height Tempered Glass Storefront + Aluminum Mullions
    var baseKickL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.52, 0.24), acpBlueMat);
    baseKickL.position.set(-4.05, 0.26, 5.0);
    scene.add(baseKickL);
    var glassL = new THREE.Mesh(new THREE.BoxGeometry(5.45, 3.0, 0.05), glassMat);
    glassL.position.set(-4.05, 2.02, 5.0);
    scene.add(glassL);
    addCollider(-7.2, -1.35, 4.75, 5.25);

    var baseKickR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.52, 0.24), acpBlueMat);
    baseKickR.position.set(4.05, 0.26, 5.0);
    scene.add(baseKickR);
    var glassR = new THREE.Mesh(new THREE.BoxGeometry(5.45, 3.0, 0.05), glassMat);
    glassR.position.set(4.05, 2.02, 5.0);
    scene.add(glassR);
    addCollider(1.35, 7.2, 4.75, 5.25);

    // Vertical & horizontal aluminum mullions across storefront glass
    [-6.7, -4.05, -1.35, 1.35, 4.05, 6.7].forEach(function(mx) {
      var mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.55, 0.12), aluFrameMat);
      mullion.position.set(mx, 1.78, 5.0);
      scene.add(mullion);
    });
    var transomBar = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.10, 0.14), aluFrameMat);
    transomBar.position.set(0, 2.75, 5.0);
    scene.add(transomBar);

    var frontHeader = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.72, 0.26), wallMat);
    frontHeader.position.set(0, 3.88, 5.0);
    scene.add(frontHeader);

    // Automatic Sliding Glass Doors with Stainless Handles & Safety Decal Band
    function makeDoorLeaf(side) {
      var g = new THREE.Group();
      var pane = new THREE.Mesh(new THREE.BoxGeometry(1.28, 2.68, 0.045), glassMat);
      g.add(pane);
      var fTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.09, 0.08), aluFrameMat);
      fTop.position.y = 1.32; g.add(fTop);
      var fBot = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.08), aluFrameMat);
      fBot.position.y = -1.28; g.add(fBot);
      var fSide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.68, 0.08), aluFrameMat);
      fSide.position.x = -side * 0.63; g.add(fSide);

      // Authentic Indomaret blue-yellow-red frosted safety band across middle of glass door
      var bandB = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.07, 0.052), acpBlueMat);
      bandB.position.y = 0.04; g.add(bandB);
      var bandR = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.05, 0.052), acpRedMat);
      bandR.position.y = -0.02; g.add(bandR);
      var bandY = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.04, 0.052), acpYellowMat);
      bandY.position.y = -0.065; g.add(bandY);

      // Stainless vertical push/pull handle
      var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), aluFrameMat);
      handle.position.set(-side * 0.48, -0.05, 0.06);
      g.add(handle);
      return g;
    }

    slidingDoorL = makeDoorLeaf(-1);
    slidingDoorL.position.set(-0.65, 1.38, 4.98);
    scene.add(slidingDoorL);

    slidingDoorR = makeDoorLeaf(1);
    slidingDoorR.position.set(0.65, 1.38, 4.98);
    scene.add(slidingDoorR);

    // Acoustic Tile Ceiling Grid + Recessed LED Troffers + Roof Slab
    var ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(14.0, 12.0),
      new THREE.MeshStandardMaterial({ map: Tex.ceilingGrid(), roughness: 0.90 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 4.20, -1);
    scene.add(ceiling);

    var roofSlab = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.30, 12.8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 })
    );
    roofSlab.position.set(0, 4.38, -1);
    roofSlab.castShadow = true;
    scene.add(roofSlab);

    // Authentic Multi-Layered Indomaret Overhang Fascia Canopy
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(15.4, 1.36, 2.35), acpBlueMat);
    canopy.position.set(0, 4.68, 6.08);
    canopy.castShadow = true;
    scene.add(canopy);

    // Side Fascia Tri-Color Strips (visible from angled views!)
    [-7.72, 7.72].forEach(function(sx) {
      var sideR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 2.36), acpRedMat);
      sideR.position.set(sx, 4.58, 6.08); scene.add(sideR);
      var sideY = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 2.36), acpYellowMat);
      sideY.position.set(sx, 4.19, 6.08); scene.add(sideY);
    });

    // Illuminated Acrylic Front Signboard
    var signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14.8, 1.28),
      new THREE.MeshStandardMaterial({
        map: Tex.indomaretSign(),
        emissive: 0xffffff,
        emissiveMap: Tex.indomaretSign(),
        emissiveIntensity: 0.42,
        roughness: 0.25,
        metalness: 0.1
      })
    );
    signMesh.position.set(0, 4.68, 7.27);
    scene.add(signMesh);

    // Canopy Downlights (real architectural soffit spotlights on porch)
    var soffitLight = new THREE.PointLight(0xf0f9ff, 0.95, 15);
    soffitLight.position.set(0, 3.85, 6.9);
    scene.add(soffitLight);
    neonLights.push(soffitLight);

    // Interior Recessed LED Panel Fixtures + Cool-White Store Lighting
    var ledEmissiveMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    var ledCoords = [[-3.6, -3.6], [0, -3.6], [3.6, -3.6], [-3.6, 1.4], [0, 1.4], [3.6, 1.4]];
    for (var i = 0; i < ledCoords.length; i++) {
      var lx = ledCoords[i][0], lz = ledCoords[i][1];
      var frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.55), aluFrameMat);
      frame.position.set(lx, 4.18, lz); scene.add(frame);
      var panel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.46), ledEmissiveMat);
      panel.position.set(lx, 4.17, lz); scene.add(panel);

      // Add point light at 4 key corners for balanced GPU performance
      if (lx !== 0) {
        var pl = new THREE.PointLight(0xf8fafc, 0.65, 13);
        pl.position.set(lx, 3.85, lz);
        scene.add(pl);
        storeLights.push(pl);
      }
    }

    // Ceiling Dome CCTV Camera & Wall Split AC Unit
    var cctvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    cctvBase.position.set(-4.4, 4.16, 1.6);
    scene.add(cctvBase);
    var cctvDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.5 })
    );
    cctvDome.position.set(-4.4, 4.11, 1.6);
    scene.add(cctvDome);

    var acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.38, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
    );
    acUnit.position.set(4.6, 3.55, -6.70);
    scene.add(acUnit);
    var acVent = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.05), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    acVent.position.set(4.6, 3.43, -6.52);
    scene.add(acVent);

    // Overhead Aisle Hanging Category Signs
    var aisle1 = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.42, 0.06),
      new THREE.MeshStandardMaterial({ map: Tex.aisleSign('MIE INSTAN  •  SNACK & ROTI'), roughness: 0.4 })
    );
    aisle1.position.set(0.0, 3.42, -0.5);
    scene.add(aisle1);

    var aisle2 = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.42, 0.06),
      new THREE.MeshStandardMaterial({ map: Tex.aisleSign('SEMBAKO  •  SABUN & RUMAH'), roughness: 0.4 })
    );
    aisle2.position.set(4.6, 3.42, 0.8);
    aisle2.rotation.y = Math.PI / 2;
    scene.add(aisle2);

    // ==================== INTERIOR REAL-LIFE FIXTURES ====================
    buildCashierCounter();
    buildGondolaShelf('mie', 'Rak Mie Instan', -1.8, -0.5, ['indomie', 'sedaap'], 'pouch');
    buildGondolaShelf('snack', 'Rak Snack & Roti', 1.8, -0.5, ['chitato', 'roti'], 'snack');
    buildGondolaShelf('sembako', 'Rak Sembako & Minyak', 4.6, -0.5, ['minyak'], 'bottle');
    buildGondolaShelf('home', 'Rak Sabun & Rumah', 4.6, 2.3, ['sabun'], 'bottle');
    buildBeverageChiller();
    buildIceCreamFreezer();
    buildStorageWarehouse();
    buildPointCoffeeCorner();
    buildSpillSpots();

    // ==================== EXTERIOR STREET, RUKO, TOTEM & TRAFFIC ====================
    buildExteriorDetails();
    buildTreesAndRuko();
    buildTraffic();
    buildSpecialPeople();
  }

  // ==================== REAL-LIFE INDOMARET CASHIER COUNTER ====================
  function buildCashierCounter() {
    var Tex = global.TexGen;
    var g = new THREE.Group();
    g.position.set(-4.4, 0, 2.1);
    scene.add(g);

    var blueBodyMat = new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.42, metalness: 0.12 });
    var whiteTopMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.22, metalness: 0.06 });
    var stainlessMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.82 });
    var yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd100, roughness: 0.35 });
    var redMat = new THREE.MeshStandardMaterial({ color: 0xe31e24, roughness: 0.35 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.25 });

    // Main commercial checkout counter + stainless steel kickplate
    var mainDesk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.96, 0.88), blueBodyMat);
    mainDesk.position.set(0, 0.48, 0);
    mainDesk.castShadow = true; mainDesk.receiveShadow = true;
    g.add(mainDesk);

    var kickplate = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.12, 0.90), stainlessMat);
    kickplate.position.set(0, 0.06, 0);
    g.add(kickplate);

    var topCounter = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.06, 0.98), whiteTopMat);
    topCounter.position.set(0, 0.99, 0);
    topCounter.receiveShadow = true;
    g.add(topCounter);

    // Classic Indomaret yellow + red fascia bands on customer-facing front
    var bandY = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.09, 0.04), yellowMat);
    bandY.position.set(0, 0.86, 0.44); g.add(bandY);
    var bandR = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.07, 0.04), redMat);
    bandR.position.set(0, 0.78, 0.44); g.add(bandR);

    // Front Recessed Impulse Buy Candy & Chocolate Display Rack (facing customers!)
    var impFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.54, 0.16), stainlessMat);
    impFrame.position.set(0.75, 0.44, 0.48);
    g.add(impFrame);
    var candyCols = [0x92400e, 0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a, 0xec4899];
    for (var cr = 0; cr < 2; cr++) {
      for (var cc = 0; cc < 7; cc++) {
        var bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.12, 0.08),
          new THREE.MeshStandardMaterial({ color: candyCols[(cr * 3 + cc) % candyCols.length], roughness: 0.35 })
        );
        bar.position.set(0.14 + cc * 0.20, 0.32 + cr * 0.22, 0.55);
        g.add(bar);
      }
    }

    // Dual-Screen Commercial POS Terminal (Cashier Screen + Customer Price Display)
    var posBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.22), darkMat);
    posBase.position.set(-0.45, 1.04, 0.02); g.add(posBase);
    var posArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.28, 10), darkMat);
    posArm.position.set(-0.45, 1.18, 0.02); g.add(posArm);

    var posMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.045), darkMat);
    posMonitor.position.set(-0.45, 1.36, 0.02);
    posMonitor.rotation.x = 0.12;
    g.add(posMonitor);

    var posUiScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.30),
      new THREE.MeshBasicMaterial({ map: Tex.posScreen() })
    );
    posUiScreen.position.set(-0.45, 1.36, -0.005);
    posUiScreen.rotation.y = Math.PI;
    posUiScreen.rotation.x = -0.12;
    g.add(posUiScreen);

    // Customer-facing secondary pole display
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8), darkMat);
    pole.position.set(-0.08, 1.18, 0.22); g.add(pole);
    var custScreen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.04), darkMat);
    custScreen.position.set(-0.08, 1.36, 0.22); g.add(custScreen);
    var custLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.075), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    custLcd.position.set(-0.08, 1.36, 0.242); g.add(custLcd);

    // Cash Drawer + Thermal Receipt Printer (with white paper sticking out!)
    var drawer = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.42), darkMat);
    drawer.position.set(0.22, 1.07, -0.08); g.add(drawer);

    var printer = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.18), darkMat);
    printer.position.set(0.58, 1.08, -0.02); g.add(printer);
    var receiptPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.08, 0.10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    receiptPaper.position.set(0.58, 1.18, -0.02);
    receiptPaper.rotation.x = -0.25;
    g.add(receiptPaper);

    // Handheld Barcode Scanner on Stand + Subtle Red Laser Glow
    var scanStand = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.05, 0.24, 8), darkMat);
    scanStand.position.set(-0.98, 1.14, 0.14); g.add(scanStand);
    var scanHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.13), darkMat);
    scanHead.position.set(-0.98, 1.26, 0.18);
    scanHead.rotation.x = 0.45;
    g.add(scanHead);
    var laserGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.012), new THREE.MeshBasicMaterial({ color: 0xff2222, side: THREE.DoubleSide }));
    laserGlow.position.set(-0.98, 1.03, 0.24);
    laserGlow.rotation.x = -Math.PI / 2;
    g.add(laserGlow);

    // EDC Card Payment Machine (BCA/Mandiri) + QRIS Standee
    var edc = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.17), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 }));
    edc.position.set(0.88, 1.05, 0.24);
    edc.rotation.x = 0.22;
    g.add(edc);

    var qris = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.25, 0.025),
      new THREE.MeshStandardMaterial({ map: Tex.qrisStandee(), roughness: 0.3 })
    );
    qris.position.set(1.22, 1.15, 0.26);
    g.add(qris);

    // Hanging Illuminated KASIR Signboard
    var kasirSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.46, 0.08),
      new THREE.MeshStandardMaterial({ map: Tex.kasirHeader(), emissive: 0xffffff, emissiveMap: Tex.kasirHeader(), emissiveIntensity: 0.22, roughness: 0.35 })
    );
    kasirSign.position.set(0, 3.35, 0);
    g.add(kasirSign);
    [-1.1, 1.1].forEach(function(rx) {
      var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), stainlessMat);
      rod.position.set(rx, 3.88, 0);
      g.add(rod);
    });

    // Behind-Cashier Tall Wall Cabinet (Tobacco, Medicines, Top-Up & Bill Services)
    var backCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 2.35, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    backCabinet.position.set(-6.75, 1.95, 1.6);
    scene.add(backCabinet);

    var backDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.15),
      new THREE.MeshStandardMaterial({ map: Tex.cashierBackWall(), roughness: 0.35 })
    );
    backDisplay.position.set(-6.57, 1.95, 1.6);
    backDisplay.rotation.y = Math.PI / 2;
    scene.add(backDisplay);

    addCollider(-6.2, -2.55, 1.55, 2.7);
  }

  // ==================== REAL-LIFE GONDOLA SHELVES & BRANDED PRODUCTS ====================
  function buildGondolaShelf(id, label, x, z, texKinds, shapeType) {
    var Tex = global.TexGen;
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var steelMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.38, metalness: 0.38 });
    var pegMat = new THREE.MeshStandardMaterial({ map: Tex.pegboard(), roughness: 0.55, metalness: 0.25 });
    var priceRailMat = new THREE.MeshStandardMaterial({ map: Tex.priceRail(), roughness: 0.4 });
    var baseMat = new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.48 });

    // Solid bottom base plinth + perforated metal pegboard spine
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 2.48), baseMat);
    plinth.position.y = 0.09;
    plinth.castShadow = true; plinth.receiveShadow = true;
    grp.add(plinth);

    var spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 2.42), pegMat);
    spine.position.y = 1.02;
    spine.castShadow = true;
    grp.add(spine);

    // Vertical structural steel uprights
    [-1.18, 0, 1.18].forEach(function(uz) {
      var up = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.96, 0.06), steelMat);
      up.position.set(0, 1.02, uz);
      grp.add(up);
    });

    // Top gondola header cap
    var topCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 2.46), baseMat);
    topCap.position.y = 1.98;
    grp.add(topCap);

    var itemMeshes = [];
    var levels = [0.22, 0.66, 1.10, 1.54];
    var prodMats = texKinds.map(function(tk) {
      return new THREE.MeshStandardMaterial({
        map: Tex.productLabel(tk),
        roughness: shapeType === 'bottle' ? 0.22 : 0.42,
        metalness: shapeType === 'bottle' ? 0.08 : 0.02
      });
    });
    var capMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });

    for (var l = 0; l < levels.length; l++) {
      var board = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.036, 2.42), steelMat);
      board.position.y = levels[l];
      board.receiveShadow = true;
      grp.add(board);

      // Authentic Price Tag Strip along BOTH front lips of every shelf!
      [-0.415, 0.415].forEach(function(lipX) {
        var strip = new THREE.Mesh(new THREE.PlaneGeometry(2.40, 0.055), priceRailMat);
        strip.position.set(lipX, levels[l] - 0.005, 0);
        strip.rotation.y = lipX > 0 ? Math.PI / 2 : -Math.PI / 2;
        grp.add(strip);
      });

      // Populate shelf with realistic 3D branded Indonesian products
      for (var side = -1; side <= 1; side += 2) {
        for (var col = 0; col < 6; col++) {
          var pMat = prodMats[(l + col) % prodMats.length];
          var pz = -0.96 + col * 0.384;
          var px = side * 0.23;
          var itemObj;

          if (shapeType === 'bottle') {
            var bg = new THREE.Group();
            var body = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.25, 10), pMat);
            body.position.y = 0.125;
            body.castShadow = true;
            bg.add(body);
            var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.048, 0.06, 8), capMat);
            neck.position.y = 0.275;
            bg.add(neck);
            bg.position.set(px, levels[l] + 0.02, pz);
            itemObj = bg;
          } else if (shapeType === 'snack') {
            // Puffed chip bag / bread loaf silhouette
            var bag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.24), pMat);
            bag.position.set(px, levels[l] + 0.16, pz);
            bag.rotation.z = side * -0.06; // slightly leaning realistically on shelf
            bag.castShadow = true;
            itemObj = bag;
          } else {
            // Instant noodle standing retail packs
            var pack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.28), pMat);
            pack.position.set(px, levels[l] + 0.14, pz);
            pack.castShadow = true;
            itemObj = pack;
          }
          grp.add(itemObj);
          itemMeshes.push(itemObj);
        }
      }
    }

    addCollider(x - 0.56, x + 0.56, z - 1.34, z + 1.34);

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

  // ==================== REAL-LIFE 4-DOOR COMMERCIAL BEVERAGE CHILLER ====================
  function buildBeverageChiller() {
    var Tex = global.TexGen;
    var x = 1.6, z = -6.28;
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.8 });

    var cabinet = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.45, 0.96), bodyMat);
    cabinet.position.y = 1.225;
    cabinet.castShadow = true;
    grp.add(cabinet);

    // Top Illuminated Cooler Header
    var header = new THREE.Mesh(
      new THREE.PlaneGeometry(4.48, 0.34),
      new THREE.MeshStandardMaterial({
        map: Tex.aisleSign('MINUMAN DINGIN  •  FRESH CHILLER'),
        emissive: 0xffffff,
        emissiveMap: Tex.aisleSign('MINUMAN DINGIN  •  FRESH CHILLER'),
        emissiveIntensity: 0.35
      })
    );
    header.position.set(0, 2.25, 0.49);
    grp.add(header);

    // Bright refrigerated white interior back wall
    var innerBack = new THREE.Mesh(
      new THREE.PlaneGeometry(4.36, 1.88),
      new THREE.MeshBasicMaterial({ color: 0xedf6ff })
    );
    innerBack.position.set(0, 1.12, 0.40);
    grp.add(innerBack);

    var drinkMats = [
      new THREE.MeshStandardMaterial({ map: Tex.productLabel('aqua'), roughness: 0.16, metalness: 0.1 }),
      new THREE.MeshStandardMaterial({ map: Tex.productLabel('teh'), roughness: 0.18, metalness: 0.08 }),
      new THREE.MeshStandardMaterial({ map: Tex.productLabel('ultra'), roughness: 0.28 })
    ];
    var capMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 });

    var itemMeshes = [];
    for (var row = 0; row < 4; row++) {
      var sy = 0.38 + row * 0.43;
      var wireRack = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.025, 0.42), chromeMat);
      wireRack.position.set(0, sy - 0.02, 0.22);
      grp.add(wireRack);

      for (var c = 0; c < 12; c++) {
        var dm = drinkMats[(row + Math.floor(c / 4)) % drinkMats.length];
        var bg = new THREE.Group();
        var bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.24, 10), dm);
        bottle.position.y = 0.12;
        bg.add(bottle);
        var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.04, 8), capMat);
        cap.position.y = 0.255;
        bg.add(cap);
        bg.position.set(-1.98 + c * 0.36, sy, 0.24);
        grp.add(bg);
        itemMeshes.push(bg);
      }
    }

    // 4-Door Glass Frames with Vertical Aluminum Mullions & Stainless Door Handles
    var glass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.36, 1.88),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.3 })
    );
    glass.position.set(0, 1.12, 0.49);
    grp.add(glass);

    [-2.18, -1.09, 0, 1.09, 2.18].forEach(function(dx) {
      var mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.92, 0.06), bodyMat);
      mull.position.set(dx, 1.12, 0.49);
      grp.add(mull);
      if (dx < 2.0) {
        var hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), chromeMat);
        hdl.position.set(dx + 0.14, 1.18, 0.54);
        grp.add(hdl);
      }
    });

    var chillLight = new THREE.PointLight(0xbae6fd, 0.65, 6.5);
    chillLight.position.set(x, 2.0, z + 1.0);
    scene.add(chillLight);
    storeLights.push(chillLight);

    addCollider(x - 2.38, x + 2.38, z - 0.6, z + 0.68);

    shelves.push({
      id: 'chiller',
      label: 'Chiller Minuman Dingin',
      pos: new THREE.Vector3(x, 0, z + 0.72),
      browsePos: new THREE.Vector3(x, 0, z + 1.5),
      stock: 10,
      maxStock: 10,
      itemMeshes: itemMeshes
    });
  }

  // ==================== REAL-LIFE ICE CREAM CHEST FREEZER ====================
  function buildIceCreamFreezer() {
    var Tex = global.TexGen;
    var x = 2.6, z = 3.5;
    var grp = new THREE.Group();
    grp.position.set(x, 0, z);
    scene.add(grp);

    var whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    var box = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.84, 0.94), whiteMat);
    box.position.y = 0.42;
    box.castShadow = true; box.receiveShadow = true;
    grp.add(box);

    // Front & Back printed brand wrap panels
    var wrapMat = new THREE.MeshStandardMaterial({ map: Tex.freezerWrap(), roughness: 0.35 });
    var fWrap = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.74), wrapMat);
    fWrap.position.set(0, 0.42, 0.475); grp.add(fWrap);
    var bWrap = fWrap.clone();
    bWrap.position.z = -0.475; bWrap.rotation.y = Math.PI; grp.add(bWrap);

    var itemMeshes = [];
    var tubCols = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0x78350f, 0x22c55e];
    for (var i = 0; i < 12; i++) {
      var tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.10, 0.085, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: tubCols[i % tubCols.length], roughness: 0.35 })
      );
      tub.position.set(-0.75 + (i % 6) * 0.30, 0.76, i < 6 ? -0.19 : 0.19);
      grp.add(tub);
      itemMeshes.push(tub);
    }

    // Clear sliding top glass lid
    var glassLid = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 0.82),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28, roughness: 0.08 })
    );
    glassLid.rotation.x = -Math.PI / 2;
    glassLid.position.y = 0.855;
    grp.add(glassLid);

    addCollider(x - 1.06, x + 1.06, z - 0.56, z + 0.56);

    shelves.push({
      id: 'freezer',
      label: 'Freezer Es Krim',
      pos: new THREE.Vector3(x, 0, z),
      browsePos: new THREE.Vector3(x, 0, z - 1.08),
      stock: 10,
      maxStock: 10,
      itemMeshes: itemMeshes
    });
  }

  function buildStorageWarehouse() {
    var boxTex = global.TexGen.cardboardBox();
    var boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.88 });
    var pallet = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.12, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 })
    );
    pallet.position.set(-5.2, 0.06, -5.4);
    scene.add(pallet);

    var positions = [
      [-5.6, 0.44, -5.8], [-4.8, 0.44, -5.8], [-5.2, 1.10, -5.8],
      [-5.6, 0.44, -5.0], [-4.8, 0.44, -5.0], [-5.5, 1.10, -5.0]
    ];
    for (var i = 0; i < positions.length; i++) {
      var p = positions[i];
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.68), boxMat);
      b.position.set(p[0], p[1], p[2]);
      b.rotation.y = (i % 3 - 1) * 0.04;
      b.castShadow = true; b.receiveShadow = true;
      scene.add(b);
    }
    addCollider(-6.2, -4.25, -6.35, -4.45);
  }

  // ==================== REAL-LIFE POINT COFFEE & SAY BREAD CORNER ====================
  function buildPointCoffeeCorner() {
    var Tex = global.TexGen;
    var desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.96, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.62 })
    );
    desk.position.set(-2.5, 0.48, -6.32);
    desk.castShadow = true; desk.receiveShadow = true;
    scene.add(desk);

    var marbleTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.90, 0.05, 0.82),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2 })
    );
    marbleTop.position.set(-2.5, 0.98, -6.32);
    scene.add(marbleTop);

    // Commercial Stainless Espresso Machine
    var espMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.65 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.88 });
    var machine = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.42), espMat);
    machine.position.set(-2.9, 1.24, -6.36);
    scene.add(machine);
    var dripTray = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.16), chromeMat);
    dripTray.position.set(-2.9, 1.03, -6.08);
    scene.add(dripTray);

    // Glass Bakery Display Case with Fresh Pastries
    var glassCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.42, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.34, roughness: 0.08 })
    );
    glassCase.position.set(-2.0, 1.22, -6.28);
    scene.add(glassCase);
    for (var p = 0; p < 3; p++) {
      var pastry = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 })
      );
      pastry.scale.set(1.2, 0.65, 0.9);
      pastry.position.set(-2.22 + p * 0.22, 1.08, -6.28);
      scene.add(pastry);
    }

    // Illuminated Point Coffee Menu Signboard on Back Wall
    var menuBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.78, 0.06),
      new THREE.MeshStandardMaterial({
        map: Tex.pointCoffeeSign(),
        emissive: 0xffffff,
        emissiveMap: Tex.pointCoffeeSign(),
        emissiveIntensity: 0.25,
        roughness: 0.35
      })
    );
    menuBoard.position.set(-2.5, 2.55, -6.82);
    scene.add(menuBoard);

    addCollider(-3.55, -1.5, -6.8, -5.85);
  }

  function buildSpillSpots() {
    var coords = [[0.0, 1.2], [3.2, -2.4], [-0.4, -3.5]];
    var spillMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.62
    });
    for (var i = 0; i < coords.length; i++) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(0.52, 20), spillMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(coords[i][0], 0.032, coords[i][1]);
      m.visible = false;
      scene.add(m);
      spills.push({ mesh: m, pos: new THREE.Vector3(coords[i][0], 0, coords[i][1]), active: false });
    }
  }

  // ==================== EXTERIOR PROPS, TOTEM, MOTORCYCLES & NEIGHBORHOOD ====================
  function buildExteriorDetails() {
    var Tex = global.TexGen;

    // Roadside Tall Illuminated Indomaret Totem Pole Sign (classic Indonesian minimarket landmark!)
    var totemPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 5.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 })
    );
    totemPole.position.set(-9.6, 2.7, 17.5);
    totemPole.castShadow = true;
    scene.add(totemPole);

    var totemBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.85, 0.28),
      new THREE.MeshStandardMaterial({
        map: Tex.totemSign(),
        emissive: 0xffffff,
        emissiveMap: Tex.totemSign(),
        emissiveIntensity: 0.38,
        roughness: 0.25
      })
    );
    totemBox.position.set(-9.6, 4.95, 17.5);
    totemBox.castShadow = true;
    scene.add(totemBox);

    // Promo Standing Banner outside entrance
    var banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.80, 1.62, 0.05),
      new THREE.MeshStandardMaterial({ map: Tex.promoBanner(), roughness: 0.42 })
    );
    banner.position.set(2.5, 0.88, 6.5);
    banner.rotation.y = -0.22;
    banner.castShadow = true;
    scene.add(banner);

    // Realistic ATM Kiosk Booth on Front-Left Porch
    var atm = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 2.12, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.32, metalness: 0.22 })
    );
    atm.position.set(-5.7, 1.08, 5.95);
    atm.castShadow = true;
    scene.add(atm);
    var atmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.50, 0.40),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd })
    );
    atmScreen.position.set(-5.7, 1.36, 6.39);
    scene.add(atmScreen);

    // Outdoor Terrace Bench & Dual Waste Bin
    var bench = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.44, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.45, metalness: 0.2 })
    );
    bench.position.set(5.1, 0.24, 6.1);
    bench.castShadow = true;
    scene.add(bench);

    var trash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.20, 0.74, 12),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 })
    );
    trash.position.set(-2.3, 0.38, 6.38);
    trash.castShadow = true;
    scene.add(trash);

    // Detailed Parked Indonesian Matic Scooters (Honda BeAT / Vario style)
    var bikeColors = [0xb91c1c, 0x111827, 0xf1f5f9, 0x1e3a8a];
    for (var i = 0; i < 4; i++) {
      var moto = buildMotorcycleMesh(bikeColors[i]);
      moto.position.set(-5.8 + i * 2.15, 0, 11.4);
      moto.rotation.y = Math.PI * 0.06;
      scene.add(moto);
    }

    // Street Lamps along sidewalk
    [-11.5, 11.5].forEach(function(lx) {
      var pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.115, 6.0, 10),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 })
      );
      pole.position.set(lx, 3.0, 18.6);
      pole.castShadow = true;
      scene.add(pole);

      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 1.1), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 }));
      arm.position.set(lx, 5.9, 19.1);
      scene.add(arm);

      var lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.48), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      lampHead.position.set(lx, 5.84, 19.55);
      scene.add(lampHead);

      var sl = new THREE.PointLight(0xfde68a, 0.0, 20);
      sl.position.set(lx, 5.5, 19.55);
      scene.add(sl);
      streetLampLights.push(sl);
    });
  }

  function buildMotorcycleMesh(bodyColor) {
    var g = new THREE.Group();
    var tireMat = new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 0.88 });
    var rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.7 });
    var bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.24, metalness: 0.35 });
    var plasticMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.78 });

    [0.62, -0.62].forEach(function(wz) {
      var tire = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.068, 10, 16), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(0, 0.27, wz);
      g.add(tire);
      var rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(0, 0.27, wz);
      g.add(rim);
    });

    var floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.76), plasticMat);
    floorboard.position.set(0, 0.34, 0.05); g.add(floorboard);

    var rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.34, 0.86), bodyMat);
    rearBody.position.set(0, 0.62, -0.32);
    rearBody.castShadow = true;
    g.add(rearBody);

    var frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.22), bodyMat);
    frontShield.position.set(0, 0.76, 0.54);
    frontShield.rotation.x = -0.22;
    frontShield.castShadow = true;
    g.add(frontShield);

    var headlight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    headlight.position.set(0, 0.84, 0.65); g.add(headlight);

    var handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8), plasticMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.07, 0.46); g.add(handlebar);

    var seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.74), plasticMat);
    seat.position.set(0, 0.82, -0.26); g.add(seat);

    // Indonesian black license plate on rear
    var plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.015), new THREE.MeshStandardMaterial({ color: 0x09090b }));
    plate.position.set(0, 0.52, -0.77); g.add(plate);

    return g;
  }

  function buildTreesAndRuko() {
    var Tex = global.TexGen;
    var trunkMat = new THREE.MeshStandardMaterial({ map: Tex.treeBark(), roughness: 0.92 });
    var leafShades = [0x2d5a27, 0x3a6b31, 0x24491f, 0x45793a];
    var treeCoords = [[-14, 9], [-16, 17], [14, 9], [16, 17], [-19, -4], [19, -4], [-11, 33], [13, 33]];

    for (var i = 0; i < treeCoords.length; i++) {
      var tg = new THREE.Group();
      tg.position.set(treeCoords[i][0], 0, treeCoords[i][1]);

      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 3.1, 10), trunkMat);
      trunk.position.y = 1.55;
      trunk.castShadow = true;
      tg.add(trunk);

      // Realistic branched limbs + multi-cluster organic leaf canopy
      var crown = new THREE.Group();
      crown.position.y = 3.1;
      tg.add(crown);

      for (var c = 0; c < 7; c++) {
        var angle = c * 1.05;
        var rad = c === 0 ? 0 : (0.75 + (c % 2) * 0.55);
        var lMat = new THREE.MeshStandardMaterial({ color: leafShades[c % leafShades.length], roughness: 0.88 });
        var foli = new THREE.Mesh(new THREE.SphereGeometry(0.95 + (c === 0 ? 0.4 : 0), 10, 8), lMat);
        foli.scale.set(1.25, 0.78, 1.15);
        foli.position.set(Math.cos(angle) * rad, c === 0 ? 1.05 : (0.1 + (c % 3) * 0.35), Math.sin(angle) * rad);
        foli.castShadow = true;
        crown.add(foli);
      }

      scene.add(tg);
      trees.push({ group: crown, phase: Math.random() * Math.PI * 2 });
    }

    // Realistic 2-Story Indonesian Ruko (Shophouses) with Rolling Doors & Glass Windows
    var rukoSpecs = [
      { x: -16.8, z: -1.5, w: 9.2, h: 7.8, d: 10.5, col: 0xdbe2ea, roof: 0x7f1d1d },
      { x: 16.8, z: -1.5, w: 9.2, h: 7.4, d: 10.5, col: 0xece5d8, roof: 0x1e3a5f },
      { x: -14.5, z: 36.5, w: 12.0, h: 7.6, d: 9.5, col: 0xd8e0e8, roof: 0x334155 },
      { x: 12.5, z: 36.5, w: 11.5, h: 8.2, d: 9.5, col: 0xe8dfd1, roof: 0x7c2d12 }
    ];
    for (var r = 0; r < rukoSpecs.length; r++) {
      var s = rukoSpecs[r];
      var rMat = new THREE.MeshStandardMaterial({ map: Tex.rukoFacade(s.col), roughness: 0.82 });
      var b = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), rMat);
      b.position.set(s.x, s.h / 2, s.z);
      b.castShadow = true; b.receiveShadow = true;
      scene.add(b);

      var rf = new THREE.Mesh(
        new THREE.BoxGeometry(s.w + 0.5, 0.45, s.d + 0.5),
        new THREE.MeshStandardMaterial({ color: s.roof, roughness: 0.68 })
      );
      rf.position.set(s.x, s.h + 0.22, s.z);
      scene.add(rf);
    }
  }

  function buildTraffic() {
    var carColors = [0xd4d4d8, 0x18181b, 0x991b1b, 0x1e3a8a, 0x475569, 0xf8fafc, 0x14532d];
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.65 });
    var tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
    var rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });

    for (var i = 0; i < 7; i++) {
      var dir = i % 2 === 0 ? 1 : -1;
      var laneZ = dir === 1 ? 27.1 : 22.4;
      var car = new THREE.Group();

      var paintMat = new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.22, metalness: 0.52 });
      var lower = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.72, 1.76), paintMat);
      lower.position.y = 0.64;
      lower.castShadow = true;
      car.add(lower);

      var cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.64, 1.56), glassMat);
      cabin.position.set(-0.2, 1.28, 0);
      car.add(cabin);

      var roof = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.07, 1.52), paintMat);
      roof.position.set(-0.2, 1.61, 0);
      car.add(roof);

      var wPos = [[-1.25, -0.88], [1.25, -0.88], [-1.25, 0.88], [1.25, 0.88]];
      for (var w = 0; w < wPos.length; w++) {
        var wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), tireMat);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(wPos[w][0], 0.34, wPos[w][1]);
        car.add(wh);
        var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.25, 10), rimMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wPos[w][0], 0.34, wPos[w][1]);
        car.add(hub);
      }

      // Bright LED Headlights & Red Taillights
      var hlMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
      var tlMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      [-0.58, 0.58].forEach(function(lz) {
        var hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.30), hlMat);
        hl.position.set(2.06, 0.68, lz); car.add(hl);
        var tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.32), tlMat);
        tl.position.set(-2.06, 0.70, lz); car.add(tl);
      });

      if (dir === -1) car.rotation.y = Math.PI;
      car.position.set(-60 + i * 20, 0, laneZ);
      scene.add(car);

      trafficCars.push({ mesh: car, dir: dir, laneZ: laneZ, speed: 6.5 + Math.random() * 4.5 });
    }
  }

  function buildSpecialPeople() {
    jukirPerson = global.HumanFactory.create({ role: 'jukir', name: 'Pak Ujang (Parkir)' });
    jukirPerson.root.position.set(5.4, 0, 12.2);
    jukirPerson.root.rotation.y = -0.45;
    scene.add(jukirPerson.root);

    assistantPerson = global.HumanFactory.create({ role: 'employee', gender: 'female', name: 'Sari (Kasir)' });
    assistantPerson.root.position.set(-4.9, 0, 1.15);
    assistantPerson.root.rotation.y = 0;
    assistantPerson.root.visible = !!saveData.upgrades.autoCashier;
    scene.add(assistantPerson.root);
  }

  function buildPlayerAvatar() {
    player.avatar = global.HumanFactory.create({ role: 'employee', gender: 'male', name: 'Andi' });
    player.avatar.root.visible = false;
    scene.add(player.avatar.root);
  }

  // ==================== REAL-LIFE SHOPPER BEHAVIOR ENGINE ====================
  function spawnShopper() {
    var maxPeople = saveData.upgrades.promoJSM ? 6 : 4;
    if (shoppers.length >= maxPeople) return;

    var isOjol = Math.random() < 0.20;
    var human = global.HumanFactory.create({ role: isOjol ? 'ojol' : 'customer' });
    var spawnFromLeft = Math.random() < 0.5;
    human.root.position.set(spawnFromLeft ? -11.5 : 11.5, 0, 14.5 + Math.random() * 2.5);
    scene.add(human.root);

    var targetShelves = [];
    var wantCount = 1 + Math.floor(Math.random() * (saveData.upgrades.promoJSM ? 3 : 2));
    for (var i = 0; i < wantCount; i++) {
      targetShelves.push(shelves[Math.floor(Math.random() * shelves.length)]);
    }

    shoppers.push({
      human: human,
      state: 'walking_to_door',
      targetShelves: targetShelves,
      shelfIdx: 0,
      cart: [],
      timer: 0,
      speed: 1.48 + Math.random() * 0.36,
      paymentMethod: Math.random() < 0.52 ? 'Tunai' : 'QRIS',
      autoCheckoutTimer: 0,
      checksPhoneInQueue: Math.random() < 0.65
    });
  }

  function getQueuePosition(person) {
    var qIndex = 0;
    for (var i = 0; i < shoppers.length; i++) {
      if (shoppers[i] === person) break;
      if (shoppers[i].state === 'queuing' || shoppers[i].state === 'at_cashier') qIndex++;
    }
    return { pos: new THREE.Vector3(-4.2, 0, 3.35 + qIndex * 1.15), index: qIndex };
  }

  function movePersonTowards(person, targetPos, dt) {
    var pos = person.human.root.position;
    var dx = targetPos.x - pos.x;
    var dz = targetPos.z - pos.z;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.18) return true;

    var step = Math.min(dist, person.speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;

    var desiredYaw = Math.atan2(dx, dz);
    var diff = desiredYaw - person.human.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    person.human.root.rotation.y += diff * Math.min(1, dt * 7.5);
    return false;
  }

  function updateShoppers(dt) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnShopper();
      spawnTimer = saveData.upgrades.promoJSM ? 6.5 : 9.5;
    }

    for (var i = shoppers.length - 1; i >= 0; i--) {
      var p = shoppers[i];
      var movingSpeed = 0;
      var animMode = 'idle';
      var lookAtTarget = null;

      if (p.state === 'walking_to_door') {
        movingSpeed = p.speed;
        if (movePersonTowards(p, new THREE.Vector3(0, 0, 4.3), dt)) {
          p.state = 'walking_to_shelf';
        }
      } else if (p.state === 'walking_to_shelf') {
        var sh = p.targetShelves[p.shelfIdx];
        if (!sh) {
          p.state = 'queuing';
        } else {
          movingSpeed = p.speed;
          if (movePersonTowards(p, sh.browsePos, dt)) {
            p.state = 'browsing';
            p.timer = 2.1 + Math.random() * 1.5;
            var lookDx = sh.pos.x - p.human.root.position.x;
            var lookDz = sh.pos.z - p.human.root.position.z;
            p.human.root.rotation.y = Math.atan2(lookDx, lookDz);
          }
        }
      } else if (p.state === 'browsing') {
        animMode = 'reaching';
        p.timer -= dt;
        if (p.timer <= 0) {
          var curSh = p.targetShelves[p.shelfIdx];
          if (curSh && curSh.stock > 0) {
            curSh.stock--;
            refreshShelfVisuals(curSh);
            var matching = PRODUCTS.filter(function(prod) { return prod.shelfId === curSh.id; });
            var chosen = matching[Math.floor(Math.random() * matching.length)] || PRODUCTS[0];
            p.cart.push(chosen);
            p.human.basket.visible = true;
          } else {
            saveData.rating = Math.max(3.0, +(saveData.rating - 0.04).toFixed(2));
            showToast(curSh.label + ' kosong! Segera restok.');
          }
          p.shelfIdx++;
          if (p.shelfIdx < p.targetShelves.length) {
            p.state = 'walking_to_shelf';
          } else if (p.cart.length > 0) {
            p.state = 'queuing';
          } else {
            p.state = 'exiting_door';
          }
        }
      } else if (p.state === 'queuing' || p.state === 'at_cashier') {
        var qInfo = getQueuePosition(p);
        if (!movePersonTowards(p, qInfo.pos, dt)) {
          movingSpeed = p.speed;
        } else {
          p.human.root.rotation.y += (Math.PI - p.human.root.rotation.y) * Math.min(1, dt * 6);
          if (qInfo.index === 0) {
            p.state = 'at_cashier';
            lookAtTarget = player.pos; // Natural eye contact with cashier!
            if (saveData.upgrades.autoCashier && activePosCustomer !== p) {
              p.autoCheckoutTimer += dt;
              if (p.autoCheckoutTimer >= 5.0) {
                completeCheckoutForCustomer(p, true);
              }
            }
          } else if (p.checksPhoneInQueue) {
            // Waiting behind someone -> naturally checks smartphone
            animMode = 'queuing_phone';
          }
        }
      } else if (p.state === 'exiting_door') {
        movingSpeed = p.speed;
        if (movePersonTowards(p, new THREE.Vector3(0, 0, 6.8), dt)) {
          p.state = 'leaving';
        }
      } else if (p.state === 'leaving') {
        movingSpeed = p.speed;
        if (movePersonTowards(p, new THREE.Vector3(14.5, 0, 15.5), dt)) {
          scene.remove(p.human.root);
          shoppers.splice(i, 1);
          continue;
        }
      }

      global.HumanFactory.animate(p.human, dt, movingSpeed, animMode, lookAtTarget);
    }

    if (jukirPerson) {
      global.HumanFactory.animate(jukirPerson, dt, 0, 'waving', player.pos);
    }
    if (assistantPerson && assistantPerson.root.visible) {
      global.HumanFactory.animate(assistantPerson, dt, 0, 'idle', player.pos);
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
    for (var i = 0; i < shoppers.length; i++) {
      if (shoppers[i].human.root.position.distanceTo(doorCenter) < 2.6) {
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

  // ==================== DAY-NIGHT CYCLE & REALISTIC ATMOSPHERE ====================
  function updateEnvironment(dt) {
    var windTime = clock.elapsedTime;
    for (var t = 0; t < trees.length; t++) {
      var tr = trees[t];
      tr.group.rotation.z = Math.sin(windTime * 1.4 + tr.phase) * 0.04;
      tr.group.rotation.x = Math.cos(windTime * 1.0 + tr.phase) * 0.025;
    }

    for (var c = 0; c < clouds.length; c++) {
      clouds[c].mesh.position.x += clouds[c].speed * dt;
      if (clouds[c].mesh.position.x > 75) clouds[c].mesh.position.x = -75;
    }

    for (var v = 0; v < trafficCars.length; v++) {
      var car = trafficCars[v];
      if (!car.mesh.visible) continue;
      car.mesh.position.x += car.dir * car.speed * dt;
      if (car.dir === 1 && car.mesh.position.x > 70) car.mesh.position.x = -70;
      if (car.dir === -1 && car.mesh.position.x < -70) car.mesh.position.x = 70;
    }

    if (appMode === 'playing') {
      saveData.timeMinutes += dt * 3.0;
      if (saveData.timeMinutes >= 22 * 60) {
        endDayShift();
      }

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

    var hour = saveData.timeMinutes / 60;
    var sunAngle = ((hour - 6) / 14) * Math.PI;
    var sunY = Math.max(2, Math.sin(sunAngle) * 34);
    var sunX = Math.cos(sunAngle) * 34;
    sunLight.position.set(sunX, sunY, 20);
    if (sunOrb) sunOrb.position.set(sunX * 1.5, Math.max(-8, sunY * 1.3), -36);

    var isNight = hour >= 18.5 || hour < 6.2;
    var isSunset = hour >= 16.8 && hour < 18.5;

    if (isNight) {
      if (skyUniforms) {
        skyUniforms.topColor.value.setHex(0x060b19);
        skyUniforms.horizonColor.value.setHex(0x162238);
      }
      scene.fog.color.setHex(0x0f172a);
      sunLight.intensity = 0.22;
      sunLight.color.setHex(0x93c5fd);
      hemiLight.intensity = 0.36;
      for (var l = 0; l < streetLampLights.length; l++) streetLampLights[l].intensity = 1.6;
    } else if (isSunset) {
      if (skyUniforms) {
        skyUniforms.topColor.value.setHex(0x3b4d7a);
        skyUniforms.horizonColor.value.setHex(0xfb923c);
      }
      scene.fog.color.setHex(0xfdba74);
      sunLight.intensity = 0.85;
      sunLight.color.setHex(0xffb870);
      hemiLight.intensity = 0.62;
      for (var l2 = 0; l2 < streetLampLights.length; l2++) streetLampLights[l2].intensity = 0.75;
    } else {
      if (skyUniforms) {
        skyUniforms.topColor.value.setHex(0x2563a8);
        skyUniforms.horizonColor.value.setHex(0xdbeafe);
      }
      scene.fog.color.setHex(0xcbdff2);
      sunLight.intensity = 1.18;
      sunLight.color.setHex(0xfff6e5);
      hemiLight.intensity = 0.72;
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
    if (x < -19 || x > 19 || z < -6.6 || z > 18.2) return true;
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

      var wx = (-sinY * (-moveZ) + cosY * moveX) * spd * dt;
      var wz = (-cosY * (-moveZ) - sinY * moveX) * spd * dt;

      if (!isBlocked(player.pos.x + wx, player.pos.z)) player.pos.x += wx;
      if (!isBlocked(player.pos.x, player.pos.z + wz)) player.pos.z += wz;

      curSpeed = spd * Math.min(1, len);

      var drain = (player.sprint ? 2.4 : 0.45) * (saveData.upgrades.energyCoffee ? 0.6 : 1.0);
      saveData.energy = Math.max(0, saveData.energy - drain * dt);

      player.stepTimer -= dt * (player.sprint ? 1.45 : 1.0);
      if (player.stepTimer <= 0) {
        player.stepTimer = 0.46;
        audio.playFootstep(player.pos.z < 5.0);
      }
    }

    audio.setIndoorMix(player.pos.z < 5.1);

    if (cameraMode === 'first') {
      player.avatar.root.visible = false;
      var headBob = curSpeed > 0.1 ? Math.sin(clock.elapsedTime * (player.sprint ? 12 : 8.5)) * 0.025 : 0;
      camera.position.set(player.pos.x, 1.62 + headBob, player.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
    } else {
      player.avatar.root.visible = true;
      player.avatar.root.position.copy(player.pos);
      player.avatar.root.rotation.y = player.yaw + Math.PI;
      global.HumanFactory.animate(player.avatar, dt, curSpeed, 'idle', null);

      var camDist = 3.1;
      var cx = player.pos.x + Math.sin(player.yaw) * camDist;
      var cz = player.pos.z + Math.cos(player.yaw) * camDist;
      var cy = 2.30 - player.pitch * 1.4;
      camera.position.set(cx, Math.max(1.1, Math.min(3.8, cy)), cz);
      camera.lookAt(player.pos.x, 1.40, player.pos.z);
    }

    detectInteractables();
  }

  function detectInteractables() {
    activeInteractable = null;
    var bestDist = 2.65;

    var waitingCustomer = null;
    for (var i = 0; i < shoppers.length; i++) {
      if (shoppers[i].state === 'at_cashier') { waitingCustomer = shoppers[i]; break; }
    }
    var cashierPos = new THREE.Vector3(-4.2, 0, 1.6);
    var distCashier = player.pos.distanceTo(cashierPos);
    if (waitingCustomer && distCashier < 2.95) {
      activeInteractable = { type: 'cashier', label: 'LAYANI KASIR (' + waitingCustomer.human.name + ')', customer: waitingCustomer };
      bestDist = distCashier;
    }

    var warePos = new THREE.Vector3(-5.0, 0, -4.6);
    var dWare = player.pos.distanceTo(warePos);
    if (!player.carryingBox && dWare < bestDist) {
      activeInteractable = { type: 'warehouse', label: 'AMBIL KARDUS STOK (' + saveData.warehouseCrates + ')' };
      bestDist = dWare;
    }

    for (var s = 0; s < shelves.length; s++) {
      var sh = shelves[s];
      var dSh = player.pos.distanceTo(sh.pos);
      if (dSh < 2.38 && dSh < bestDist && sh.stock < sh.maxStock) {
        activeInteractable = {
          type: 'shelf',
          shelf: sh,
          label: player.carryingBox ? ('RESTOK ' + sh.label.toUpperCase()) : (sh.label + ' (' + sh.stock + '/' + sh.maxStock + ') - Ambil Kardus')
        };
        bestDist = dSh;
      }
    }

    for (var sp = 0; sp < spills.length; sp++) {
      if (!spills[sp].active) continue;
      var dSp = player.pos.distanceTo(spills[sp].pos);
      if (dSp < 2.15 && dSp < bestDist) {
        activeInteractable = { type: 'spill', spill: spills[sp], label: 'BERSIHKAN TUMPAHAN' };
        bestDist = dSp;
      }
    }

    var coffeePos = new THREE.Vector3(-2.5, 0, -5.4);
    var dCof = player.pos.distanceTo(coffeePos);
    if (dCof < 2.25 && dCof < bestDist && saveData.energy < 95) {
      activeInteractable = { type: 'coffee', label: 'MINUM POINT COFFEE (+ENERGI)' };
      bestDist = dCof;
    }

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
      openCashierModal(it.customer);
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
      showToast('Segar kembali dengan Point Coffee! Stamina 100%');
      persistSave();
    }
    updateHud();
  }

  // ==================== INTERACTIVE CASHIER POS SYSTEM ====================
  function openCashierModal(customer) {
    activePosCustomer = customer;
    posState = {
      items: customer.cart.map(function(p) { return { product: p, scanned: false }; }),
      total: 0,
      method: customer.paymentMethod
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

  function completeCheckoutForCustomer(customer, isAuto) {
    if (!customer) return;
    var sum = 0;
    for (var i = 0; i < customer.cart.length; i++) sum += customer.cart[i].price;
    if (saveData.upgrades.fastScan) sum += 1000;

    saveData.money += sum;
    saveData.todayIncome += sum;
    saveData.totalRevenue = (saveData.totalRevenue || 0) + sum;
    saveData.customersServed += 1;
    saveData.todayServed += 1;
    saveData.rating = Math.min(5.0, +(saveData.rating + 0.02).toFixed(2));
    persistSave();

    customer.state = 'exiting_door';
    audio.playCash();
    showToast((isAuto ? '[Rekan Kasir] ' : '') + customer.human.name + ' selesai belanja (+' + formatRp(sum) + ')');
    updateHud();
  }

  // ==================== STORE SMARTPHONE (STOCK, UPGRADES, LAPORAN & CLOUD) ====================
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
          if (up.id === 'autoCashier' && assistantPerson) assistantPerson.root.visible = true;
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

    document.getElementById('menu-stat-day').textContent = 'Hari ke-' + saveData.day;
    document.getElementById('menu-stat-money').textContent = formatRp(saveData.money);
    document.getElementById('menu-stat-served').textContent = saveData.customersServed + ' orang';
    document.getElementById('menu-stat-rating').textContent = '★ ' + saveData.rating.toFixed(1);
    document.getElementById('menu-stat-revenue').textContent = formatRp(saveData.totalRevenue || 0);
    document.getElementById('menu-player-id').textContent = cloudSync.playerId;

    var waitingCount = shoppers.filter(function(n) { return n.state === 'at_cashier' || n.state === 'queuing'; }).length;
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

    document.getElementById('btn-play').addEventListener('click', function() {
      audio.unlock();
      audio.playClick();
      audio.playDoorChime();
      document.getElementById('main-menu').classList.add('hidden');
      document.getElementById('hud').classList.add('active');
      appMode = 'playing';
      if (shoppers.length === 0) spawnShopper();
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
      if (assistantPerson) assistantPerson.root.visible = false;
      persistSave(true);
      updateHud();
      showToast('Data shift direset ke Hari 1 & disinkron ke Cloud!');
    });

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
      completeCheckoutForCustomer(customer, false);
    });

    document.querySelectorAll('.phone-tab').forEach(function(tabBtn) {
      tabBtn.addEventListener('click', function() {
        audio.playClick();
        renderPhoneModal(this.getAttribute('data-tab'));
      });
    });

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
      'Menyiapkan Mesin PBR Real-Life 3D...',
      'Merender Toko Indomaret, Rak Produk & Meja Kasir...',
      'Memuat Karakter Manusia Real-Life...',
      'Mengaktifkan Audio Ruang, Musik & Suara Sekitar...',
      'Siap Memulai Shift Real-Life!'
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
      introCameraAngle += dt * 0.14;
      var rad = appMode === 'intro' ? 16.0 : 14.2;
      camera.position.set(
        Math.sin(introCameraAngle) * rad,
        appMode === 'intro' ? 4.8 : 3.9,
        5.8 + Math.cos(introCameraAngle) * (rad * 0.65)
      );
      camera.lookAt(0, 2.1, 2.5);
      updateShoppers(dt);
    } else if (appMode === 'playing') {
      updatePlayer(dt);
      updateShoppers(dt);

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
      document.getElementById('intro-status').textContent = 'Gagal memuat mesin 3D. Pastikan koneksi internet aktif saat pertama membuka.';
      return;
    }
    initThree();
    applyShelvesStockFromSave();
    updateSettingsUI();
    bindInputs();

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

    syncCloudOnStartup();

    var intervalMs = (global.APP_CONFIG && global.APP_CONFIG.AUTO_SYNC_INTERVAL_MS) || 20000;
    autoSyncTimer = setInterval(function() {
      if (appMode === 'playing') persistSave(false);
    }, intervalMs);

    spawnShopper();
    spawnShopper();
    runIntroProgress();
    animate();
  });
})(window);
