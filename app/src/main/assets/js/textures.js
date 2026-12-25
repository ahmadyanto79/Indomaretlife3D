(function(global) {
  'use strict';

  var cache = {};

  function makeCanvasTex(key, w, h, drawFn, repeatX, repeatY, isDataMap) {
    if (key && cache[key]) return cache[key];
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    drawFn(ctx, w, h);
    var tex = new THREE.CanvasTexture(canvas);
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    if (!isDataMap) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    if (key) cache[key] = tex;
    return tex;
  }

  function addFineNoise(ctx, w, h, alpha, count) {
    for (var i = 0; i < count; i++) {
      var v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (Math.random() * alpha) + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }

  var TexGen = {
    // 60x60cm Polished Granite Ceramic Tile (Indomaret interior floor)
    ceramicFloor: function() {
      return makeCanvasTex('ceramicFloor', 512, 512, function(ctx, w, h) {
        ctx.fillStyle = '#dde3ea';
        ctx.fillRect(0, 0, w, h);
        var half = w / 2;
        for (var r = 0; r < 2; r++) {
          for (var c = 0; c < 2; c++) {
            var x = c * half, y = r * half;
            var g = ctx.createLinearGradient(x, y, x + half, y + half);
            g.addColorStop(0, '#f3f5f8');
            g.addColorStop(0.5, '#e6ebf0');
            g.addColorStop(1, '#edf1f5');
            ctx.fillStyle = g;
            ctx.fillRect(x + 3, y + 3, half - 6, half - 6);

            // Subtle natural granite veining
            ctx.strokeStyle = 'rgba(180, 192, 206, 0.22)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 20, y + 40 + (r * 30));
            ctx.bezierCurveTo(x + 90, y + 80, x + 150, y + 120, x + half - 18, y + half - 35);
            ctx.stroke();

            // Subtle micro-speckles
            for (var s = 0; s < 140; s++) {
              ctx.fillStyle = 'rgba(148,163,184,0.12)';
              ctx.fillRect(x + 6 + Math.random() * (half - 12), y + 6 + Math.random() * (half - 12), 2, 2);
            }
          }
        }
        // Realistic cement grout lines
        ctx.strokeStyle = '#9aa6b5';
        ctx.lineWidth = 5;
        ctx.strokeRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(half, 0); ctx.lineTo(half, h);
        ctx.moveTo(0, half); ctx.lineTo(w, half);
        ctx.stroke();
      }, 10, 9, false);
    },

    ceramicFloorBump: function() {
      return makeCanvasTex('ceramicFloorBump', 256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#e5e5e5';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#383838';
        ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
        ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
        ctx.stroke();
      }, 10, 9, true);
    },

    // Acoustic Gypsum Ceiling Grid (Authentic Indonesian Minimarket Ceiling)
    ceilingGrid: function() {
      return makeCanvasTex('ceilingGrid', 512, 512, function(ctx, w, h) {
        ctx.fillStyle = '#eef2f6';
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.03, 1800);
        ctx.strokeStyle = '#b6c2cf';
        ctx.lineWidth = 4;
        for (var i = 0; i <= 4; i++) {
          var p = i * (w / 4);
          ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
        }
      }, 4, 4, false);
    },

    // Subtle Plaster Wall Texture
    plasterWall: function() {
      return makeCanvasTex('plasterWall', 256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#f3f5f8';
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.035, 2200);
        // Bottom baseboard accent
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, h - 10, w, 10);
      }, 4, 1, false);
    },

    // Weathered Indonesian Concrete Paving Block (Parkiran Indomaret)
    pavingBlock: function() {
      return makeCanvasTex('pavingBlock', 512, 512, function(ctx, w, h) {
        ctx.fillStyle = '#5a626d'; // dark sand grout
        ctx.fillRect(0, 0, w, h);
        var bw = 64, bh = 32;
        for (var row = 0; row < h / bh; row++) {
          var offset = (row % 2) * (bw / 2);
          for (var col = -1; col <= w / bw; col++) {
            var base = 132 + ((row * 17 + col * 31) % 28);
            var warm = (row + col) % 5 === 0 ? 6 : 0;
            ctx.fillStyle = 'rgb(' + (base + warm) + ',' + (base + 1) + ',' + (base + 3) + ')';
            ctx.fillRect(col * bw + offset + 2.5, row * bh + 2.5, bw - 5, bh - 5);
            // Subtle bevel highlight
            ctx.fillStyle = 'rgba(255,255,255,0.09)';
            ctx.fillRect(col * bw + offset + 2.5, row * bh + 2.5, bw - 5, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.10)';
            ctx.fillRect(col * bw + offset + 2.5, row * bh + bh - 5.5, bw - 5, 3);
          }
        }
        addFineNoise(ctx, w, h, 0.08, 4000);
      }, 10, 7, false);
    },

    pavingBump: function() {
      return makeCanvasTex('pavingBump', 256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#202020';
        ctx.fillRect(0, 0, w, h);
        var bw = 32, bh = 16;
        for (var row = 0; row < h / bh; row++) {
          var offset = (row % 2) * (bw / 2);
          for (var col = -1; col <= w / bw; col++) {
            ctx.fillStyle = '#d8d8d8';
            ctx.fillRect(col * bw + offset + 1.5, row * bh + 1.5, bw - 3, bh - 3);
          }
        }
      }, 10, 7, true);
    },

    // Realistic Indonesian Asphalt Road with Tire Wear & Markings
    asphaltRoad: function() {
      return makeCanvasTex('asphaltRoad', 512, 256, function(ctx, w, h) {
        ctx.fillStyle = '#252930';
        ctx.fillRect(0, 0, w, h);
        // Subtle darker tire tracks in both lanes
        ctx.fillStyle = 'rgba(12, 14, 18, 0.35)';
        ctx.fillRect(0, 48, w, 24);
        ctx.fillRect(0, 88, w, 22);
        ctx.fillRect(0, 148, w, 22);
        ctx.fillRect(0, 186, w, 24);
        // Fine aggregate gravel grain
        for (var i = 0; i < 6500; i++) {
          var g = 28 + Math.floor(Math.random() * 44);
          ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + (g + 3) + ')';
          ctx.fillRect(Math.random() * w, Math.random() * h, 1.8, 1.8);
        }
        // Subtle asphalt seam cracks
        ctx.strokeStyle = 'rgba(10, 10, 12, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(80, 12); ctx.lineTo(135, 95); ctx.lineTo(118, 190);
        ctx.stroke();

        // Weathered white dashed centerline
        ctx.fillStyle = 'rgba(235, 240, 245, 0.88)';
        ctx.fillRect(28, h / 2 - 5, 165, 10);
        ctx.fillRect(285, h / 2 - 5, 165, 10);
        // Outer yellow shoulder lines
        ctx.fillStyle = 'rgba(234, 179, 8, 0.85)';
        ctx.fillRect(0, 10, w, 6);
        ctx.fillRect(0, h - 16, w, 6);
      }, 7, 1, false);
    },

    // Authentic Real-Life Indomaret Fascia Signboard (High-Res 1024x256)
    indomaretSign: function() {
      return makeCanvasTex('indomaretSign', 1024, 256, function(ctx, w, h) {
        // Real Indomaret tri-color ACP bands (Blue top, Red middle, Yellow bottom with crisp white center badge)
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, h * 0.40);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(0, h * 0.40, w, h * 0.34);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, h * 0.74, w, h * 0.26);

        // Subtle aluminum panel vertical seam lines
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 2;
        for (var x = 128; x < w; x += 128) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }

        // Backlit white acrylic center box with drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(198, 28, w - 396, h - 52);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(192, 22, w - 384, h - 48);

        // Crisp Indomaret internal color bars inside logo box
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(192, 22, w - 384, 16);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(192, 38, w - 384, 10);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(192, h - 40, w - 384, 14);

        // Authentic bold geometric sans-serif Indomaret logotype
        ctx.font = '900 106px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0054a6';
        ctx.fillText('Indomaret', w / 2, h / 2 + 2);

        // Red underline swoosh accent + tagline
        ctx.fillStyle = '#e31e24';
        ctx.font = '800 19px Arial, sans-serif';
        ctx.fillText('MUDAH & HEMAT  •  POINT COFFEE  •  BUKA 24 JAM', w / 2, h - 55);
      });
    },

    // Roadside Tall Illuminated Indomaret Totem Pole Sign
    totemSign: function() {
      return makeCanvasTex('totemSign', 256, 512, function(ctx, w, h) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, 130);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(0, 130, w, 52);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, 182, w, 34);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 42px Arial';
        ctx.fillText('Indomaret', w / 2, 78);
        ctx.font = '800 22px Arial';
        ctx.fillText('BUKA 24 JAM', w / 2, 164);

        // Service icons badges (ATM, Point Coffee, Tarik Tunai, Parkir Gratis)
        var items = [
          { y: 245, bg: '#0c4da2', txt: 'ATM 24 JAM' },
          { y: 310, bg: '#15803d', txt: 'POINT COFFEE' },
          { y: 375, bg: '#b91c1c', txt: 'QRIS & DEBIT' },
          { y: 440, bg: '#1e293b', txt: 'GRATIS PARKIR' }
        ];
        items.forEach(function(it) {
          ctx.fillStyle = it.bg;
          ctx.fillRect(20, it.y, w - 40, 46);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 21px Arial';
          ctx.fillText(it.txt, w / 2, it.y + 30);
        });
      });
    },

    // Real-Life Promo Banner Standee (Indomaret JSM / Paling Murah)
    promoBanner: function() {
      return makeCanvasTex('promoBanner', 256, 512, function(ctx, w, h) {
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, 0, w, 86);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(14, 98, w - 28, 326);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(24, 110, w - 48, 108);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0054a6';
        ctx.font = '900 30px Arial';
        ctx.fillText('PALING MURAH!', w / 2, 54);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 24px Arial';
        ctx.fillText('HEMAT MINGGU INI', w / 2, 146);
        ctx.fillStyle = '#ffd100';
        ctx.font = '900 46px Arial';
        ctx.fillText('DISKON 40%', w / 2, 198);

        ctx.fillStyle = '#1e293b';
        ctx.font = '800 20px Arial';
        ctx.fillText('Indomie Goreng 5x', w / 2, 260);
        ctx.fillStyle = '#e31e24';
        ctx.font = '900 26px Arial';
        ctx.fillText('Rp 14.900', w / 2, 292);

        ctx.fillStyle = '#1e293b';
        ctx.font = '800 20px Arial';
        ctx.fillText('Minyak Goreng 2L', w / 2, 344);
        ctx.fillStyle = '#e31e24';
        ctx.font = '900 26px Arial';
        ctx.fillText('Rp 33.500', w / 2, 376);

        ctx.fillStyle = '#ffd100';
        ctx.fillRect(14, 438, w - 28, 56);
        ctx.fillStyle = '#0054a6';
        ctx.font = '900 22px Arial';
        ctx.fillText('BELANJA HEMAT TIAP HARI', w / 2, 474);
      });
    },

    // Realistic Price Tag Rail Strip for Gondola Shelves
    priceRail: function() {
      return makeCanvasTex('priceRail', 512, 48, function(ctx, w, h) {
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 6; i++) {
          var x = 8 + i * 84;
          var isPromo = (i % 3 === 1);
          ctx.fillStyle = isPromo ? '#ffd100' : '#ffffff';
          ctx.fillRect(x, 5, 72, h - 10);
          ctx.fillStyle = isPromo ? '#e31e24' : '#0f172a';
          ctx.font = '900 16px Arial';
          ctx.fillText(isPromo ? 'PROMO' : 'Rp ' + ((i + 3) * 1500), x + 6, 28);
          ctx.fillStyle = '#334155';
          ctx.fillRect(x + 6, 33, 56, 3);
        }
      });
    },

    // Perforated Metal Pegboard Back of Gondola Shelves
    pegboard: function() {
      return makeCanvasTex('pegboard', 256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#eceff3';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#94a3b8';
        for (var y = 12; y < h; y += 16) {
          for (var x = 12; x < w; x += 16) {
            ctx.beginPath();
            ctx.arc(x, y, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 2, false);
    },

    // Authentic Branded Indonesian Retail Product Packaging Textures
    productLabel: function(kind) {
      return makeCanvasTex('prod_' + kind, 128, 128, function(ctx, w, h) {
        if (kind === 'indomie') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(0, 0, w, 34);
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(0, h - 24, w, 24);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(10, 38, w - 20, 44);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 20px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('IndoMie', w / 2, 24);
          ctx.fillStyle = '#7c2d12';
          ctx.font = '800 15px Arial';
          ctx.fillText('Mi Goreng', w / 2, 66);
        } else if (kind === 'sedaap') {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(0, 12, w, 40);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 18px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Mie Sedaap', w / 2, 39);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(14, 72, w - 28, 36);
        } else if (kind === 'chitato') {
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#facc15';
          ctx.beginPath(); ctx.ellipse(w / 2, 42, 50, 22, -0.1, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.font = '900 20px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('CHITATO', w / 2, 48);
          ctx.fillStyle = '#fde68a';
          ctx.font = '800 14px Arial';
          ctx.fillText('SAPI PANGGANG', w / 2, 92);
        } else if (kind === 'roti') {
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(10, 44, w - 20, 72);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 19px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Sari Roti', w / 2, 30);
          ctx.fillStyle = '#92400e';
          ctx.font = '800 15px Arial';
          ctx.fillText('ROTI SOBEK', w / 2, 86);
        } else if (kind === 'minyak') {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(8, 22, w - 16, 44);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 22px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Bimoli', w / 2, 52);
          ctx.fillStyle = '#fef3c7';
          ctx.font = '800 14px Arial';
          ctx.fillText('MINYAK 1L', w / 2, 96);
        } else if (kind === 'sabun') {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(12, 26, w - 24, 58);
          ctx.fillStyle = '#dc2626';
          ctx.font = '900 19px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Lifebuoy', w / 2, 60);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '700 13px Arial';
          ctx.fillText('TOTAL 10', w / 2, 108);
        } else if (kind === 'teh') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#15803d';
          ctx.fillRect(0, 32, w, 58);
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 17px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Teh Pucuk', w / 2, 68);
        } else if (kind === 'aqua') {
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#0369a1';
          ctx.fillRect(0, 36, w, 54);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 22px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('AQUA', w / 2, 70);
        } else {
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(10, 32, w - 20, 56);
          ctx.fillStyle = '#14532d';
          ctx.font = '900 17px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('ULTRA MILK', w / 2, 66);
        }
      });
    },

    // Real-life POS Cashier Monitor Screen UI
    posScreen: function() {
      return makeCanvasTex('posScreen', 256, 192, function(ctx, w, h) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, 28);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 13px Arial';
        ctx.fillText('INDOMARET POS v4.2 — KASIR 01', 10, 19);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(8, 36, 152, 114);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 11px monospace';
        ctx.fillText('1x INDOMIE GORENG   3.500', 14, 56);
        ctx.fillText('1x TEH PUCUK 350ML  4.500', 14, 74);
        ctx.fillText('1x CHITATO BBQ     11.500', 14, 92);
        ctx.fillText('1x AQUA 600ML       4.000', 14, 110);

        ctx.fillStyle = '#064e3b';
        ctx.fillRect(8, 156, w - 16, 28);
        ctx.fillStyle = '#4ade80';
        ctx.font = '900 16px monospace';
        ctx.fillText('TOTAL: Rp 23.500', 16, 176);

        // Keypad panel on right
        ctx.fillStyle = '#334155';
        ctx.fillRect(168, 36, 80, 114);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(174, 44, 68, 24);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(174, 118, 68, 24);
      });
    },

    // Behind-Cashier Services & Tobacco Cabinet Board
    cashierBackWall: function() {
      return makeCanvasTex('cashierBackWall', 512, 256, function(ctx, w, h) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, w, h);
        // Header strip
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, 46);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, 46, w, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('BAYAR LISTRIK • PULSA • E-WALLET • TARIK TUNAI', w / 2, 30);

        // Realistic display rows of small retail packs (medicines, batteries, tobacco packs behind glass)
        var packCols = ['#dc2626', '#1d4ed8', '#eab308', '#f8fafc', '#15803d', '#0f172a', '#b45309'];
        for (var r = 0; r < 4; r++) {
          var y = 68 + r * 44;
          ctx.fillStyle = '#334155';
          ctx.fillRect(16, y + 32, w - 32, 6);
          for (var c = 0; c < 14; c++) {
            ctx.fillStyle = packCols[(r * 5 + c) % packCols.length];
            ctx.fillRect(22 + c * 34, y, 26, 30);
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.fillRect(25 + c * 34, y + 6, 20, 6);
          }
        }
      });
    },

    // Point Coffee Menu Board
    pointCoffeeSign: function() {
      return makeCanvasTex('pointCoffeeSign', 512, 192, function(ctx, w, h) {
        ctx.fillStyle = '#14532d';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 42px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('POINT COFFEE', w / 2, 64);
        ctx.fillStyle = '#fde047';
        ctx.font = '700 20px Arial';
        ctx.fillText('Palm Sugar Latte 25K  •  Matcha 25K  •  Americano 20K', w / 2, 120);
        ctx.fillStyle = '#bbf7d0';
        ctx.font = '600 17px Arial';
        ctx.fillText('100% Biji Kopi Indonesia • Freshly Brewed', w / 2, 158);
      });
    },

    // Chest Freezer Front Graphic Wrap (Ice Cream)
    freezerWrap: function() {
      return makeCanvasTex('freezerWrap', 512, 256, function(ctx, w, h) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(0, 0, w, 128);
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 54px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('ES KRIM DINGIN', w / 2, 82);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 32px Arial';
        ctx.fillText('Cornetto • Magnum • Paddle Pop', w / 2, 196);
      });
    },

    qrisStandee: function() {
      return makeCanvasTex('qrisStandee', 128, 192, function(ctx, w, h) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, w, 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('QRIS', w / 2, 23);
        ctx.fillStyle = '#111827';
        var startX = 22, startY = 48, cell = 7;
        for (var r = 0; r < 12; r++) {
          for (var c = 0; c < 12; c++) {
            if ((r < 3 && c < 3) || (r < 3 && c > 8) || (r > 8 && c < 3) || ((r * 5 + c * 3) % 2 === 0)) {
              ctx.fillRect(startX + c * cell, startY + r * cell, cell - 1, cell - 1);
            }
          }
        }
        ctx.fillStyle = '#0054a6';
        ctx.font = '800 13px Arial';
        ctx.fillText('INDOMARET PAY', w / 2, 166);
      });
    },

    kasirHeader: function() {
      return makeCanvasTex('kasirHeader', 512, 128, function(ctx, w, h) {
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, h - 14, w, 14);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(0, 0, w, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 58px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KASIR 01  •  CHECKOUT', w / 2, h / 2 - 2);
      });
    },

    aisleSign: function(text) {
      return makeCanvasTex('aisle_' + text, 512, 96, function(ctx, w, h) {
        ctx.fillStyle = '#0054a6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, h - 10, w, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, w / 2, h / 2 - 3);
      });
    },

    cardboardBox: function() {
      return makeCanvasTex('cardboardBox', 256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#b6895b';
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.08, 2200);
        ctx.strokeStyle = '#784e26';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, w - 6, h - 6);
        ctx.fillStyle = 'rgba(226, 200, 165, 0.78)';
        ctx.fillRect(0, h / 2 - 14, w, 28);
        ctx.fillStyle = '#3b1d06';
        ctx.font = '900 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('DISTRIBUSI DC', w / 2, 74);
        ctx.font = '800 20px Arial';
        ctx.fillText('INDOMARET', w / 2, 204);
      });
    },

    // ==================== REAL-LIFE HUMAN SKIN, FACE & FABRIC TEXTURES ====================
    // High-res realistic painted human face mapped onto sculpted cranium
    humanFace: function(skinHex, gender, hasFacialHair) {
      var key = 'face_' + skinHex + '_' + gender + '_' + (hasFacialHair ? 1 : 0);
      return makeCanvasTex(key, 512, 512, function(ctx, w, h) {
        var r = (skinHex >> 16) & 255;
        var g = (skinHex >> 8) & 255;
        var b = skinHex & 255;
        var baseCol = 'rgb(' + r + ',' + g + ',' + b + ')';
        var darkCol = 'rgb(' + Math.max(0, r - 38) + ',' + Math.max(0, g - 34) + ',' + Math.max(0, b - 30) + ')';
        var blushCol = 'rgba(' + Math.min(255, r + 24) + ',' + Math.max(0, g - 28) + ',' + Math.max(0, b - 28) + ',0.24)';

        ctx.fillStyle = baseCol;
        ctx.fillRect(0, 0, w, h);

        // Subtle warm facial shading gradient (forehead highlight, jaw shadow)
        var grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, 250);
        grad.addColorStop(0, 'rgba(255,244,230,0.14)');
        grad.addColorStop(0.65, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(50,25,10,0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle skin pores micro-texture
        addFineNoise(ctx, w, h, 0.032, 3200);

        // Face center on SphereGeometry UV is at u = 0.25 or u = 0.5 depending on rotation;
        // We place facial features centered at x = w * 0.5, y = h * 0.50 (facing +X rotated to +Z)
        var cx = w * 0.5;
        var eyeY = h * 0.47;
        var eyeSep = 44;

        // Soft cheek warmth & eye socket depth
        ctx.fillStyle = blushCol;
        ctx.beginPath(); ctx.ellipse(cx - 56, h * 0.55, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 56, h * 0.55, 26, 16, 0, 0, Math.PI * 2); ctx.fill();

        // Eye sockets subtle shading
        ctx.fillStyle = 'rgba(65,35,20,0.14)';
        ctx.beginPath(); ctx.ellipse(cx - eyeSep, eyeY, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + eyeSep, eyeY, 24, 14, 0, 0, Math.PI * 2); ctx.fill();

        // Realistic Almond Eyes (Sclera, Dark Brown Iris, Pupil, Catchlight, Upper Eyelash)
        [-1, 1].forEach(function(side) {
          var ex = cx + side * eyeSep;
          // Almond sclera
          ctx.fillStyle = '#f3f1ed';
          ctx.beginPath();
          ctx.moveTo(ex - 18, eyeY);
          ctx.quadraticCurveTo(ex, eyeY - 12, ex + 18, eyeY);
          ctx.quadraticCurveTo(ex, eyeY + 10, ex - 18, eyeY);
          ctx.closePath();
          ctx.fill();

          // Warm dark brown iris
          ctx.fillStyle = '#362115';
          ctx.beginPath(); ctx.arc(ex, eyeY, 7.5, 0, Math.PI * 2); ctx.fill();
          // Pupil
          ctx.fillStyle = '#09090b';
          ctx.beginPath(); ctx.arc(ex, eyeY, 3.8, 0, Math.PI * 2); ctx.fill();
          // Realistic corneal catchlight sparkle
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - 2.3, eyeY - 2.4, 1.8, 0, Math.PI * 2); ctx.fill();

          // Upper eyelid crease & lash line
          ctx.strokeStyle = '#1a120d';
          ctx.lineWidth = gender === 'female' ? 3.2 : 2.3;
          ctx.beginPath();
          ctx.moveTo(ex - 19, eyeY + 1);
          ctx.quadraticCurveTo(ex, eyeY - 13, ex + 19, eyeY + 1);
          ctx.stroke();

          // Natural sculpted eyebrows
          ctx.strokeStyle = '#1e1610';
          ctx.lineWidth = gender === 'female' ? 4.2 : 6.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 20 * side, eyeY - 17);
          ctx.quadraticCurveTo(ex, eyeY - 24, ex + 20 * side, eyeY - 19);
          ctx.stroke();
        });

        // Subtle Nose Bridge & Nostrils Shading
        ctx.fillStyle = 'rgba(255,248,238,0.18)';
        ctx.fillRect(cx - 4, eyeY + 4, 8, 36);
        ctx.fillStyle = darkCol;
        ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.ellipse(cx - 9, h * 0.56, 6, 3.5, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 9, h * 0.56, 6, 3.5, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1.0;

        // Realistic Lips (natural warm rose/terracotta tone)
        var lipColor = gender === 'female' ? '#b85c5c' : '#9c5a4f';
        ctx.fillStyle = lipColor;
        ctx.beginPath();
        ctx.moveTo(cx - 22, h * 0.625);
        ctx.quadraticCurveTo(cx - 8, h * 0.612, cx, h * 0.620);
        ctx.quadraticCurveTo(cx + 8, h * 0.612, cx + 22, h * 0.625);
        ctx.quadraticCurveTo(cx, h * 0.646, cx - 22, h * 0.625);
        ctx.closePath();
        ctx.fill();
        // Mouth parting line
        ctx.strokeStyle = 'rgba(55,20,15,0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 21, h * 0.626);
        ctx.quadraticCurveTo(cx, h * 0.631, cx + 21, h * 0.626);
        ctx.stroke();

        // Optional subtle realistic Indonesian mustache / light stubble
        if (hasFacialHair && gender === 'male') {
          ctx.fillStyle = 'rgba(25,18,14,0.34)';
          ctx.beginPath();
          ctx.ellipse(cx, h * 0.602, 23, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(25,18,14,0.14)';
          ctx.beginPath();
          ctx.ellipse(cx, h * 0.675, 28, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    },

    // Realistic Woven Cotton Indomaret Employee Uniform
    uniformShirt: function(empName) {
      return makeCanvasTex('uniform_' + (empName || 'staff'), 512, 512, function(ctx, w, h) {
        // Authentic Indomaret navy-royal blue uniform fabric
        ctx.fillStyle = '#0c4aa6';
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.04, 4000);

        // Realistic horizontal tri-color chest accent (Yellow + Red)
        ctx.fillStyle = '#ffd100';
        ctx.fillRect(0, 148, w, 22);
        ctx.fillStyle = '#e31e24';
        ctx.fillRect(0, 170, w, 34);

        // Subtle fabric folds / vertical shadow lines
        var fg = ctx.createLinearGradient(0, 0, w, 0);
        fg.addColorStop(0, 'rgba(0,0,0,0.14)');
        fg.addColorStop(0.25, 'rgba(255,255,255,0.06)');
        fg.addColorStop(0.5, 'rgba(0,0,0,0.08)');
        fg.addColorStop(0.75, 'rgba(255,255,255,0.05)');
        fg.addColorStop(1, 'rgba(0,0,0,0.14)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);

        // Front polo placket & buttons centered at u = 0.5
        ctx.fillStyle = '#08367a';
        ctx.fillRect(w * 0.48, 0, w * 0.04, 150);
        ctx.fillStyle = '#e2e8f0';
        for (var b = 0; b < 3; b++) {
          ctx.beginPath(); ctx.arc(w * 0.5, 42 + b * 36, 4.5, 0, Math.PI * 2); ctx.fill();
        }

        // Chest pocket + metallic name badge on right-front chest
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * 0.55, 220, 62, 24);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.55, 220, 62, 24);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 13px Arial';
        ctx.textAlign = 'center';
        ctx.fillText((empName || 'KASIR').toUpperCase(), w * 0.55 + 31, 237);

        // Small Indomaret logo badge on left chest
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * 0.36, 220, 56, 22);
        ctx.fillStyle = '#0054a6';
        ctx.font = '900 10px Arial';
        ctx.fillText('Indomaret', w * 0.36 + 28, 234);
      });
    },

    // Realistic Woven Casual Cotton / Polo / Hoodie Fabric Texture
    fabricShirt: function(hexColor, style) {
      var key = 'fab_' + hexColor + '_' + style;
      return makeCanvasTex(key, 256, 256, function(ctx, w, h) {
        var col = '#' + ('000000' + hexColor.toString(16)).slice(-6);
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.055, 3200);

        if (style === 'flannel') {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          for (var i = 0; i < w; i += 32) {
            ctx.fillRect(i, 0, 10, h);
            ctx.fillRect(0, i, w, 10);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          for (var j = 16; j < w; j += 32) {
            ctx.fillRect(j, 0, 3, h);
            ctx.fillRect(0, j, w, 3);
          }
        } else if (style === 'batik') {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
          ctx.lineWidth = 2;
          for (var y = 16; y < h; y += 32) {
            for (var x = 16; x < w; x += 32) {
              ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
              ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
              ctx.fillRect(x - 2, y - 2, 4, 4);
            }
          }
        } else if (style === 'striped') {
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          for (var s = 0; s < h; s += 24) ctx.fillRect(0, s, w, 8);
        }

        // Natural cloth fold highlights & seam shadows
        var g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.16)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.06)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.09)');
        g.addColorStop(0.8, 'rgba(255,255,255,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
    },

    // Realistic Denim Jeans / Chino Trousers Fabric
    denimPants: function(hexColor) {
      var key = 'pants_' + hexColor;
      return makeCanvasTex(key, 256, 256, function(ctx, w, h) {
        var col = '#' + ('000000' + hexColor.toString(16)).slice(-6);
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        // Diagonal twill denim weave
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (var i = -h; i < w + h; i += 6) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        }
        addFineNoise(ctx, w, h, 0.06, 2500);
        // Subtle seam stitching
        ctx.strokeStyle = 'rgba(217, 170, 95, 0.35)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(w * 0.25, 0); ctx.lineTo(w * 0.25, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.75, 0); ctx.lineTo(w * 0.75, h); ctx.stroke();
        ctx.setLineDash([]);
      });
    },

    // Realistic Hair Strand Texture
    hairStrands: function(hexColor) {
      var key = 'hair_' + hexColor;
      return makeCanvasTex(key, 128, 128, function(ctx, w, h) {
        var col = '#' + ('000000' + hexColor.toString(16)).slice(-6);
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 360; i++) {
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 1;
          var x = Math.random() * w;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 8, h); ctx.stroke();
        }
      });
    },

    // Realistic Tree Bark
    treeBark: function() {
      return makeCanvasTex('treeBark', 128, 256, function(ctx, w, h) {
        ctx.fillStyle = '#4e392a';
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 120; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(30,18,10,0.38)' : 'rgba(115,92,70,0.22)';
          ctx.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 5, 25 + Math.random() * 50);
        }
      }, 1, 2, false);
    },

    // Realistic Ruko Exterior Plaster + Windows Facade
    rukoFacade: function(baseHex) {
      var key = 'ruko_' + baseHex;
      return makeCanvasTex(key, 256, 256, function(ctx, w, h) {
        var col = '#' + ('000000' + baseHex.toString(16)).slice(-6);
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
        addFineNoise(ctx, w, h, 0.05, 1800);

        // Ground floor metal rolling door
        ctx.fillStyle = '#64748b';
        ctx.fillRect(24, 152, w - 48, 100);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        for (var y = 160; y < 252; y += 8) {
          ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(w - 24, y); ctx.stroke();
        }

        // Upper floor glass windows with aluminum frames
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(28, 34, 86, 68);
        ctx.fillRect(142, 34, 86, 68);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4;
        ctx.strokeRect(28, 34, 86, 68);
        ctx.strokeRect(142, 34, 86, 68);

        // Subtle glass sky reflection streak
        ctx.fillStyle = 'rgba(186,230,253,0.24)';
        ctx.fillRect(34, 40, 26, 56);
        ctx.fillRect(148, 40, 26, 56);
      });
    }
  };

  global.TexGen = TexGen;
})(window);
