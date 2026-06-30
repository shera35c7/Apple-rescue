class Snake {
  constructor() {
    this.segments = [];
    this.reset();
    this.frustration = 0;
    this.angerMode = false;
    this.angerTimer = 0;
    this.blinkTimer = 0;
    this.tongueTimer = 0;
    this.tongueOut = false;
    this.eyeRedness = 0;
    this.angerJitterTimer = 0;
    this.angerJitterAngle = 0;
    this.angerJitterStrength = 0;
    this.speed = 135;
    this.baseSpeed = 135;
    this.target = null;
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.wanderTimer = 0;
    this.wiggleOffset = 0;
  }

  reset() {
    const cx = canvas.width / 2 + 100;
    const cy = canvas.height / 2;
    this.segments = [{ x: cx, y: cy }];
    for (let i = 1; i < 12; i++) this.segments.push({ x: cx - i * 30, y: cy });
    this.vx = 1;
    this.vy = 0;
    this.angle = 0;
  }

  get head() {
    return this.segments[0];
  }

  get length() {
    return this.segments.length;
  }

  addFrustration(amt) {
    this.frustration = Math.min(100, this.frustration + amt);
    this.eyeRedness = this.frustration / 100;
  }

  eatApple() {
    this.frustration = Math.max(0, this.frustration - 15);
    this.eyeRedness = this.frustration / 100;
    const last = this.segments[this.segments.length - 1];
    this.segments.push({ ...last });
  }

  tryTriggerAnger() {
    const chance = Math.min(0.9, this.frustration * 0.012 + 0.04);
    if (Math.random() < chance) this.triggerAnger();
  }

  triggerAnger() {
    if (this.angerMode) return;
    this.angerMode = true;
    this.angerTimer = 4000 + Math.random() * 3000;
    Audio.play('angry');
    Audio.play('hiss');
    addShake(12);
    Audio.startMusic(true);
    this.angerJitterTimer = 0;
  }

  calmDown() {
    this.angerMode = false;
    this.frustration = Math.max(0, this.frustration - 25);
    this.eyeRedness = this.frustration / 100;
    Audio.startMusic(false);
    addShake(4);
  }

  update(dt, player, apples, obstacles) {
    this.wanderTimer -= dt;
    this.wiggleOffset += dt * 0.003;
    this.blinkTimer -= dt;
    this.tongueTimer -= dt;
    if (this.tongueTimer <= 0) {
      this.tongueOut = !this.tongueOut;
      this.tongueTimer = this.tongueOut ? 400 : 2000;
    }

    if (this.angerMode) {
      this.angerTimer -= dt;
      if (this.angerTimer <= 0) {
        this.calmDown();
      } else {
        this.angerJitterTimer -= dt;
        if (this.angerJitterTimer <= 0) {
          this.angerJitterTimer = 120 + Math.random() * 180;
          this.angerJitterAngle = Math.random() * Math.PI * 2;
          this.angerJitterStrength = 40 + Math.random() * 80;
        }

        const jitterX = Math.cos(this.angerJitterAngle) * this.angerJitterStrength;
        const jitterY = Math.sin(this.angerJitterAngle) * this.angerJitterStrength;
        const targetX = player.x + jitterX + (Math.random() - 0.5) * 30;
        const targetY = player.y + jitterY + (Math.random() - 0.5) * 30;
        this.target = { x: targetX, y: targetY };
        this.moveToward(this.target.x, this.target.y, dt, obstacles, 1.6 + Math.random() * 0.4);
        if (Math.random() < 0.25) this.angle += (Math.random() - 0.5) * 0.7;
      }
    } else {
      let nearest = null;
      let nd = Infinity;
      apples.forEach((a) => {
        const d = Math.hypot(a.x - this.head.x, a.y - this.head.y);
        if (d < nd) {
          nd = d;
          nearest = a;
        }
      });

      if (nearest) {
        this.moveToward(nearest.x, nearest.y, dt, obstacles, 1.0);
        if (this.frustration > 40 && Math.random() < 0.001) this.glanceAt(player.x, player.y);
      } else {
        this.wander(dt, obstacles);
      }
    }

    const spd = this.angerMode ? Math.min(280, this.speed * 1.8) : this.baseSpeed;
    const dx = Math.cos(this.angle) * spd * dt / 1000;
    const dy = Math.sin(this.angle) * spd * dt / 1000;
    const newHead = {
      x: Math.max(20, Math.min(canvas.width - 20, this.head.x + dx)),
      y: Math.max(20, Math.min(canvas.height - 20, this.head.y + dy)),
    };

    let blocked = false;
    obstacles.forEach((o) => {
      if (o.collidesWith(newHead.x, newHead.y, 16)) blocked = true;
    });

    if (!blocked) {
      this.segments.unshift(newHead);
      this.segments.pop();
    } else {
      this.wanderAngle += 0.3;
      this.angle = this.wanderAngle;
    }
  }

  moveToward(tx, ty, dt, obstacles, speedMult) {
    const dx = tx - this.head.x;
    const dy = ty - this.head.y;
    const targetAngle = Math.atan2(dy, dx);
    let diff = targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = 0.15 * speedMult;
    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnRate);
  }

  wander(dt, obstacles) {
    if (this.wanderTimer <= 0) {
      this.wanderAngle += (Math.random() - 0.5) * 1.5;
      this.wanderTimer = 800 + Math.random() * 1000;
    }
    this.moveToward(
      this.head.x + Math.cos(this.wanderAngle) * 100,
      this.head.y + Math.sin(this.wanderAngle) * 100,
      dt,
      obstacles,
      1.0
    );
  }

  glanceAt(px, py) {}

  draw(ctx) {
    if (this.segments.length < 2) return;
    const seg = this.segments;

    for (let i = seg.length - 1; i > 0; i--) {
      const r = 10;
      const wiggle = Math.sin(this.wiggleOffset + i * 0.45) * 1.1;
      const dx = seg[i - 1].x - seg[i].x;
      const dy = seg[i - 1].y - seg[i].y;
      const perp = { x: -dy, y: dx };
      const plen = Math.hypot(perp.x, perp.y) || 1;
      const px = seg[i].x + (perp.x / plen) * wiggle;
      const py = seg[i].y + (perp.y / plen) * wiggle;

      const bodyColor = this.angerMode ? 'rgb(180,90,20)' : 'rgb(60,160,20)';
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    const h = seg[0];
    const headR = 15;
    const angerPulse = this.angerMode ? Math.sin(Date.now() * 0.01) * 2 : 0;
    const red = this.angerMode ? Math.floor(220 + 35 * Math.sin(Date.now() * 0.005)) : Math.floor(60 + this.eyeRedness * 80);
    const green = this.angerMode ? 30 : Math.floor(160 - this.eyeRedness * 60);
    ctx.fillStyle = `rgb(${red},${green},20)`;
    ctx.beginPath();
    ctx.arc(h.x, h.y, headR + angerPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const eyeAngle = this.angle;
    const eLeft = { x: h.x + Math.cos(eyeAngle - 0.8) * 9, y: h.y + Math.sin(eyeAngle - 0.8) * 9 };
    const eRight = { x: h.x + Math.cos(eyeAngle + 0.8) * 9, y: h.y + Math.sin(eyeAngle + 0.8) * 9 };
    const blink = this.blinkTimer > 0 && this.blinkTimer < 150;
    if (blink && this.blinkTimer < 0) this.blinkTimer = 3000 + Math.random() * 3000;

    [eLeft, eRight].forEach((e) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
      ctx.fill();
      if (!blink) {
        const eyeR = this.angerMode ? '#ff2222' : this.eyeRedness > 0.5 ? `rgb(${Math.floor(150 + this.eyeRedness * 100)},${Math.floor(50 - this.eyeRedness * 30)},20)` : '#111';
        ctx.fillStyle = eyeR;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(this.angle) * 1.5, e.y + Math.sin(this.angle) * 1.5, 3, 0, Math.PI * 2);
        ctx.fill();
        if (this.angerMode) {
          ctx.strokeStyle = 'rgba(255,0,0,0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x - 4, e.y);
        ctx.lineTo(e.x + 4, e.y);
        ctx.stroke();
      }
    });

    if (this.tongueOut) {
      const tbase = { x: h.x + Math.cos(this.angle) * headR, y: h.y + Math.sin(this.angle) * headR };
      ctx.strokeStyle = '#ff6688';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tbase.x, tbase.y);
      const tlen = 12;
      ctx.lineTo(tbase.x + Math.cos(this.angle) * tlen, tbase.y + Math.sin(this.angle) * tlen);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tbase.x + Math.cos(this.angle) * tlen, tbase.y + Math.sin(this.angle) * tlen);
      ctx.lineTo(tbase.x + Math.cos(this.angle + 0.4) * (tlen + 5), tbase.y + Math.sin(this.angle + 0.4) * (tlen + 5));
      ctx.moveTo(tbase.x + Math.cos(this.angle) * tlen, tbase.y + Math.sin(this.angle) * tlen);
      ctx.lineTo(tbase.x + Math.cos(this.angle - 0.4) * (tlen + 5), tbase.y + Math.sin(this.angle - 0.4) * (tlen + 5));
      ctx.stroke();
    }

    if (this.angerMode) {
      ctx.strokeStyle = `rgba(255,0,0,${0.3 + 0.3 * Math.sin(Date.now() * 0.005)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, headR + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  collidesWith(x, y, r) {
    return this.segments.some((s) => Math.hypot(s.x - x, s.y - y) < r + 16);
  }
}

window.Snake = Snake;
