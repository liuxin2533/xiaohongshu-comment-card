(function () {
  "use strict";

  const WIDTH = 1000;
  const HEIGHT = 600;
  const KAITI = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "Noto Serif CJK SC", "STSong", serif';
  const SERIF = '"Songti SC", "Noto Serif CJK SC", "STSong", "SimSun", serif';
  const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif';
  const NO_LINE_START = /^[、。，；：？！）】》〉」』”’％…—.,!?;:)\]]/;
  const NO_LINE_END = /[（【《〈「『“‘(\[]$/;

  const widthCache = new Map();

  function measureChar(ctx, fontKey, ch) {
    const key = fontKey + "|" + ch;
    let w = widthCache.get(key);
    if (w === undefined) {
      w = ctx.measureText(ch).width;
      if (widthCache.size > 6000) widthCache.clear();
      widthCache.set(key, w);
    }
    return w;
  }

  function paintSubtleTexture(ctx) {
    // 轻量柔和温润纸面光感，兼顾质感与高速导出
    ctx.save();
    const glow = ctx.createRadialGradient(WIDTH * 0.22, HEIGHT * 0.18, 20, WIDTH * 0.22, HEIGHT * 0.18, 620);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function oval(ctx, x, y, rx, ry, fill, rot) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function sparkle(ctx, x, y, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x + size * 0.16, y - size * 0.16, x + size, y);
    ctx.quadraticCurveTo(x + size * 0.16, y + size * 0.16, x, y + size);
    ctx.quadraticCurveTo(x - size * 0.16, y + size * 0.16, x - size, y);
    ctx.quadraticCurveTo(x - size * 0.16, y - size * 0.16, x, y - size);
    ctx.fill();
    ctx.restore();
  }

  function flowerDot(ctx, x, y, r, petalColor, centerColor) {
    ctx.save();
    ctx.fillStyle = petalColor;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centerColor;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawArcText(ctx, text, cx, cy, radius, startAngle, endAngle, color, font, flipBottom) {
    const chars = Array.from(text);
    if (!chars.length) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const step = chars.length > 1 ? (endAngle - startAngle) / (chars.length - 1) : 0;
    chars.forEach(function (ch, idx) {
      const angle = chars.length > 1 ? startAngle + step * idx : (startAngle + endAngle) / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.rotate(angle + (flipBottom ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  }

  function drawFourCharGrid(ctx, title, rightX, topY, boxSize, gap, style) {
    const chars = Array.from(title);
    const totalW = chars.length * boxSize + (chars.length - 1) * gap;
    const startX = rightX - totalW;
    ctx.save();
    if (style.outerFrame) {
      ctx.fillStyle = style.fill || "#fffdf9";
      ctx.strokeStyle = style.border;
      ctx.lineWidth = style.outerLineWidth || 2.4;
      if (style.radius) {
        roundRect(ctx, startX, topY, totalW, boxSize, style.radius);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(startX, topY, totalW, boxSize);
        ctx.strokeRect(startX, topY, totalW, boxSize);
      }
    }
    chars.forEach(function (ch, idx) {
      const x = startX + idx * (boxSize + gap);
      const y = topY;
      if (!style.outerFrame) {
        ctx.fillStyle = style.fill || "#fffdf9";
        ctx.strokeStyle = style.border;
        ctx.lineWidth = style.lineWidth || 2;
        roundRect(ctx, x, y, boxSize, boxSize, style.radius || 0);
        ctx.fill();
        ctx.stroke();
      } else if (idx > 0) {
        ctx.strokeStyle = style.border;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + boxSize);
        ctx.stroke();
      }
      if (style.guide) {
        ctx.save();
        ctx.strokeStyle = style.guide;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x + boxSize / 2, y + 4);
        ctx.lineTo(x + boxSize / 2, y + boxSize - 4);
        ctx.moveTo(x + 4, y + boxSize / 2);
        ctx.lineTo(x + boxSize - 4, y + boxSize / 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = style.text;
      ctx.font = "700 " + Math.round(boxSize * 0.64) + "px " + (style.font || KAITI);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ch, x + boxSize / 2, y + boxSize / 2 + 2);
    });
    ctx.restore();
    return startX;
  }

  /* ================== 8款原创精致插画 ================== */

  function drawCuteCloudBadge(ctx, x, y) {
    ctx.save();
    oval(ctx, x + 22, y + 4, 15, 15, "#f8d45e");
    ctx.fillStyle = "#fff9ee";
    ctx.strokeStyle = "#b55d47";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x + 12, y + 18, 13, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x + 25, y + 13, 14, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(x + 39, y + 19, 12, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    oval(ctx, x + 21, y + 21, 2.2, 2.4, "#5d3528");
    oval(ctx, x + 31, y + 21, 2.2, 2.4, "#5d3528");
    oval(ctx, x + 16, y + 24, 3.8, 2.1, "#f29b82");
    oval(ctx, x + 36, y + 24, 3.8, 2.1, "#f29b82");
    ctx.restore();
  }

  function artSheep(ctx, x, y, card) {
    ctx.save();
    // 柔暖光晕圆底
    oval(ctx, x, y, 118, 118, "#fff4e4");
    ctx.strokeStyle = "#e8ba9a";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(x, y, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 顶部弧形红字「心想事成」与年份（与两侧灯笼彻底避让）
    drawArcText(ctx, "心想事成", x, y + 4, 93, -Math.PI * 0.71, -Math.PI * 0.29, "#c63928", "700 22px " + KAITI, false);
    const yr = (card.year && /^\d{4}/.test(card.year)) ? card.year.slice(0, 4) : "2027";
    ctx.fillStyle = "#b8563c";
    ctx.font = "700 13px " + SANS;
    ctx.textAlign = "center";
    ctx.fillText("· " + yr + " ·", x, y - 61);

    // 两侧小红灯笼
    [-83, 83].forEach(function (dx) {
      const lx = x + dx;
      const ly = y + 4;
      ctx.strokeStyle = "#d99b43";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 24);
      ctx.lineTo(lx, ly - 14);
      ctx.stroke();
      oval(ctx, lx, ly, 16, 14, "#d63b2b");
      ctx.strokeStyle = "#f2bf5e";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#e8af48";
      ctx.fillRect(lx - 7, ly - 16, 14, 4);
      ctx.fillRect(lx - 6, ly + 12, 12, 4);
      ctx.strokeStyle = "#d63b2b";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 16);
      ctx.lineTo(lx, ly + 29);
      ctx.stroke();
    });

    // 小羊身体（喜庆小红袍）
    oval(ctx, x, y + 48, 38, 32, "#c93524");
    oval(ctx, x, y + 48, 38, 32, "rgba(255,212,135,0.12)");
    // 金边衣领
    ctx.strokeStyle = "#f6ce74";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y + 25, 22, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    // 抱着小福红包
    roundRect(ctx, x - 14, y + 39, 28, 32, 5);
    ctx.fillStyle = "#f4be55";
    ctx.fill();
    ctx.strokeStyle = "#a3281a";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#a3281a";
    ctx.font = "700 16px " + SERIF;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("福", x, y + 56);

    // 卷角
    [-1, 1].forEach(function (side) {
      const hx = x + side * 44;
      const hy = y - 11;
      oval(ctx, hx, hy, 22, 29, "#a56945", side * 0.36);
      ctx.strokeStyle = "#f0c888";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(hx + side * 2, hy - 20);
      ctx.bezierCurveTo(hx + side * 20, hy - 14, hx + side * 14, hy + 16, hx, hy + 13);
      ctx.bezierCurveTo(hx - side * 10, hy + 10, hx - side * 4, hy - 4, hx + side * 4, hy - 3);
      ctx.stroke();
    });

    // 软萌羊头蓬松羊毛
    const puffs = [[-22, -23, 14], [0, -30, 17], [22, -23, 14], [-30, -8, 12], [30, -8, 12]];
    ctx.fillStyle = "#fffcf5";
    ctx.strokeStyle = "#d9c2a6";
    ctx.lineWidth = 1.6;
    puffs.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(x + p[0], y + p[1], p[2], 0, Math.PI * 2);
      ctx.fill();
    });
    oval(ctx, x, y + 2, 34, 32, "#fffcf5");
    ctx.strokeStyle = "#ccb08e";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 34, 32, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 五官
    oval(ctx, x - 12, y - 1, 3.6, 4.4, "#4b2e22");
    oval(ctx, x + 12, y - 1, 3.6, 4.4, "#4b2e22");
    oval(ctx, x - 11, y - 2.5, 1.3, 1.3, "#ffffff");
    oval(ctx, x + 13, y - 2.5, 1.3, 1.3, "#ffffff");
    oval(ctx, x - 21, y + 8, 6.5, 3.8, "#f39d87");
    oval(ctx, x + 21, y + 8, 6.5, 3.8, "#f39d87");
    oval(ctx, x, y + 7, 3.8, 2.5, "#6b4130");
    ctx.strokeStyle = "#5c3627";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 13);
    ctx.quadraticCurveTo(x, y + 19, x + 7, y + 13);
    ctx.stroke();

    // 小蹄子抱红包
    oval(ctx, x - 20, y + 48, 8, 6, "#fffcf5", 0.3);
    oval(ctx, x + 20, y + 48, 8, 6, "#fffcf5", -0.3);

    // 底部弧形英文与星光
    drawArcText(ctx, "HAPPY NEW YEAR", x, y + 2, 95, Math.PI * 0.77, Math.PI * 0.23, "#c63928", "700 12px " + SANS, true);
    sparkle(ctx, x - 62, y + 48, 8, "#e6a742");
    sparkle(ctx, x + 64, y + 44, 7, "#e6a742");
    sparkle(ctx, x + 56, y - 54, 7, "#d63b2b");
    ctx.restore();
  }

  function artSprout(ctx, x, y) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y - 15, 10, x, y, 118);
    g.addColorStop(0, "#f5f8e3");
    g.addColorStop(1, "#e1ead0");
    oval(ctx, x, y, 110, 114, g);

    // 暖阳
    oval(ctx, x + 44, y - 50, 26, 26, "#f6d776");
    oval(ctx, x + 44, y - 50, 18, 18, "#f2c14e");
    ctx.strokeStyle = "#e7b94c";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(x + 44 + Math.cos(a) * 31, y - 50 + Math.sin(a) * 31);
      ctx.lineTo(x + 44 + Math.cos(a) * 39, y - 50 + Math.sin(a) * 39);
      ctx.stroke();
    }

    // 嫩绿枝干
    ctx.strokeStyle = "#486e42";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 72);
    ctx.bezierCurveTo(x + 2, y + 32, x - 18, y - 12, x + 8, y - 44);
    ctx.stroke();

    // 叶片（带叶脉）
    const leaves = [
      [x + 17, y - 24, 38, 14, -0.58, "#517c47"],
      [x - 28, y + 4, 36, 14, 0.56, "#7a9e53"],
      [x + 21, y + 28, 32, 12, -0.5, "#638c4e"],
      [x - 20, y + 46, 24, 10, 0.45, "#93b366"],
    ];
    leaves.forEach(function (lf) {
      oval(ctx, lf[0], lf[1], lf[2], lf[3], lf[5], lf[4]);
    });

    // 小土坡与雏菊
    ctx.fillStyle = "#b7c994";
    ctx.beginPath();
    ctx.arc(x, y + 114, 72, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    flowerDot(ctx, x - 44, y + 60, 7, "#fffef8", "#ebb946");
    flowerDot(ctx, x + 46, y + 62, 6, "#fffef8", "#ebb946");
    sparkle(ctx, x - 52, y - 48, 9, "#d8ac48");
    sparkle(ctx, x + 64, y + 12, 6, "#83a75d");
    ctx.restore();
  }

  function artStarry(ctx, x, y) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 8, x, y, 125);
    g.addColorStop(0, "rgba(235, 200, 122, 0.18)");
    g.addColorStop(1, "rgba(235, 200, 122, 0)");
    oval(ctx, x, y, 125, 125, g);

    // 外星轨
    ctx.strokeStyle = "rgba(238, 207, 138, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 104, 42, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(176, 198, 255, 0.35)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 弯月
    ctx.save();
    ctx.fillStyle = "#f4d382";
    ctx.beginPath();
    ctx.arc(x - 10, y - 14, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d294a";
    ctx.beginPath();
    ctx.arc(x + 12, y - 24, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 星座折线
    const pts = [[-66, 46], [-28, 30], [8, 48], [46, 12], [72, -16]];
    ctx.strokeStyle = "rgba(244, 211, 130, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    pts.forEach(function (pt, i) {
      if (i === 0) ctx.moveTo(x + pt[0], y + pt[1]);
      else ctx.lineTo(x + pt[0], y + pt[1]);
    });
    ctx.stroke();
    pts.forEach(function (pt) {
      sparkle(ctx, x + pt[0], y + pt[1], 8.5, "#f8dfa0");
    });

    sparkle(ctx, x + 38, y - 58, 16, "#f7d47c");
    sparkle(ctx, x - 56, y - 54, 10, "#cad8ff");
    sparkle(ctx, x + 56, y + 58, 11, "#f7d47c");
    ctx.restore();
  }

  function artLetter(ctx, x, y, card) {
    ctx.save();
    // 复古邮票（带锯齿边，无高耗 shadowBlur）
    const sx = x - 64;
    const sy = y - 106;
    const sw = 128;
    const sh = 152;
    ctx.fillStyle = "rgba(116, 82, 54, 0.13)";
    ctx.fillRect(sx + 4, sy + 5, sw, sh);
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(sx, sy, sw, sh);
    // 邮票齿孔
    ctx.fillStyle = "#f9f1e4";
    for (let px = sx + 8; px < sx + sw; px += 14) {
      ctx.beginPath(); ctx.arc(px, sy, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px, sy + sh, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    for (let py = sy + 8; py < sy + sh; py += 14) {
      ctx.beginPath(); ctx.arc(sx, py, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + sw, py, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    // 邮票内画：暖日青山远帆
    const ix = sx + 12, iy = sy + 12, iw = sw - 24, ih = sh - 24;
    const sky = ctx.createLinearGradient(ix, iy, ix, iy + ih);
    sky.addColorStop(0, "#f5d7b4");
    sky.addColorStop(0.55, "#fbe8cd");
    sky.addColorStop(1, "#e5d4be");
    ctx.fillStyle = sky;
    ctx.fillRect(ix, iy, iw, ih);
    oval(ctx, ix + iw * 0.68, iy + 34, 17, 17, "#d96a48");
    ctx.fillStyle = "#8a6850";
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih);
    ctx.lineTo(ix + 34, iy + 72);
    ctx.lineTo(ix + 68, iy + ih);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#6c4f3b";
    ctx.beginPath();
    ctx.moveTo(ix + 38, iy + ih);
    ctx.lineTo(ix + 76, iy + 62);
    ctx.lineTo(ix + iw, iy + 96);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#b99270";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ix, iy, iw, ih);

    // 叠加复古圆形邮戳
    const px = x - 34;
    const py = y + 58;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.18);
    ctx.strokeStyle = "rgba(166, 62, 46, 0.72)";
    ctx.fillStyle = "rgba(166, 62, 46, 0.78)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34, -9); ctx.lineTo(34, -9); ctx.moveTo(-34, 9); ctx.lineTo(34, 9); ctx.stroke();
    ctx.font = "700 13px " + SANS;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const yr = (card.year && /\d{4}/.test(card.year)) ? card.year.match(/\d{4}/)[0] : "2027";
    ctx.fillText(yr + " · 寄语", 0, 0);
    ctx.font = "600 10px " + SERIF;
    ctx.fillText("见字如晤", 0, -21);
    ctx.fillText("纸短情长", 0, 22);
    ctx.restore();
    ctx.restore();
  }

  function artWisteria(ctx, x, y) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 10, x, y, 118);
    g.addColorStop(0, "#fdf6fe");
    g.addColorStop(1, "#efe1f4");
    oval(ctx, x, y, 108, 112, g);

    // 紫藤枝蔓
    ctx.strokeStyle = "#7a5e82";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 68, y - 82);
    ctx.quadraticCurveTo(x, y - 55, x + 76, y - 76);
    ctx.stroke();

    // 三串垂坠紫藤花
    const clusters = [
      { cx: x - 34, top: y - 64, len: 5, s: 1 },
      { cx: x + 4, top: y - 58, len: 6, s: 1.1 },
      { cx: x + 42, top: y - 68, len: 4, s: 0.92 },
    ];
    const tones = ["#8f61a3", "#a779ba", "#bf94cf", "#d6b3e2", "#e5cbee", "#efdcf4"];
    clusters.forEach(function (cl) {
      for (let i = 0; i < cl.len; i++) {
        const py = cl.top + i * 20 * cl.s;
        const spread = Math.max(4, (cl.len - i) * 5.2 * cl.s);
        const r = Math.max(5.5, (11.5 - i * 1.1) * cl.s);
        oval(ctx, cl.cx - spread * 0.65, py, r, r * 0.86, tones[i % tones.length], -0.2);
        oval(ctx, cl.cx + spread * 0.65, py + 2, r, r * 0.86, tones[(i + 1) % tones.length], 0.2);
        oval(ctx, cl.cx, py + 6, r * 0.9, r * 0.82, tones[(i + 2) % tones.length], 0);
      }
    });

    // 柔绿小叶
    oval(ctx, x - 54, y - 72, 18, 7, "#88a484", -0.5);
    oval(ctx, x + 56, y - 78, 18, 7, "#88a484", 0.45);
    oval(ctx, x - 10, y - 75, 16, 6.5, "#9bb595", -0.2);

    // 蝴蝶
    ctx.save();
    ctx.translate(x - 36, y + 66);
    ctx.rotate(-0.25);
    oval(ctx, -9, -5, 10, 7, "#d99bc5", -0.35);
    oval(ctx, 9, -5, 10, 7, "#d99bc5", 0.35);
    oval(ctx, -7, 6, 7, 5, "#e7b9d8", 0.3);
    oval(ctx, 7, 6, 7, 5, "#e7b9d8", -0.3);
    oval(ctx, 0, 1, 2.2, 9, "#6d486e");
    ctx.restore();

    sparkle(ctx, x + 54, y + 52, 8, "#c28ad4");
    sparkle(ctx, x - 62, y + 18, 6, "#d9a2b8");
    ctx.restore();
  }

  function artSunshine(ctx, x, y) {
    ctx.save();
    oval(ctx, x, y, 108, 108, "#ffeed8");
    // 微笑向日葵
    const petals = 16;
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      oval(ctx, x + Math.cos(a) * 56, y + Math.sin(a) * 56, 22, 11, i % 2 === 0 ? "#f7b334" : "#f4972a", a);
    }
    oval(ctx, x, y, 42, 42, "#8e4d28");
    oval(ctx, x, y, 36, 36, "#a65c30");
    // 笑脸
    oval(ctx, x - 12, y - 4, 3.6, 4.4, "#fff8eb");
    oval(ctx, x + 12, y - 4, 3.6, 4.4, "#fff8eb");
    oval(ctx, x - 20, y + 5, 6, 3.6, "#f28e72");
    oval(ctx, x + 20, y + 5, 6, 3.6, "#f28e72");
    ctx.strokeStyle = "#fff8eb";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y + 3, 11, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // 虚线小蜜蜂飞行轨迹
    ctx.strokeStyle = "#d98c4a";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(x - 76, y - 54);
    ctx.quadraticCurveTo(x - 56, y - 82, x - 28, y - 74);
    ctx.stroke();
    ctx.setLineDash([]);
    // 小蜜蜂
    const bx = x - 68, by = y - 64;
    oval(ctx, bx - 2, by - 7, 6, 4, "#ffffff", -0.3);
    oval(ctx, bx + 4, by - 7, 6, 4, "#ffffff", 0.3);
    oval(ctx, bx, by, 10, 7, "#f6c439");
    ctx.fillStyle = "#4d321c";
    ctx.fillRect(bx - 3, by - 6, 2.5, 12);
    ctx.fillRect(bx + 2, by - 6, 2.5, 12);

    sparkle(ctx, x + 76, y - 62, 9, "#e8783a");
    sparkle(ctx, x + 72, y + 66, 7, "#f5ad31");
    ctx.restore();
  }

  function artAcademy(ctx, x, y) {
    ctx.save();
    oval(ctx, x, y, 108, 112, "#e5ece4");
    // 学院盾徽
    ctx.fillStyle = "#244c3c";
    ctx.strokeStyle = "#cfa557";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x - 56, y - 62);
    ctx.lineTo(x + 56, y - 62);
    ctx.lineTo(x + 56, y + 4);
    ctx.quadraticCurveTo(x + 54, y + 58, x, y + 78);
    ctx.quadraticCurveTo(x - 54, y + 58, x - 56, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 内部打开的书本
    ctx.fillStyle = "#fdf8ec";
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.quadraticCurveTo(x - 18, y - 24, x - 34, y - 14);
    ctx.lineTo(x - 34, y + 26);
    ctx.quadraticCurveTo(x - 18, y + 18, x, y + 26);
    ctx.quadraticCurveTo(x + 18, y + 18, x + 34, y + 26);
    ctx.lineTo(x + 34, y - 14);
    ctx.quadraticCurveTo(x + 18, y - 24, x, y - 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#cfa557";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, y + 26);
    ctx.stroke();

    // 顶部鎏金星芒
    sparkle(ctx, x, y - 38, 12, "#e6be6c");

    // 环绕金色橄榄枝
    [-1, 1].forEach(function (side) {
      ctx.strokeStyle = "#cfa557";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, y + 4, 78, side > 0 ? -0.35 : Math.PI - 0.85, side > 0 ? 0.85 : Math.PI + 0.35);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = side > 0 ? -0.2 + i * 0.3 : Math.PI + 0.2 - i * 0.3;
        oval(ctx, x + Math.cos(a) * 82, y + 4 + Math.sin(a) * 82, 9, 4.2, "#cfa557", a + side * 0.6);
      }
    });
    ctx.restore();
  }

  function artKoi(ctx, x, y) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 10, x, y, 114);
    g.addColorStop(0, "#fff8eb");
    g.addColorStop(1, "#fae5cf");
    oval(ctx, x, y, 110, 110, g);
    ctx.strokeStyle = "#c99648";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 104, 0, Math.PI * 2);
    ctx.stroke();

    // 底部金色海浪纹
    ctx.strokeStyle = "#d9a959";
    ctx.lineWidth = 2;
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        ctx.beginPath();
        ctx.arc(x + col * 30 + (row % 2) * 15, y + 66 + row * 14, 16, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }

    // 跃起红锦鲤
    ctx.save();
    ctx.translate(x - 4, y - 6);
    ctx.rotate(-0.35);
    // 尾鳍
    ctx.fillStyle = "#e85d3d";
    ctx.beginPath();
    ctx.moveTo(-42, 4);
    ctx.quadraticCurveTo(-72, -20, -68, 2);
    ctx.quadraticCurveTo(-74, 24, -42, 8);
    ctx.closePath();
    ctx.fill();
    // 鱼身
    const fishGrad = ctx.createLinearGradient(-44, 0, 52, 0);
    fishGrad.addColorStop(0, "#e64a33");
    fishGrad.addColorStop(0.55, "#d43726");
    fishGrad.addColorStop(1, "#f2784b");
    ctx.fillStyle = fishGrad;
    ctx.beginPath();
    ctx.ellipse(6, 0, 50, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // 锦鲤白斑与金边
    oval(ctx, -6, -6, 14, 9, "#fff6ea", 0.2);
    oval(ctx, 20, 6, 12, 7, "#fff6ea", -0.2);
    // 胸鳍
    oval(ctx, 16, 20, 18, 7, "#f49862", 0.5);
    oval(ctx, 12, -19, 15, 6, "#f49862", -0.45);
    // 鱼眼与须
    oval(ctx, 40, -5, 3.5, 3.5, "#2f1912");
    oval(ctx, 41, -6, 1.2, 1.2, "#ffffff");
    ctx.strokeStyle = "#d49a3a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(52, 2);
    ctx.quadraticCurveTo(64, 12, 58, 22);
    ctx.stroke();
    ctx.restore();

    // 祥云与金芒
    sparkle(ctx, x - 56, y - 58, 9, "#d49a3a");
    sparkle(ctx, x + 58, y - 48, 11, "#d49a3a");
    sparkle(ctx, x + 64, y + 36, 7, "#d43726");
    ctx.restore();
  }

  /* ================== 8大模板配置 ================== */

  const THEMES = [
    {
      id: "sheep",
      name: "新春萌羊",
      tag: "爆款四字格",
      swatchBg: "#fffaf2",
      swatchAccent: "#c83b2b",
      dark: false,
      paperTop: "#fffdf8",
      paperBottom: "#fdf3e4",
      ink: "#35221c",
      accent: "#b83324",
      rule: "#c9624c",
      muted: "#8c4a3a",
      fourBoxStyle: { outerFrame: true, fill: "#fffdf9", border: "#c64a38", guide: "#e8b4a6", text: "#b83324", radius: 3, font: KAITI },
      bodyX: 54,
      bodyWidth: 642,
      bodyTop: 150,
      bodyBottom: 492,
      sigX: 696,
      sigY: 538,
      artX: 834,
      artY: 336,
      defaultPrefix: "老师希望你",
      art: artSheep,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#c44d3a";
        ctx.lineWidth = 2.6;
        roundRect(ctx, 18, 18, WIDTH - 36, HEIGHT - 36, 10);
        ctx.stroke();
        ctx.strokeStyle = "#dfa18f";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        roundRect(ctx, 27, 27, WIDTH - 54, HEIGHT - 54, 6);
        ctx.stroke();
        ctx.setLineDash([]);
        // 左上角云朵小徽标
        drawCuteCloudBadge(ctx, 32, 26);
        // 顶部细分隔线
        ctx.strokeStyle = "#e7b9aa";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(54, 126);
        ctx.lineTo(946, 126);
        ctx.stroke();
        // 右下角三朵小金花
        flowerDot(ctx, 888, 558, 7.5, "#f0b84e", "#c8402c");
        flowerDot(ctx, 914, 558, 7.5, "#f0b84e", "#c8402c");
        flowerDot(ctx, 940, 558, 7.5, "#f0b84e", "#c8402c");
      },
    },
    {
      id: "sprout",
      name: "春日向阳",
      tag: "清新成长",
      swatchBg: "#f5f8eb",
      swatchAccent: "#3b6e49",
      dark: false,
      paperTop: "#fbfcf4",
      paperBottom: "#eef4e1",
      ink: "#263829",
      accent: "#325f41",
      rule: "#7a9a6d",
      muted: "#59755a",
      fourBoxStyle: { outerFrame: false, fill: "#f2f7e6", border: "#6b8f5e", guide: "#c7d9b8", text: "#2e5c3e", radius: 10, font: KAITI },
      bodyX: 66,
      bodyWidth: 632,
      bodyTop: 152,
      bodyBottom: 492,
      sigX: 696,
      sigY: 538,
      artX: 834,
      artY: 338,
      defaultPrefix: "向阳成长",
      art: artSprout,
      paintFrame: function (ctx) {
        // 左侧和纸胶带边
        ctx.fillStyle = "#5c8454";
        ctx.fillRect(0, 0, 16, HEIGHT);
        ctx.fillStyle = "#b5cb8a";
        ctx.fillRect(16, 0, 5, HEIGHT);
        ctx.strokeStyle = "#8aa779";
        ctx.lineWidth = 1.8;
        roundRect(ctx, 34, 22, WIDTH - 56, HEIGHT - 44, 14);
        ctx.stroke();
        ctx.strokeStyle = "#c8d9b8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(66, 128);
        ctx.lineTo(946, 128);
        ctx.stroke();
      },
    },
    {
      id: "starry",
      name: "星河期许",
      tag: "鎏金夜空",
      swatchBg: "#1d294a",
      swatchAccent: "#eab960",
      dark: true,
      paperTop: "#192340",
      paperBottom: "#25345d",
      ink: "#f6f2e9",
      accent: "#f2cb79",
      rule: "#b89652",
      muted: "#b9c5e2",
      fourBoxStyle: { outerFrame: true, fill: "rgba(255,255,255,0.06)", border: "#dfb664", guide: "rgba(223,182,100,0.28)", text: "#f7d992", radius: 4, font: KAITI },
      bodyX: 60,
      bodyWidth: 634,
      bodyTop: 154,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 832,
      artY: 336,
      defaultPrefix: "星河期许",
      art: artStarry,
      paintFrame: function (ctx) {
        // 繁星背景点缀
        const stars = [[82, 52], [180, 38], [412, 48], [668, 42], [945, 58], [74, 548], [320, 560], [612, 552], [932, 544]];
        stars.forEach(function (s, idx) {
          sparkle(ctx, s[0], s[1], idx % 3 === 0 ? 7 : 4.5, idx % 2 === 0 ? "rgba(245,213,138,0.65)" : "rgba(189,208,255,0.5)");
        });
        ctx.strokeStyle = "rgba(232, 194, 114, 0.72)";
        ctx.lineWidth = 2;
        roundRect(ctx, 22, 22, WIDTH - 44, HEIGHT - 44, 12);
        ctx.stroke();
        ctx.strokeStyle = "rgba(232, 194, 114, 0.35)";
        ctx.lineWidth = 1;
        roundRect(ctx, 31, 31, WIDTH - 62, HEIGHT - 62, 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(60, 128);
        ctx.lineTo(940, 128);
        ctx.stroke();
      },
    },
    {
      id: "letter",
      name: "素笺手写",
      tag: "复古邮票",
      swatchBg: "#f9f1e4",
      swatchAccent: "#8d4934",
      dark: false,
      paperTop: "#fcf6ec",
      paperBottom: "#f4e8d5",
      ink: "#3c2e25",
      accent: "#96402c",
      rule: "#bfa082",
      muted: "#806651",
      fourBoxStyle: { outerFrame: false, fill: "#a43d2c", border: "#a43d2c", guide: "", text: "#fff9f0", radius: 6, font: SERIF },
      bodyX: 58,
      bodyWidth: 636,
      bodyTop: 152,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 834,
      artY: 342,
      defaultPrefix: "展信佳",
      art: artLetter,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#c8ad90";
        ctx.lineWidth = 2;
        ctx.strokeRect(20, 20, WIDTH - 40, HEIGHT - 40);
        // 信笺横格线
        ctx.strokeStyle = "rgba(181, 149, 118, 0.25)";
        ctx.lineWidth = 1;
        for (let ly = 186; ly <= 496; ly += 44) {
          ctx.beginPath();
          ctx.moveTo(58, ly);
          ctx.lineTo(698, ly);
          ctx.stroke();
        }
        ctx.strokeStyle = "#c8ad90";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(58, 126);
        ctx.lineTo(942, 126);
        ctx.stroke();
      },
    },
    {
      id: "wisteria",
      name: "紫藤花语",
      tag: "温柔水彩",
      swatchBg: "#f8effa",
      swatchAccent: "#7c4e8a",
      dark: false,
      paperTop: "#fdf9fe",
      paperBottom: "#f2e5f6",
      ink: "#3c2a42",
      accent: "#774787",
      rule: "#b791c4",
      muted: "#7c6185",
      fourBoxStyle: { outerFrame: false, fill: "#f7ecfa", border: "#a97eb8", guide: "#e2cbe9", text: "#6f4080", radius: 14, font: KAITI },
      bodyX: 58,
      bodyWidth: 636,
      bodyTop: 152,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 834,
      artY: 338,
      defaultPrefix: "花开有时",
      art: artWisteria,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#b791c4";
        ctx.lineWidth = 2.2;
        roundRect(ctx, 20, 20, WIDTH - 40, HEIGHT - 40, 18);
        ctx.stroke();
        ctx.strokeStyle = "#d9c0e2";
        ctx.lineWidth = 1.2;
        roundRect(ctx, 29, 29, WIDTH - 58, HEIGHT - 58, 13);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(58, 128);
        ctx.lineTo(942, 128);
        ctx.stroke();
        flowerDot(ctx, 44, 556, 6, "#cca1da", "#fff8fd");
        flowerDot(ctx, 64, 556, 5, "#ddbde7", "#fff8fd");
      },
    },
    {
      id: "sunshine",
      name: "元气葵阳",
      tag: "活泼暖橘",
      swatchBg: "#fff4e5",
      swatchAccent: "#d96528",
      dark: false,
      paperTop: "#fffbf3",
      paperBottom: "#ffe9cf",
      ink: "#422a1b",
      accent: "#cf5b20",
      rule: "#e59956",
      muted: "#995c34",
      fourBoxStyle: { outerFrame: false, fill: "#fff7e8", border: "#e08135", guide: "#f3cb9d", text: "#c9531b", radius: 12, font: KAITI },
      bodyX: 58,
      bodyWidth: 636,
      bodyTop: 152,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 834,
      artY: 338,
      defaultPrefix: "元气满满",
      art: artSunshine,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#e28d45";
        ctx.lineWidth = 2.6;
        roundRect(ctx, 20, 20, WIDTH - 40, HEIGHT - 40, 20);
        ctx.stroke();
        ctx.strokeStyle = "#f2be85";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        roundRect(ctx, 30, 30, WIDTH - 60, HEIGHT - 60, 14);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(58, 128);
        ctx.lineTo(942, 128);
        ctx.stroke();
      },
    },
    {
      id: "academy",
      name: "青青校园",
      tag: "典雅学院",
      swatchBg: "#eef3ee",
      swatchAccent: "#244c3c",
      dark: false,
      paperTop: "#fbfaf4",
      paperBottom: "#ecf1ea",
      ink: "#21332b",
      accent: "#244c3c",
      rule: "#5d7d6e",
      muted: "#4d6b5d",
      fourBoxStyle: { outerFrame: true, fill: "#fcfbf6", border: "#244c3c", guide: "#c7d6ce", text: "#244c3c", radius: 2, font: SERIF },
      bodyX: 60,
      bodyWidth: 634,
      bodyTop: 154,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 834,
      artY: 336,
      defaultPrefix: "笃学致远",
      art: artAcademy,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#244c3c";
        ctx.lineWidth = 4;
        ctx.strokeRect(20, 20, WIDTH - 40, HEIGHT - 40);
        ctx.strokeStyle = "#cfa557";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(30, 30, WIDTH - 60, HEIGHT - 60);
        // 四角小金菱
        [[30, 30], [WIDTH - 30, 30], [30, HEIGHT - 30], [WIDTH - 30, HEIGHT - 30]].forEach(function (c) {
          sparkle(ctx, c[0], c[1], 9, "#cfa557");
        });
        ctx.strokeStyle = "#b9c9bf";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(60, 128);
        ctx.lineTo(940, 128);
        ctx.stroke();
      },
    },
    {
      id: "koi",
      name: "锦鲤上岸",
      tag: "毕业励志",
      swatchBg: "#fff3e6",
      swatchAccent: "#c83226",
      dark: false,
      paperTop: "#fffaf2",
      paperBottom: "#fce9d6",
      ink: "#3b211a",
      accent: "#bf2e22",
      rule: "#cc9849",
      muted: "#925734",
      fourBoxStyle: { outerFrame: true, fill: "#fffaf0", border: "#c83828", guide: "#e8be92", text: "#bf2e22", radius: 3, font: SERIF },
      bodyX: 58,
      bodyWidth: 636,
      bodyTop: 152,
      bodyBottom: 492,
      sigX: 694,
      sigY: 538,
      artX: 834,
      artY: 338,
      defaultPrefix: "锦鲤送福",
      art: artKoi,
      paintFrame: function (ctx) {
        ctx.strokeStyle = "#c93828";
        ctx.lineWidth = 2.8;
        ctx.strokeRect(19, 19, WIDTH - 38, HEIGHT - 38);
        ctx.strokeStyle = "#d4a04e";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(28, 28, WIDTH - 56, HEIGHT - 56);
        [[28, 28], [WIDTH - 28, 28], [28, HEIGHT - 28], [WIDTH - 28, HEIGHT - 28]].forEach(function (c) {
          sparkle(ctx, c[0], c[1], 10, "#d4a04e");
        });
        ctx.strokeStyle = "#e3bf8c";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(58, 128);
        ctx.lineTo(942, 128);
        ctx.stroke();
      },
    },
  ];

  function themeOf(id) {
    return THEMES.find(function (t) { return t.id === id; }) || THEMES[0];
  }

  function wrapParagraph(ctx, fontKey, paragraph, width) {
    const chars = Array.from(paragraph);
    if (!chars.length) return [""];
    const lines = [];
    let start = 0;
    while (start < chars.length) {
      let end = start + 1;
      let acc = measureChar(ctx, fontKey, chars[start]);
      while (end < chars.length) {
        const nextW = measureChar(ctx, fontKey, chars[end]);
        if (acc + nextW > width) break;
        acc += nextW;
        end += 1;
      }
      if (end < chars.length) {
        while (end > start + 1 && (NO_LINE_START.test(chars[end]) || NO_LINE_END.test(chars[end - 1]))) {
          end -= 1;
        }
      }
      lines.push(chars.slice(start, end).join(""));
      start = end;
    }
    return lines;
  }

  function fitBody(ctx, rawText, width, maxHeight) {
    const normalized = String(rawText || "").trim();
    const paragraphs = normalized.split(/\r?\n/).map(function (p) {
      const t = p.trim();
      if (!t) return "";
      return /^[\u3000\s]{2}/.test(p) ? p : "\u3000\u3000" + t;
    });
    for (let size = 34; size >= 20; size -= 1) {
      const fontStr = size + "px " + KAITI;
      ctx.font = fontStr;
      const lines = [];
      for (let i = 0; i < paragraphs.length; i++) {
        lines.push.apply(lines, wrapParagraph(ctx, String(size), paragraphs[i], width));
      }
      const lineHeight = Math.round(size * 1.44);
      const totalH = lines.length * lineHeight;
      if (totalH <= maxHeight) {
        return { lines: lines, size: size, lineHeight: lineHeight, totalH: totalH, fits: true };
      }
    }
    return { lines: [], size: 20, lineHeight: 28, totalH: maxHeight + 1, fits: false };
  }

  function buildMetaLine(card, theme) {
    const parts = [];
    if (card.year) parts.push(card.year);
    if (card.school) parts.push(card.school);
    if (card.className) parts.push(card.className);
    const hasNameInBody = card.name && (card.body || "").includes(card.name);
    if (card.name && !hasNameInBody) parts.push("致 " + card.name);

    if (parts.length) {
      if (!card.school && !card.className && card.year && (!card.name || hasNameInBody)) {
        if (theme.id === "sheep") return card.year + "，老师希望你";
        return card.year + " · " + (card.heading || "期末评语");
      }
      return parts.join(" · ");
    }
    if (theme.id === "sheep") return "老师希望你";
    return card.heading || theme.defaultPrefix || "期末评语";
  }

  function draw(canvas, card) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("当前环境无法绘制评语卡");
    const theme = themeOf(card.theme);

    ctx.save();
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);

    // 纸面渐变底
    const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    bg.addColorStop(0, theme.paperTop);
    bg.addColorStop(1, theme.paperBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // 柔和纸面光感叠加
    if (!theme.dark) {
      paintSubtleTexture(ctx);
    }

    // 边框与装饰元素
    theme.paintFrame(ctx, card);

    // 右侧专属矢量插画
    theme.art(ctx, theme.artX, theme.artY, card);

    // 顶栏区域（抬头 + 四字田字格/自定义标题）
    const title = (card.title || "期末寄语").trim();
    const isFourChar = /^[\u4e00-\u9fa5]{4}$/.test(title);
    const meta = buildMetaLine(card, theme);

    let metaMaxW = 540;
    if (isFourChar) {
      const boxStart = drawFourCharGrid(ctx, title, 944, 46, 62, theme.fourBoxStyle.outerFrame ? 0 : 8, theme.fourBoxStyle);
      metaMaxW = boxStart - (theme.id === "sheep" ? 106 : theme.bodyX) - 24;
    } else {
      // 非4字标题：右上优雅徽章或衬线大标题
      ctx.save();
      ctx.font = "700 38px " + SERIF;
      const measured = Math.min(440, ctx.measureText(title).width);
      const pillW = measured + 36;
      const pillX = 944 - pillW;
      ctx.fillStyle = theme.dark ? "rgba(242,203,121,0.14)" : (theme.fourBoxStyle.fill || "#fffaf2");
      ctx.strokeStyle = theme.fourBoxStyle.border || theme.accent;
      ctx.lineWidth = 1.8;
      roundRect(ctx, pillX, 49, pillW, 56, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.fourBoxStyle.text || theme.accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, pillX + pillW / 2, 78, measured + 4);
      ctx.restore();
      metaMaxW = pillX - (theme.id === "sheep" ? 106 : theme.bodyX) - 24;
    }

    // 顶栏左侧抬头
    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.font = "700 28px " + KAITI;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const metaX = theme.id === "sheep" ? 96 : theme.bodyX;
    ctx.fillText(meta, metaX, 78, Math.max(160, metaMaxW));
    ctx.restore();

    // 正文排版
    const availableH = theme.bodyBottom - theme.bodyTop;
    const layout = fitBody(ctx, card.body, theme.bodyWidth, availableH);

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (layout.fits) {
      ctx.fillStyle = theme.ink;
      ctx.font = layout.size + "px " + KAITI;
      const offsetY = theme.bodyTop + Math.max(0, Math.round((availableH - layout.totalH) * 0.36));
      layout.lines.forEach(function (lineText, idx) {
        ctx.fillText(lineText, theme.bodyX, offsetY + idx * layout.lineHeight);
      });
    } else {
      ctx.fillStyle = theme.accent;
      ctx.font = "600 26px " + SANS;
      ctx.fillText("正文超过卡片容纳空间，请略微精简文字。", theme.bodyX, theme.bodyTop + 24);
    }
    ctx.restore();

    // 落款（严格按用户填写，留空不画）
    const sig = (card.signature || "").trim();
    if (sig) {
      ctx.save();
      ctx.fillStyle = theme.muted;
      ctx.font = "600 26px " + KAITI;
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(sig, theme.sigX, theme.sigY, 560);
      ctx.restore();
    }

    ctx.restore();
    return layout;
  }

  /**
   * 渲染 A4 300DPI 拼版打印页（2480 x 3508）
   * @param {HTMLCanvasElement} canvas
   * @param {Array<Object>} cards 当前页的卡片数据（最多 perPage 张）
   * @param {Object} options { perPage: 6|8, cropMarks: true, pageIndex: 0, pageTotal: 1 }
   */
  function drawA4Sheet(canvas, cards, options) {
    const opts = options || {};
    const perPage = opts.perPage === 8 ? 8 : 6;
    const cropMarks = opts.cropMarks !== false;
    const A4W = 2480;
    const A4H = 3508;
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(canvas.width / A4W, 0, 0, canvas.height / A4H, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4W, A4H);

    // 顶部极细说明眉（不干扰裁剪）
    ctx.fillStyle = "#9b8f83";
    ctx.font = "500 32px " + SANS;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("期末评语卡 · 6×10cm A4 打印拼版（沿虚线裁切）", 120, 96);
    ctx.textAlign = "right";
    ctx.fillText("第 " + ((opts.pageIndex || 0) + 1) + " / " + (opts.pageTotal || 1) + " 页", A4W - 120, 96);

    const cols = 2;
    const rows = perPage === 8 ? 4 : 3;
    // 真实 10x6cm @300dpi 约为 1181 x 709px，2列排在 2480px 上留足边与中缝
    const cardW = perPage === 8 ? 1080 : 1100;
    const cardH = Math.round(cardW * 0.6);
    const gapX = perPage === 8 ? 80 : 68;
    const gapY = perPage === 8 ? 104 : 180;
    const gridW = cols * cardW + (cols - 1) * gapX;
    const gridH = rows * cardH + (rows - 1) * gapY;
    const startX = Math.round((A4W - gridW) / 2);
    const startY = Math.round((A4H - gridH) / 2) + 32;

    const tmp = document.createElement("canvas");
    tmp.width = 1181;
    tmp.height = 709;

    cards.slice(0, perPage).forEach(function (cardData, idx) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      draw(tmp, cardData);
      ctx.drawImage(tmp, x, y, cardW, cardH);

      if (cropMarks) {
        ctx.save();
        ctx.strokeStyle = "#cfc7be";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.strokeRect(x, y, cardW, cardH);
        ctx.setLineDash([]);
        // 四角裁切十字标
        ctx.strokeStyle = "#9c9186";
        ctx.lineWidth = 2.2;
        const m = 24;
        const corners = [
          [x, y, -1, -1],
          [x + cardW, y, 1, -1],
          [x, y + cardH, -1, 1],
          [x + cardW, y + cardH, 1, 1],
        ];
        corners.forEach(function (c) {
          ctx.beginPath();
          ctx.moveTo(c[0] + c[2] * 8, c[1]);
          ctx.lineTo(c[0] + c[2] * (8 + m), c[1]);
          ctx.moveTo(c[0], c[1] + c[3] * 8);
          ctx.lineTo(c[0], c[1] + c[3] * (8 + m));
          ctx.stroke();
        });
        ctx.restore();
      }
    });

    tmp.width = 0;
    tmp.height = 0;
    ctx.restore();
  }

  window.CommentCard = {
    THEMES: THEMES,
    themeOf: themeOf,
    draw: draw,
    drawA4Sheet: drawA4Sheet,
  };
}());
