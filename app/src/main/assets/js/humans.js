(function(global) {
  'use strict';

  // Authentic Indonesian natural skin tones (warm olive / sawo matang / fair warm)
  var SKIN_TONES = [0xe8be9b, 0xdca77e, 0xc98f64, 0xd29c72, 0xb87e55];
  var HAIR_COLORS = [0x141210, 0x1f1914, 0x2c2017, 0x171412];
  var SHIRT_PALETTE = [
    { hex: 0x1e3a5f, style: 'cotton' },
    { hex: 0x7f1d1d, style: 'flannel' },
    { hex: 0x14532d, style: 'cotton' },
    { hex: 0x374151, style: 'striped' },
    { hex: 0x78350f, style: 'batik' },
    { hex: 0x0f766e, style: 'cotton' },
    { hex: 0x4c1d95, style: 'cotton' },
    { hex: 0x9a3412, style: 'batik' },
    { hex: 0xd6d3d1, style: 'striped' },
    { hex: 0x1f2937, style: 'cotton' }
  ];
  var PANTS_COLORS = [0x1e293b, 0x26354a, 0x334155, 0x27272a, 0x3f3126];
  var HIJAB_COLORS = [0x881337, 0x1e3a8a, 0x115e59, 0x581c87, 0x78350f, 0x334155, 0x9a3412];

  var PEOPLE_NAMES = [
    'Budi Santoso', 'Siti Rahmawati', 'Rizky Pratama', 'Dewi Lestari',
    'Andi Wijaya', 'Putri Aulia', 'Hendra Gunawan', 'Nadia Kusuma',
    'Agus Setiawan', 'Rina Marlina', 'Fajar Nugroho', 'Maya Sari',
    'Dimas Saputra', 'Lia Kartika', 'Pak Dedi'
  ];

  // Shared organic LatheGeometry builders for smooth anatomical human proportions
  var geoCache = {};

  function getTorsoGeometry(gender) {
    var key = 'torso_' + gender;
    if (geoCache[key]) return geoCache[key];
    var pts = [];
    if (gender === 'female') {
      pts = [
        new THREE.Vector2(0.001, 0.00),
        new THREE.Vector2(0.145, 0.01),
        new THREE.Vector2(0.132, 0.11), // natural waist taper
        new THREE.Vector2(0.148, 0.24), // ribcage
        new THREE.Vector2(0.168, 0.35), // bust / upper torso
        new THREE.Vector2(0.165, 0.44), // shoulder line
        new THREE.Vector2(0.088, 0.48), // collarbone slope
        new THREE.Vector2(0.052, 0.50)  // neck base
      ];
    } else {
      pts = [
        new THREE.Vector2(0.001, 0.00),
        new THREE.Vector2(0.150, 0.01),
        new THREE.Vector2(0.148, 0.13), // waist
        new THREE.Vector2(0.172, 0.27), // lower chest
        new THREE.Vector2(0.194, 0.39), // broad upper chest
        new THREE.Vector2(0.188, 0.45), // shoulder ridge
        new THREE.Vector2(0.095, 0.49), // trapezius slope
        new THREE.Vector2(0.058, 0.51)  // neck base
      ];
    }
    var g = new THREE.LatheGeometry(pts, 18);
    g.computeVertexNormals();
    geoCache[key] = g;
    return g;
  }

  function getPelvisGeometry(gender) {
    var key = 'pelvis_' + gender;
    if (geoCache[key]) return geoCache[key];
    var hipW = gender === 'female' ? 0.172 : 0.156;
    var pts = [
      new THREE.Vector2(0.001, -0.09),
      new THREE.Vector2(0.125, -0.07),
      new THREE.Vector2(hipW, 0.00),
      new THREE.Vector2(hipW * 0.94, 0.07),
      new THREE.Vector2(0.145, 0.10),
      new THREE.Vector2(0.001, 0.10)
    ];
    var g = new THREE.LatheGeometry(pts, 16);
    g.computeVertexNormals();
    geoCache[key] = g;
    return g;
  }

  function getContouredLimbGeo(key, rTop, rMid, rBot, length) {
    if (geoCache[key]) return geoCache[key];
    var pts = [
      new THREE.Vector2(0.001, 0.01),
      new THREE.Vector2(rTop, 0.0),
      new THREE.Vector2(rTop * 1.03, -length * 0.25),
      new THREE.Vector2(rMid, -length * 0.55),
      new THREE.Vector2(rBot * 1.04, -length * 0.85),
      new THREE.Vector2(rBot, -length),
      new THREE.Vector2(0.001, -length - 0.01)
    ];
    var g = new THREE.LatheGeometry(pts, 12);
    g.computeVertexNormals();
    geoCache[key] = g;
    return g;
  }

  function createRealisticHuman(options) {
    options = options || {};
    var role = options.role || 'customer'; // 'customer' | 'employee' | 'jukir' | 'ojol'
    var gender = options.gender || (Math.random() < 0.5 ? 'male' : 'female');
    var castShadow = options.castShadow !== false;
    var personName = options.name || PEOPLE_NAMES[Math.floor(Math.random() * PEOPLE_NAMES.length)];

    if (role === 'ojol' || role === 'jukir') gender = 'male';

    var skinHex = options.skinColor || SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    var hairHex = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    var pantsHex = options.pantsColor || PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)];
    var hasHijab = (role === 'customer' && gender === 'female' && Math.random() < 0.48);
    var hasFacialHair = (gender === 'male' && role !== 'employee' && Math.random() < 0.35);

    var Tex = global.TexGen;
    var skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.56, metalness: 0.02 });
    var faceTex = Tex ? Tex.humanFace(skinHex, gender, hasFacialHair) : null;
    var faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      color: faceTex ? 0xffffff : skinHex,
      roughness: 0.52,
      metalness: 0.02
    });
    var hairMat = new THREE.MeshStandardMaterial({
      map: Tex ? Tex.hairStrands(hairHex) : null,
      color: Tex ? 0xffffff : hairHex,
      roughness: 0.68,
      metalness: 0.06
    });
    var pantsMat = new THREE.MeshStandardMaterial({
      map: Tex ? Tex.denimPants(pantsHex) : null,
      color: Tex ? 0xffffff : pantsHex,
      roughness: 0.82
    });

    var shirtMat;
    if (role === 'employee') {
      var firstName = personName.split(' ')[0];
      shirtMat = new THREE.MeshStandardMaterial({
        map: Tex ? Tex.uniformShirt(firstName) : null,
        color: 0xffffff,
        roughness: 0.70
      });
    } else if (role === 'ojol') {
      shirtMat = new THREE.MeshStandardMaterial({
        map: Tex ? Tex.fabricShirt(0x15803d, 'cotton') : null,
        color: 0xffffff,
        roughness: 0.65
      });
    } else if (role === 'jukir') {
      shirtMat = new THREE.MeshStandardMaterial({
        map: Tex ? Tex.fabricShirt(0xea580c, 'cotton') : null,
        color: 0xffffff,
        roughness: 0.72
      });
    } else {
      var pick = SHIRT_PALETTE[Math.floor(Math.random() * SHIRT_PALETTE.length)];
      shirtMat = new THREE.MeshStandardMaterial({
        map: Tex ? Tex.fabricShirt(pick.hex, pick.style) : null,
        color: 0xffffff,
        roughness: 0.76
      });
    }

    var shoeUpperColor = (role === 'employee') ? 0x141417 : (Math.random() < 0.45 ? 0x18181b : 0x334155);
    var shoeMat = new THREE.MeshStandardMaterial({ color: shoeUpperColor, roughness: 0.55, metalness: 0.08 });
    var soleMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.72 });

    var root = new THREE.Group();
    var heightScale = (gender === 'female' ? 0.93 : 1.0) + (Math.random() * 0.05 - 0.025);
    root.scale.set(heightScale, heightScale, heightScale);

    // ==================== PELVIS / HIPS ====================
    var hips = new THREE.Group();
    hips.position.y = 0.90;
    root.add(hips);

    var pelvisMesh = new THREE.Mesh(getPelvisGeometry(gender), pantsMat);
    pelvisMesh.scale.set(1.12, 1.0, 0.78);
    pelvisMesh.castShadow = castShadow;
    pelvisMesh.receiveShadow = true;
    hips.add(pelvisMesh);

    // Leather belt + metallic buckle
    var belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.154, 0.032, 16),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.42, metalness: 0.1 })
    );
    belt.scale.set(1.10, 1.0, 0.77);
    belt.position.y = 0.088;
    hips.add(belt);

    var buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.036, 0.015),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 })
    );
    buckle.position.set(0, 0.088, 0.122);
    hips.add(buckle);

    // ==================== SCULPTED ANATOMICAL TORSO ====================
    var torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.095;
    hips.add(torsoGroup);

    var torsoMesh = new THREE.Mesh(getTorsoGeometry(gender), shirtMat);
    // Rotate so texture u=0.5 (shirt front placket/buttons/nametag) faces +Z
    torsoMesh.rotation.y = -Math.PI / 2;
    torsoMesh.scale.set(1.06, 1.0, 0.70);
    torsoMesh.castShadow = castShadow;
    torsoMesh.receiveShadow = true;
    torsoGroup.add(torsoMesh);

    // Realistic Shirt Collar around Neck Base
    var collarMat = (role === 'employee')
      ? new THREE.MeshStandardMaterial({ color: 0x08367a, roughness: 0.65 })
      : shirtMat;
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.017, 8, 16), collarMat);
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.485, 0.005);
    torsoGroup.add(collar);

    // Ojol dark shoulder panels + reflective jacket stripe
    if (role === 'ojol') {
      var reflMat = new THREE.MeshStandardMaterial({ color: 0xd9f99d, roughness: 0.25, metalness: 0.4 });
      var oStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.172, 0.04, 16), reflMat);
      oStripe.scale.set(1.08, 1.0, 0.72);
      oStripe.position.y = 0.26;
      torsoGroup.add(oStripe);
    }

    // Jukir neon reflective safety vest straps
    if (role === 'jukir') {
      var vestMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, emissive: 0x365314, emissiveIntensity: 0.25, roughness: 0.35 });
      var v1 = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.174, 0.036, 16), vestMat);
      v1.scale.set(1.09, 1.0, 0.73);
      v1.position.y = 0.18;
      torsoGroup.add(v1);
      var v2 = v1.clone();
      v2.position.y = 0.31;
      torsoGroup.add(v2);
    }

    // ==================== ANATOMICAL NECK & PHOTOREALISTIC HEAD ====================
    var neck = new THREE.Mesh(
      getContouredLimbGeo('neck', 0.050, 0.048, 0.058, 0.11),
      skinMat
    );
    neck.position.y = 0.59;
    neck.castShadow = castShadow;
    torsoGroup.add(neck);

    var headGroup = new THREE.Group();
    headGroup.position.y = 0.655;
    torsoGroup.add(headGroup);

    // Smooth sculpted human head (u=0.5 of SphereGeometry faces -X, so rotate +PI/2 so face faces +Z!)
    var headGeo = new THREE.SphereGeometry(0.108, 22, 18);
    var headMesh = new THREE.Mesh(headGeo, faceMat);
    headMesh.rotation.y = Math.PI / 2;
    headMesh.scale.set(0.95, 1.11, 0.89); // natural elongated oval skull & tapered jaw
    headMesh.castShadow = castShadow;
    headGroup.add(headMesh);

    // Subtle 3D sculpted nose bridge & tip blended with skin tone
    var noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.038, 8), skinMat);
    noseBridge.rotation.x = Math.PI * 0.42;
    noseBridge.position.set(0, -0.008, 0.100);
    headGroup.add(noseBridge);

    // Realistic sculpted ears
    var earGeo = new THREE.SphereGeometry(0.021, 8, 8);
    var earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.38, 1.12, 0.72);
    earL.position.set(-0.096, -0.006, -0.006);
    headGroup.add(earL);
    var earR = earL.clone();
    earR.position.x = 0.096;
    headGroup.add(earR);

    // Animated Eyelids for natural periodic blinking!
    var eyelidL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.014, 0.008), skinMat);
    eyelidL.position.set(-0.035, 0.013, 0.094);
    eyelidL.scale.y = 0.01;
    headGroup.add(eyelidL);

    var eyelidR = eyelidL.clone();
    eyelidR.position.x = 0.035;
    headGroup.add(eyelidR);

    // Realistic Hair / Hijab / Helmet
    if (role === 'ojol') {
      var helmetMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.18, metalness: 0.25 });
      var helmet = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), helmetMat);
      helmet.position.y = 0.014;
      helmet.castShadow = castShadow;
      headGroup.add(helmet);

      var visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.130, 0.130, 0.056, 16, 1, true, -0.95, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      visor.position.y = 0.014;
      headGroup.add(visor);
    } else if (hasHijab) {
      var hColor = HIJAB_COLORS[Math.floor(Math.random() * HIJAB_COLORS.length)];
      var hijabMat = new THREE.MeshStandardMaterial({
        map: Tex ? Tex.fabricShirt(hColor, 'cotton') : null,
        color: 0xffffff,
        roughness: 0.78
      });
      // Outer hijab head wrap framing the realistic face
      var hWrap = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 18, 14, -Math.PI * 0.72, Math.PI * 1.44, 0, Math.PI * 0.85),
        hijabMat
      );
      hWrap.rotation.y = Math.PI; // open front around face
      hWrap.scale.set(0.98, 1.12, 1.02);
      hWrap.position.set(0, 0.008, -0.010);
      hWrap.castShadow = castShadow;
      headGroup.add(hWrap);

      // Draped shawl across neck & shoulders
      var hDrape = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.26, 16), hijabMat);
      hDrape.scale.set(1.08, 1.0, 0.82);
      hDrape.position.set(0, -0.155, -0.008);
      hDrape.castShadow = castShadow;
      headGroup.add(hDrape);
    } else {
      // Sculpted layered realistic hair cap
      var hairTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairTop.scale.set(0.95, 1.11, 1.01);
      hairTop.position.set(0, 0.014, -0.010);
      hairTop.castShadow = castShadow;
      headGroup.add(hairTop);

      // Hair back taper covering nape
      var hairNape = new THREE.Mesh(
        new THREE.SphereGeometry(0.106, 14, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.45),
        hairMat
      );
      hairNape.position.set(0, -0.005, -0.022);
      headGroup.add(hairNape);

      // Soft front bangs / side part fringe
      var fringe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.045), hairMat);
      fringe.position.set(gender === 'female' ? 0.018 : -0.012, 0.088, 0.068);
      fringe.rotation.z = gender === 'female' ? -0.16 : 0.10;
      headGroup.add(fringe);

      if (gender === 'female') {
        // Long shoulder-length / tied ponytail hair
        var ponytail = new THREE.Mesh(
          getContouredLimbGeo('ponytail', 0.052, 0.065, 0.028, 0.24),
          hairMat
        );
        ponytail.position.set(0, -0.01, -0.105);
        ponytail.rotation.x = 0.28;
        ponytail.castShadow = castShadow;
        headGroup.add(ponytail);
      } else if (role === 'jukir') {
        // Realistic baseball cap
        var capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72 });
        var capDome = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), capMat);
        capDome.position.y = 0.026;
        headGroup.add(capDome);
        var capBill = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.012, 12, 1, false, -0.8, 1.6), capMat);
        capBill.position.set(0, 0.044, 0.082);
        capBill.rotation.x = 0.08;
        headGroup.add(capBill);
      }
    }

    // ==================== ARTICULATED ANATOMICAL ARMS & HANDS ====================
    var shoulderOffset = gender === 'female' ? 0.182 : 0.212;

    function buildArm(side) {
      var shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * shoulderOffset, 0.435, 0);
      torsoGroup.add(shoulderPivot);

      // Rounded deltoid sleeve cap
      var deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), shirtMat);
      deltoid.castShadow = castShadow;
      shoulderPivot.add(deltoid);

      // Short sleeve (or long sleeve for ojol)
      var sleeveLen = role === 'ojol' ? 0.28 : 0.16;
      var upperSleeve = new THREE.Mesh(
        getContouredLimbGeo('sleeve_' + role, 0.053, 0.049, 0.045, sleeveLen),
        shirtMat
      );
      upperSleeve.castShadow = castShadow;
      shoulderPivot.add(upperSleeve);

      if (role !== 'ojol') {
        var bicepSkin = new THREE.Mesh(
          getContouredLimbGeo('bicep', 0.043, 0.041, 0.036, 0.14),
          skinMat
        );
        bicepSkin.position.y = -0.15;
        bicepSkin.castShadow = castShadow;
        shoulderPivot.add(bicepSkin);
      }

      var elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.285;
      shoulderPivot.add(elbowPivot);

      var forearmMat = (role === 'ojol') ? shirtMat : skinMat;
      var forearm = new THREE.Mesh(
        getContouredLimbGeo('forearm', 0.039, 0.035, 0.025, 0.255),
        forearmMat
      );
      forearm.castShadow = castShadow;
      elbowPivot.add(forearm);

      // Realistic sculpted hand (palm + fingers + thumb)
      var handGroup = new THREE.Group();
      handGroup.position.y = -0.265;
      elbowPivot.add(handGroup);

      var palm = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.068, 0.058), skinMat);
      palm.position.y = -0.028;
      handGroup.add(palm);

      var fingers = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.056, 0.052), skinMat);
      fingers.position.set(0, -0.082, 0.005);
      fingers.rotation.x = 0.14;
      handGroup.add(fingers);

      var thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.042, 6), skinMat);
      thumb.position.set(-side * 0.012, -0.034, 0.032);
      thumb.rotation.x = 0.55;
      handGroup.add(thumb);

      var handSocket = new THREE.Group();
      handSocket.position.set(0, -0.075, 0.035);
      handGroup.add(handSocket);

      return { shoulder: shoulderPivot, elbow: elbowPivot, hand: handGroup, socket: handSocket };
    }

    var leftArm = buildArm(-1);
    var rightArm = buildArm(1);

    // Realistic Indomaret Shopping Basket (attached to right hand, shown when picking items)
    var basketGroup = new THREE.Group();
    var basketMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.42, metalness: 0.08 });
    var basketBody = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.34), basketMat);
    basketBody.position.y = -0.15;
    basketBody.castShadow = castShadow;
    basketGroup.add(basketBody);

    var basketRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.026, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    basketRim.position.y = -0.055;
    basketGroup.add(basketRim);

    var basketHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.011, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0054a6, roughness: 0.35 })
    );
    basketHandle.position.y = -0.045;
    basketGroup.add(basketHandle);

    // Textured real-life Indonesian mini products inside basket
    var bP1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.12, 0.05),
      new THREE.MeshStandardMaterial({ map: Tex ? Tex.productLabel('indomie') : null, roughness: 0.4 })
    );
    bP1.position.set(-0.04, -0.055, 0.06);
    bP1.rotation.y = 0.3;
    basketGroup.add(bP1);

    var bP2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.15, 10),
      new THREE.MeshStandardMaterial({ map: Tex ? Tex.productLabel('aqua') : null, roughness: 0.2 })
    );
    bP2.position.set(0.055, -0.04, -0.04);
    basketGroup.add(bP2);

    var bP3 = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.12, 0.045),
      new THREE.MeshStandardMaterial({ map: Tex ? Tex.productLabel('chitato') : null, roughness: 0.35 })
    );
    bP3.position.set(-0.02, -0.05, -0.08);
    basketGroup.add(bP3);

    basketGroup.visible = false;
    rightArm.socket.add(basketGroup);

    // Realistic Smartphone in Left Hand (customers occasionally glance at phone while queuing!)
    var phoneGroup = new THREE.Group();
    var phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.135, 0.010),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.7 })
    );
    var phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.060, 0.124),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd })
    );
    phoneScreen.position.z = 0.006;
    phoneGroup.add(phoneBody);
    phoneGroup.add(phoneScreen);
    phoneGroup.rotation.x = -Math.PI * 0.38;
    phoneGroup.position.set(0, -0.01, 0.04);
    phoneGroup.visible = false;
    leftArm.socket.add(phoneGroup);

    // ==================== ARTICULATED ANATOMICAL LEGS & SNEAKERS ====================
    function buildLeg(side) {
      var hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.095, -0.045, 0);
      hips.add(hipPivot);

      var thigh = new THREE.Mesh(
        getContouredLimbGeo('thigh_' + gender, 0.076, 0.066, 0.053, 0.41),
        pantsMat
      );
      thigh.castShadow = castShadow;
      hipPivot.add(thigh);

      var kneePivot = new THREE.Group();
      kneePivot.position.y = -0.41;
      hipPivot.add(kneePivot);

      var shin = new THREE.Mesh(
        getContouredLimbGeo('shin', 0.054, 0.050, 0.036, 0.40),
        pantsMat
      );
      shin.castShadow = castShadow;
      kneePivot.add(shin);

      // Articulated Ankle + Multi-part Real Sneaker
      var anklePivot = new THREE.Group();
      anklePivot.position.set(0, -0.405, 0.018);
      kneePivot.add(anklePivot);

      var heel = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.056, 0.13), shoeMat);
      heel.position.set(0, -0.006, 0.0);
      heel.castShadow = castShadow;
      anklePivot.add(heel);

      var toeBox = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 8), shoeMat);
      toeBox.scale.set(0.98, 0.65, 1.38);
      toeBox.position.set(0, -0.014, 0.068);
      toeBox.castShadow = castShadow;
      anklePivot.add(toeBox);

      var midsole = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.020, 0.195), soleMat);
      midsole.position.set(0, -0.036, 0.028);
      anklePivot.add(midsole);

      return { hip: hipPivot, knee: kneePivot, ankle: anklePivot };
    }

    var leftLeg = buildLeg(-1);
    var rightLeg = buildLeg(1);

    return {
      root: root,
      hips: hips,
      torso: torsoGroup,
      head: headGroup,
      eyelidL: eyelidL,
      eyelidR: eyelidR,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      basket: basketGroup,
      phone: phoneGroup,
      animPhase: Math.random() * Math.PI * 2,
      blinkTimer: 1.5 + Math.random() * 3.5,
      blinkProgress: 0,
      name: personName,
      role: role,
      gender: gender
    };
  }

  // Lifelike Human Kinematics: gait with ankle pitch, breathing, blinking, natural gestures & head tracking
  function updateHumanAnim(h, dt, speed, mode, lookTargetPos) {
    if (!h) return;
    var isMoving = speed > 0.08;

    // 1. Natural Periodic Eye Blinking
    h.blinkTimer -= dt;
    if (h.blinkTimer <= 0) {
      h.blinkProgress += dt * 11.0;
      var blinkAmt = Math.sin(h.blinkProgress * Math.PI);
      if (h.blinkProgress >= 1.0) {
        h.blinkProgress = 0;
        h.blinkTimer = 2.4 + Math.random() * 3.6;
        blinkAmt = 0;
      }
      var sy = Math.max(0.01, blinkAmt);
      if (h.eyelidL) h.eyelidL.scale.y = sy;
      if (h.eyelidR) h.eyelidR.scale.y = sy;
    }

    // 2. Phone visibility only when waiting calmly in cashier queue
    if (h.phone) {
      h.phone.visible = (!isMoving && mode === 'queuing_phone');
    }

    // 3. Body Gait / Posture Kinematics
    if (isMoving) {
      h.animPhase += dt * (4.4 + speed * 2.15);
      var s = Math.sin(h.animPhase);
      var c = Math.cos(h.animPhase);

      // Organic pelvic bounce & hip roll
      h.hips.position.y = 0.90 + Math.abs(s) * 0.028;
      h.hips.rotation.z = s * 0.032;
      h.hips.rotation.y = s * 0.045;
      h.torso.rotation.y = -s * 0.085;
      h.torso.rotation.x = 0.035;

      // Hip + Knee + Ankle Heel-Strike kinematics
      var stride = 0.50;
      h.leftLeg.hip.rotation.x = s * stride;
      h.rightLeg.hip.rotation.x = -s * stride;
      h.leftLeg.knee.rotation.x = Math.max(0, -c * 0.62);
      h.rightLeg.knee.rotation.x = Math.max(0, c * 0.62);
      h.leftLeg.ankle.rotation.x = c * 0.18;
      h.rightLeg.ankle.rotation.x = -c * 0.18;

      // Counter-swinging arms with relaxed elbow flexion
      h.leftArm.shoulder.rotation.x = -s * 0.42;
      h.leftArm.shoulder.rotation.z = 0.05;
      h.leftArm.elbow.rotation.x = -0.18 - Math.max(0, s) * 0.24;

      if (h.basket && h.basket.visible) {
        h.rightArm.shoulder.rotation.x = -0.18 + s * 0.05;
        h.rightArm.shoulder.rotation.z = -0.06;
        h.rightArm.elbow.rotation.x = -0.74;
      } else {
        h.rightArm.shoulder.rotation.x = s * 0.42;
        h.rightArm.shoulder.rotation.z = -0.05;
        h.rightArm.elbow.rotation.x = -0.18 - Math.max(0, -s) * 0.24;
      }
    } else {
      // Smooth Lifelike Idle Breathing & Weight Shift
      h.animPhase += dt * 1.75;
      var breath = Math.sin(h.animPhase);
      h.hips.position.y += (0.90 + breath * 0.006 - h.hips.position.y) * Math.min(1, dt * 7);
      h.hips.rotation.z += (Math.sin(h.animPhase * 0.45) * 0.018 - h.hips.rotation.z) * Math.min(1, dt * 5);
      h.hips.rotation.y *= 0.90;
      h.torso.rotation.y *= 0.90;
      h.torso.rotation.x = breath * 0.014;

      h.leftLeg.hip.rotation.x *= 0.85;
      h.rightLeg.hip.rotation.x *= 0.85;
      h.leftLeg.knee.rotation.x *= 0.85;
      h.rightLeg.knee.rotation.x *= 0.85;
      h.leftLeg.ankle.rotation.x *= 0.85;
      h.rightLeg.ankle.rotation.x *= 0.85;

      if (mode === 'reaching') {
        // Reaching gracefully toward shelf to inspect/grab product
        h.rightArm.shoulder.rotation.x += (-1.08 - h.rightArm.shoulder.rotation.x) * Math.min(1, dt * 6);
        h.rightArm.shoulder.rotation.z += (-0.08 - h.rightArm.shoulder.rotation.z) * Math.min(1, dt * 6);
        h.rightArm.elbow.rotation.x += (-0.32 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        h.leftArm.shoulder.rotation.x *= 0.88;
        h.leftArm.elbow.rotation.x += (-0.16 - h.leftArm.elbow.rotation.x) * Math.min(1, dt * 6);
      } else if (mode === 'queuing_phone') {
        // Holding & reading smartphone naturally in left hand while waiting in line
        h.leftArm.shoulder.rotation.x += (-0.52 - h.leftArm.shoulder.rotation.x) * Math.min(1, dt * 6);
        h.leftArm.shoulder.rotation.z += (0.14 - h.leftArm.shoulder.rotation.z) * Math.min(1, dt * 6);
        h.leftArm.elbow.rotation.x += (-1.18 - h.leftArm.elbow.rotation.x) * Math.min(1, dt * 6);
        if (h.basket && h.basket.visible) {
          h.rightArm.shoulder.rotation.x += (-0.15 - h.rightArm.shoulder.rotation.x) * Math.min(1, dt * 6);
          h.rightArm.elbow.rotation.x += (-0.72 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        }
      } else if (mode === 'waving') {
        // Friendly parking attendant guiding hand wave
        h.rightArm.shoulder.rotation.x = -2.25;
        h.rightArm.shoulder.rotation.z = -0.32 + Math.sin(h.animPhase * 2.6) * 0.24;
        h.rightArm.elbow.rotation.x = -0.52;
        h.leftArm.shoulder.rotation.x = 0.06;
        h.leftArm.elbow.rotation.x = -0.22;
      } else {
        // Relaxed natural standing posture
        h.leftArm.shoulder.rotation.x *= 0.88;
        h.leftArm.shoulder.rotation.z += (0.04 - h.leftArm.shoulder.rotation.z) * Math.min(1, dt * 5);
        h.leftArm.elbow.rotation.x += (-0.14 - h.leftArm.elbow.rotation.x) * Math.min(1, dt * 6);
        if (h.basket && h.basket.visible) {
          h.rightArm.shoulder.rotation.x += (-0.16 - h.rightArm.shoulder.rotation.x) * Math.min(1, dt * 6);
          h.rightArm.elbow.rotation.x += (-0.72 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        } else {
          h.rightArm.shoulder.rotation.x *= 0.88;
          h.rightArm.elbow.rotation.x += (-0.14 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        }
        h.rightArm.shoulder.rotation.z += (-0.04 - h.rightArm.shoulder.rotation.z) * Math.min(1, dt * 5);
      }
    }

    // 4. Natural Head Tracking / Eye Contact
    var desiredHeadY = Math.sin(h.animPhase * 0.35) * 0.14;
    var desiredHeadX = (mode === 'queuing_phone') ? 0.28 : 0.0;

    if (lookTargetPos && !isMoving && mode !== 'queuing_phone') {
      var dx = lookTargetPos.x - h.root.position.x;
      var dz = lookTargetPos.z - h.root.position.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 4.5 && dist > 0.25) {
        var worldAngle = Math.atan2(dx, dz);
        var rel = worldAngle - h.root.rotation.y;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        if (Math.abs(rel) < 1.1) {
          desiredHeadY = Math.max(-0.65, Math.min(0.65, rel));
        }
      }
    }

    h.head.rotation.y += (desiredHeadY - h.head.rotation.y) * Math.min(1, dt * 5);
    h.head.rotation.x += (desiredHeadX - h.head.rotation.x) * Math.min(1, dt * 5);
  }

  global.HumanFactory = {
    create: createRealisticHuman,
    animate: updateHumanAnim
  };
})(window);
