(function(global) {
  'use strict';

  var SKIN_TONES = [0xf1c29b, 0xe0ac7e, 0xc68b59, 0xd8a074, 0xab7249];
  var HAIR_COLORS = [0x141414, 0x231a14, 0x3b2618, 0x1e1b18];
  var SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0x0d9488, 0xf8fafc, 0xbe185d, 0x334155];
  var PANTS_COLORS = [0x1e293b, 0x334155, 0x1e3a5f, 0x3f3f46, 0x451a03];
  var HIJAB_COLORS = [0x9f1239, 0x1e40af, 0x0f766e, 0x6b21a8, 0xd97706, 0x334155];

  var NPC_NAMES = [
    'Budi Santoso', 'Siti Rahma', 'Rizky Pratama', 'Dewi Lestari',
    'Andi Wijaya', 'Putri Aulia', 'Hendra Gunawan', 'Nadia Kusuma',
    'Agus Setiawan', 'Rina Marlina', 'Fajar Nugroho', 'Maya Sari',
    'Dimas Saputra', 'Lia Kartika', 'Bang Ojol'
  ];

  // Helper to build smooth tapered human limb segment (joint sphere + tapered cylinder)
  function makeLimbSegment(rTop, rBot, length, mat, castShadow) {
    var grp = new THREE.Group();
    var joint = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.02, 10, 8), mat);
    joint.castShadow = !!castShadow;
    grp.add(joint);

    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, length, 10), mat);
    cyl.position.y = -length * 0.5;
    cyl.castShadow = !!castShadow;
    grp.add(cyl);

    var endCap = new THREE.Mesh(new THREE.SphereGeometry(rBot * 0.98, 10, 8), mat);
    endCap.position.y = -length;
    endCap.castShadow = !!castShadow;
    grp.add(endCap);

    return grp;
  }

  function createRealisticHuman(options) {
    options = options || {};
    var role = options.role || 'customer'; // 'customer' | 'employee' | 'jukir' | 'ojol'
    var gender = options.gender || (Math.random() < 0.5 ? 'male' : 'female');
    var castShadow = options.castShadow !== false;

    var skinHex = options.skinColor || SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)];
    var hairHex = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    var shirtHex = options.shirtColor || SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    var pantsHex = options.pantsColor || PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)];
    var hasHijab = (role === 'customer' && gender === 'female' && Math.random() < 0.45);
    var isBatik = (role === 'customer' && Math.random() < 0.28);

    if (role === 'ojol') {
      shirtHex = 0x16a34a;
      pantsHex = 0x111827;
      gender = 'male';
    } else if (role === 'jukir') {
      shirtHex = 0xf97316;
      pantsHex = 0x1e293b;
      gender = 'male';
    } else if (role === 'employee') {
      shirtHex = 0x1d4ed8;
      pantsHex = 0x1e293b;
    }

    var skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.02 });
    var hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.78 });
    var pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.78 });
    var shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
    var soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

    var shirtMat;
    if (role === 'employee' && global.TexGen) {
      shirtMat = new THREE.MeshStandardMaterial({ map: global.TexGen.uniformShirt(), roughness: 0.68 });
    } else if (isBatik && global.TexGen) {
      shirtMat = new THREE.MeshStandardMaterial({
        map: global.TexGen.batikShirt('#7c2d12', '#fbbf24'),
        roughness: 0.72
      });
    } else {
      shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.72 });
    }

    var root = new THREE.Group();
    var heightScale = (gender === 'female' ? 0.94 : 1.0) + (Math.random() * 0.06 - 0.03);
    root.scale.set(heightScale, heightScale, heightScale);

    // ==================== PELVIS / HIPS ====================
    var hips = new THREE.Group();
    hips.position.y = 0.88;
    root.add(hips);

    var pelvisMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(gender === 'female' ? 0.145 : 0.15, gender === 'female' ? 0.16 : 0.145, 0.16, 12),
      pantsMat
    );
    pelvisMesh.scale.set(1.18, 1.0, 0.76);
    pelvisMesh.castShadow = castShadow;
    hips.add(pelvisMesh);

    // Belt detail
    var belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.035, 12),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 })
    );
    belt.scale.set(1.18, 1.0, 0.77);
    belt.position.y = 0.075;
    hips.add(belt);

    // ==================== TORSO (ANATOMICAL TAPER) ====================
    var torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.08;
    hips.add(torsoGroup);

    var shoulderW = gender === 'female' ? 0.175 : 0.205;
    var waistW = gender === 'female' ? 0.13 : 0.15;

    // Lower waist -> upper ribcage
    var lowerTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(shoulderW * 0.9, waistW, 0.24, 14),
      shirtMat
    );
    lowerTorso.scale.set(1.12, 1.0, 0.68);
    lowerTorso.position.y = 0.12;
    lowerTorso.castShadow = castShadow;
    torsoGroup.add(lowerTorso);

    var upperChest = new THREE.Mesh(
      new THREE.CylinderGeometry(shoulderW, shoulderW * 0.88, 0.24, 14),
      shirtMat
    );
    upperChest.scale.set(1.15, 1.0, 0.68);
    upperChest.position.y = 0.34;
    upperChest.castShadow = castShadow;
    torsoGroup.add(upperChest);

    // Rounded shoulders cap
    var shoulderBar = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), shirtMat);
    shoulderBar.scale.set(shoulderW * 9.8, 0.52, 0.95);
    shoulderBar.position.y = 0.44;
    shoulderBar.castShadow = castShadow;
    torsoGroup.add(shoulderBar);

    // Jukir reflective neon vest stripes
    if (role === 'jukir') {
      var stripeMat = new THREE.MeshStandardMaterial({ color: 0xbef264, emissive: 0x3f6212, roughness: 0.4 });
      var s1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.26), stripeMat);
      s1.position.y = 0.19;
      torsoGroup.add(s1);
      var s2 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.04, 0.27), stripeMat);
      s2.position.y = 0.32;
      torsoGroup.add(s2);
    }

    // ==================== NECK & SCULPTED HEAD ====================
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.10, 10), skinMat);
    neck.position.y = 0.51;
    neck.castShadow = castShadow;
    torsoGroup.add(neck);

    var headGroup = new THREE.Group();
    headGroup.position.y = 0.64;
    torsoGroup.add(headGroup);

    // Cranium + sculpted oval jaw
    var headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), skinMat);
    headMesh.scale.set(0.92, 1.08, 0.96);
    headMesh.castShadow = castShadow;
    headGroup.add(headMesh);

    // Ears
    var earL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    earL.scale.set(0.45, 1.0, 0.75);
    earL.position.set(-0.102, -0.005, -0.005);
    headGroup.add(earL);
    var earR = earL.clone();
    earR.position.x = 0.102;
    headGroup.add(earR);

    // Nose bridge
    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 6), skinMat);
    nose.rotation.x = Math.PI * 0.45;
    nose.position.set(0, -0.01, 0.106);
    headGroup.add(nose);

    // Eyes (white sclera + dark iris)
    var scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
    var pupilMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15 });
    var browMat = hairMat;

    [-0.036, 0.036].forEach(function(ex) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), scleraMat);
      eye.scale.set(1.1, 0.78, 0.5);
      eye.position.set(ex, 0.018, 0.096);
      headGroup.add(eye);

      var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 8), pupilMat);
      pupil.position.set(ex, 0.018, 0.102);
      headGroup.add(pupil);

      var brow = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.006, 0.008), browMat);
      brow.position.set(ex, 0.036, 0.098);
      headGroup.add(brow);
    });

    // Subtle mouth
    var mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.006, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x883c3c, roughness: 0.6 })
    );
    mouth.position.set(0, -0.048, 0.095);
    headGroup.add(mouth);

    // Hair / Hijab / Helmet / Cap
    if (role === 'ojol') {
      var helmetMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25, metalness: 0.2 });
      var helmet = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
      helmet.position.y = 0.015;
      helmet.castShadow = castShadow;
      headGroup.add(helmet);

      var visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.134, 0.134, 0.055, 14, 1, true, -0.9, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
      );
      visor.position.y = 0.015;
      headGroup.add(visor);
    } else if (hasHijab) {
      var hijabMat = new THREE.MeshStandardMaterial({
        color: HIJAB_COLORS[Math.floor(Math.random() * HIJAB_COLORS.length)],
        roughness: 0.75
      });
      var hijabTop = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 12), hijabMat);
      hijabTop.scale.set(0.98, 1.08, 1.02);
      hijabTop.position.set(0, 0.01, -0.014);
      hijabTop.castShadow = castShadow;
      headGroup.add(hijabTop);

      var hijabDrape = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.26, 12), hijabMat);
      hijabDrape.position.set(0, -0.14, -0.01);
      hijabDrape.castShadow = castShadow;
      headGroup.add(hijabDrape);
    } else {
      // Sculpted hair cap
      var hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.scale.set(0.95, 1.06, 1.02);
      hairCap.position.set(0, 0.012, -0.008);
      hairCap.castShadow = castShadow;
      headGroup.add(hairCap);

      if (gender === 'female') {
        var hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.18, 10), hairMat);
        hairBack.position.set(0, -0.06, -0.082);
        hairBack.rotation.x = 0.25;
        hairBack.castShadow = castShadow;
        headGroup.add(hairBack);
      } else if (role === 'jukir') {
        // Baseball cap
        var capMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 });
        var cap = new THREE.Mesh(new THREE.SphereGeometry(0.121, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), capMat);
        cap.position.y = 0.025;
        headGroup.add(cap);
        var brim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.11), capMat);
        brim.position.set(0, 0.042, 0.115);
        headGroup.add(brim);
      }
    }

    // ==================== ARTICULATED ARMS (SHOULDER -> ELBOW -> HAND) ====================
    var armX = shoulderW * 1.18;
    var sleeveMat = shirtMat;

    function buildArm(side) {
      var shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * armX, 0.42, 0);
      torsoGroup.add(shoulderPivot);

      // Upper arm (short sleeve + skin lower)
      var upperSleeve = makeLimbSegment(0.052, 0.044, 0.17, sleeveMat, castShadow);
      shoulderPivot.add(upperSleeve);

      var upperLowerSkin = makeLimbSegment(0.042, 0.038, 0.12, skinMat, castShadow);
      upperLowerSkin.position.y = -0.16;
      shoulderPivot.add(upperLowerSkin);

      var elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.28;
      shoulderPivot.add(elbowPivot);

      var forearm = makeLimbSegment(0.038, 0.029, 0.25, skinMat, castShadow);
      elbowPivot.add(forearm);

      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 8), skinMat);
      hand.scale.set(0.85, 1.2, 0.65);
      hand.position.y = -0.27;
      elbowPivot.add(hand);

      var handSocket = new THREE.Group();
      handSocket.position.set(0, -0.29, 0.04);
      elbowPivot.add(handSocket);

      return { shoulder: shoulderPivot, elbow: elbowPivot, socket: handSocket };
    }

    var leftArm = buildArm(-1);
    var rightArm = buildArm(1);

    // Optional Shopping Basket attached to right hand socket (toggled when NPC picks items!)
    var basketGroup = new THREE.Group();
    var basketBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.17, 0.30),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
    );
    basketBody.position.y = -0.14;
    basketBody.castShadow = castShadow;
    basketGroup.add(basketBody);

    var basketRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.025, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    basketRim.position.y = -0.05;
    basketGroup.add(basketRim);

    var basketHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.012, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0c4da2, roughness: 0.45 })
    );
    basketHandle.position.y = -0.04;
    basketGroup.add(basketHandle);

    // Mini colorful products inside basket
    var bItem1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.08), new THREE.MeshStandardMaterial({ color: 0x22c55e }));
    bItem1.position.set(-0.04, -0.06, 0.04);
    basketGroup.add(bItem1);
    var bItem2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 8), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
    bItem2.position.set(0.05, -0.05, -0.04);
    basketGroup.add(bItem2);

    basketGroup.visible = false;
    rightArm.socket.add(basketGroup);

    // ==================== ARTICULATED LEGS (HIP -> KNEE -> SHOE) ====================
    function buildLeg(side) {
      var hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.098, -0.04, 0);
      hips.add(hipPivot);

      var thigh = makeLimbSegment(0.074, 0.056, 0.40, pantsMat, castShadow);
      hipPivot.add(thigh);

      var kneePivot = new THREE.Group();
      kneePivot.position.y = -0.40;
      hipPivot.add(kneePivot);

      var shin = makeLimbSegment(0.054, 0.038, 0.39, pantsMat, castShadow);
      kneePivot.add(shin);

      // Realistic sneaker shoe
      var footGroup = new THREE.Group();
      footGroup.position.set(0, -0.41, 0.03);
      kneePivot.add(footGroup);

      var shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.058, 0.185), shoeMat);
      shoeUpper.position.y = 0.015;
      shoeUpper.castShadow = castShadow;
      footGroup.add(shoeUpper);

      var shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.018, 0.192), soleMat);
      shoeSole.position.y = -0.016;
      footGroup.add(shoeSole);

      return { hip: hipPivot, knee: kneePivot };
    }

    var leftLeg = buildLeg(-1);
    var rightLeg = buildLeg(1);

    var human = {
      root: root,
      hips: hips,
      torso: torsoGroup,
      head: headGroup,
      leftArm: leftArm,
      rightArm: rightArm,
      leftLeg: leftLeg,
      rightLeg: rightLeg,
      basket: basketGroup,
      animPhase: Math.random() * Math.PI * 2,
      name: options.name || NPC_NAMES[Math.floor(Math.random() * NPC_NAMES.length)],
      role: role
    };

    return human;
  }

  // Real-time natural skeletal animation (walking stride, knee bend, idle breathing, reaching, waving)
  function updateHumanAnim(h, dt, speed, mode) {
    if (!h) return;
    var isMoving = speed > 0.08;

    if (isMoving) {
      h.animPhase += dt * (4.8 + speed * 2.2);
      var s = Math.sin(h.animPhase);
      var c = Math.cos(h.animPhase);

      // Natural hip bobbing & subtle weight shift
      h.hips.position.y = 0.88 + Math.abs(s) * 0.032;
      h.hips.rotation.z = s * 0.035;
      h.torso.rotation.y = -s * 0.075;
      h.torso.rotation.x = 0.04;

      // Leg stride with authentic knee flexion
      var stride = 0.56;
      h.leftLeg.hip.rotation.x = s * stride;
      h.rightLeg.hip.rotation.x = -s * stride;
      h.leftLeg.knee.rotation.x = Math.max(0, -c * 0.65);
      h.rightLeg.knee.rotation.x = Math.max(0, c * 0.65);

      // Counter-swinging arms with natural elbow bend
      h.leftArm.shoulder.rotation.x = -s * 0.48;
      h.leftArm.elbow.rotation.x = -0.22 - Math.max(0, s) * 0.25;

      if (h.basket && h.basket.visible) {
        // Carry shopping basket steadily at waist
        h.rightArm.shoulder.rotation.x = -0.22;
        h.rightArm.elbow.rotation.x = -0.78;
      } else {
        h.rightArm.shoulder.rotation.x = s * 0.48;
        h.rightArm.elbow.rotation.x = -0.22 - Math.max(0, -s) * 0.25;
      }

      h.head.rotation.y *= 0.9;
    } else {
      // Smooth idle breathing & posture
      h.animPhase += dt * 1.9;
      var breath = Math.sin(h.animPhase);
      h.hips.position.y += (0.88 + breath * 0.008 - h.hips.position.y) * Math.min(1, dt * 8);
      h.hips.rotation.z *= 0.88;
      h.torso.rotation.y *= 0.88;
      h.torso.rotation.x = breath * 0.015;

      h.leftLeg.hip.rotation.x *= 0.85;
      h.rightLeg.hip.rotation.x *= 0.85;
      h.leftLeg.knee.rotation.x *= 0.85;
      h.rightLeg.knee.rotation.x *= 0.85;

      if (mode === 'reaching') {
        // Reaches right arm smoothly toward shelf to grab product
        h.rightArm.shoulder.rotation.x += (-1.15 - h.rightArm.shoulder.rotation.x) * Math.min(1, dt * 6);
        h.rightArm.elbow.rotation.x += (-0.35 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        h.leftArm.shoulder.rotation.x *= 0.88;
        h.head.rotation.y = Math.sin(h.animPhase * 0.6) * 0.16;
      } else if (mode === 'waving') {
        // Parking attendant friendly hand wave
        h.rightArm.shoulder.rotation.x = -2.35;
        h.rightArm.shoulder.rotation.z = -0.35 + Math.sin(h.animPhase * 2.5) * 0.22;
        h.rightArm.elbow.rotation.x = -0.55;
        h.leftArm.shoulder.rotation.x = 0.05;
        h.head.rotation.y = Math.sin(h.animPhase * 0.7) * 0.25;
      } else {
        // Relaxed standing / queuing look-around
        h.leftArm.shoulder.rotation.x *= 0.88;
        h.leftArm.elbow.rotation.x += (-0.12 - h.leftArm.elbow.rotation.x) * Math.min(1, dt * 6);
        if (h.basket && h.basket.visible) {
          h.rightArm.shoulder.rotation.x += (-0.18 - h.rightArm.shoulder.rotation.x) * Math.min(1, dt * 6);
          h.rightArm.elbow.rotation.x += (-0.75 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        } else {
          h.rightArm.shoulder.rotation.x *= 0.88;
          h.rightArm.elbow.rotation.x += (-0.12 - h.rightArm.elbow.rotation.x) * Math.min(1, dt * 6);
        }
        h.rightArm.shoulder.rotation.z *= 0.88;
        h.head.rotation.y = Math.sin(h.animPhase * 0.45) * 0.22;
      }
    }
  }

  global.HumanFactory = {
    create: createRealisticHuman,
    animate: updateHumanAnim
  };
})(window);
