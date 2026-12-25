(function(global) {
  'use strict';

  function makeCanvasTex(w, h, drawFn, repeatX, repeatY) {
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
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  var TexGen = {
    ceramicFloor: function() {
      return makeCanvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#e8edf2';
        ctx.fillRect(0, 0, w, h);
        // Subtle ceramic gloss sheen
        var grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#f4f7fa');
        grad.addColorStop(0.5, '#e2e8f0');
        grad.addColorStop(1, '#eef2f6');
        ctx.fillStyle = grad;
        ctx.fillRect(3, 3, w - 6, h - 6);
        // Tile grid
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
        ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
        ctx.stroke();
      }, 10, 10);
    },

    pavingBlock: function() {
      return makeCanvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, 0, w, h);
        var bw = 64, bh = 32;
        for (var row = 0; row < h / bh; row++) {
          var offset = (row % 2) * (bw / 2);
          for (var col = -1; col <= w / bw; col++) {
            var shade = 148 + ((row * 7 + col * 13) % 24);
            ctx.fillStyle = 'rgb(' + shade + ',' + (shade + 2) + ',' + (shade + 6) + ')';
            ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
          }
        }
      }, 10, 8);
    },

    asphaltRoad: function() {
      return makeCanvasTex(512, 256, function(ctx, w, h) {
        ctx.fillStyle = '#262b33';
        ctx.fillRect(0, 0, w, h);
        // Fine asphalt grain
        for (var i = 0; i < 2400; i++) {
          var g = 32 + Math.floor(Math.random() * 34);
          ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + (g + 4) + ')';
          ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
        // Dashed yellow/white road line
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(30, h / 2 - 5, 160, 10);
        ctx.fillRect(280, h / 2 - 5, 160, 10);
        // Side curbs lines
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 12, w, 6);
        ctx.fillRect(0, h - 18, w, 6);
      }, 6, 1);
    },

    indomaretSign: function() {
      return makeCanvasTex(1024, 256, function(ctx, w, h) {
        // Iconic tri-stripe background: Blue, Yellow, Red
        ctx.fillStyle = '#0c4da2';
        ctx.fillRect(0, 0, w, h * 0.42);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, h * 0.42, w, h * 0.16);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, h * 0.58, w, h * 0.42);

        // White rounded center emblem panel
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(150, 26, w - 300, h - 52);

        // Subtle inner tri-accent bar
        ctx.fillStyle = '#0c4da2';
        ctx.fillRect(150, 26, w - 300, 14);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(150, 40, w - 300, 9);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(150, h - 40, w - 300, 14);

        // Bold Indomaret Text
        ctx.font = '900 108px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0c4da2';
        ctx.fillText('Indomaret', w / 2, h / 2 + 2);

        ctx.font = '700 22px Arial, sans-serif';
        ctx.fillStyle = '#dc2626';
        ctx.fillText('MUDAH & HEMAT • BUKA 24 JAM', w / 2, h - 56);
      });
    },

    promoBanner: function() {
      return makeCanvasTex(256, 512, function(ctx, w, h) {
        ctx.fillStyle = '#0c4da2';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, w, 92);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(14, 110, w - 28, 120);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0c4da2';
        ctx.font = '900 34px Arial';
        ctx.fillText('PROMO JSM!', w / 2, 58);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px Arial';
        ctx.fillText('DISKON', w / 2, 158);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 54px Arial';
        ctx.fillText('50%', w / 2, 212);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 22px Arial';
        ctx.fillText('MIE INSTAN', w / 2, 290);
        ctx.fillText('MINUMAN DINGIN', w / 2, 330);
        ctx.fillText('SNACK & ROTI', w / 2, 370);

        ctx.fillStyle = '#facc15';
        ctx.fillRect(24, 420, w - 48, 56);
        ctx.fillStyle = '#0c4da2';
        ctx.font = '900 24px Arial';
        ctx.fillText('GRATIS PARKIR*', w / 2, 456);
      });
    },

    qrisStandee: function() {
      return makeCanvasTex(128, 192, function(ctx, w, h) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, w, 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('QRIS', w / 2, 23);

        // QR grid pattern
        ctx.fillStyle = '#111827';
        var startX = 22, startY = 48, cell = 7;
        for (var r = 0; r < 12; r++) {
          for (var c = 0; c < 12; c++) {
            if ((r < 3 && c < 3) || (r < 3 && c > 8) || (r > 8 && c < 3) || ((r * 5 + c * 3) % 2 === 0)) {
              ctx.fillRect(startX + c * cell, startY + r * cell, cell - 1, cell - 1);
            }
          }
        }
        ctx.fillStyle = '#0c4da2';
        ctx.font = '700 13px Arial';
        ctx.fillText('INDOMARET PAY', w / 2, 165);
      });
    },

    uniformShirt: function() {
      return makeCanvasTex(256, 256, function(ctx, w, h) {
        // Authentic blue minimarket uniform with red & yellow chest bands + pocket badge
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, w, h);
        // Chest stripe accent
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 68, w, 16);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 84, w, 24);
        // Collar detail
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 0, w, 24);
        // Name badge on front chest
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(156, 124, 52, 22);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(162, 132, 40, 5);
      });
    },

    batikShirt: function(baseColor, accentColor) {
      return makeCanvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = baseColor || '#78350f';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = accentColor || '#f59e0b';
        ctx.lineWidth = 3;
        for (var y = 16; y < h; y += 32) {
          for (var x = 16; x < w; x += 32) {
            ctx.beginPath();
            ctx.arc(x, y, 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = accentColor || '#fde68a';
            ctx.fillRect(x - 2, y - 2, 4, 4);
          }
        }
      });
    },

    cardboardBox: function() {
      return makeCanvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#b48252';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#7c532e';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, w - 6, h - 6);
        // Packing tape
        ctx.fillStyle = '#d6b48a';
        ctx.fillRect(0, h / 2 - 14, w, 28);
        ctx.fillStyle = '#451a03';
        ctx.font = '900 26px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('STOK TOKO', w / 2, 74);
        ctx.font = '700 20px Arial';
        ctx.fillText('INDOMARET', w / 2, 204);
      });
    },

    kasirHeader: function() {
      return makeCanvasTex(512, 128, function(ctx, w, h) {
        ctx.fillStyle = '#0c4da2';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, h - 14, w, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 62px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KASIR / CHECKOUT', w / 2, h / 2 - 4);
      });
    }
  };

  global.TexGen = TexGen;
})(window);
