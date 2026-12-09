// ============================================================================
// KINTSUGI — Pixel-Exact Living Obsidian Replica Layer (Canvas2D High-DPI)
// Renders:
// 1. Recessed Obsidian Spine Channel + Glowing 24K Gold Spine + 90° Status Bar Bend
// 2. Curved Molten Gold Merge from Active Explorer File Row -> Gold Spine
// 3. Elevated 3D Rounded Obsidian Scope Card + Luminous 2px Left Gold Clamp
// 4. Cursor-Line Incandescent Spine Flare -> Molten Feed -> Right-Side Branching 24K Veins
// 5. Error-Line Cinnabar Seismic Spine Flare -> Red Lead -> Branching Volcanic Fractures
// ============================================================================

interface BranchSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly width: number;
  readonly depth: number;
  readonly maxDepth: number;
}

interface ErrorTarget {
  readonly y: number;
  readonly rightX: number;
}

interface ScopeBox {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates organic branching ceramic Kintsugi veins radiating from `(originX, originY)`
 * outward across the right obsidian canvas (matching the reference artwork topology).
 */
function buildKintsugiVeins(
  originX: number,
  originY: number,
  boundsTop: number,
  boundsBottom: number,
  boundsRight: number,
  seed: number
): BranchSegment[] {
  const segs: BranchSegment[] = [];
  const maxDepth = 6;

  function grow(
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    depth: number,
    s: number
  ): void {
    if (depth <= 0 || len < 14) return;
    if (x > boundsRight + 10 || y < boundsTop - 10 || y > boundsBottom + 10) return;

    const nx = x + Math.cos(angle) * len;
    const ny = y + Math.sin(angle) * len;
    segs.push({ x1: x, y1: y, x2: nx, y2: ny, width, depth, maxDepth });

    const jitter = (seededRand(s + depth * 3.7) - 0.5) * 0.42;
    grow(nx, ny, angle + jitter, len * 0.84, width * 0.74, depth - 1, s + 2.13);

    if (depth >= 2 && seededRand(s + depth * 6.1) > 0.25) {
      const forkSign = seededRand(s + depth * 9.3) > 0.5 ? 1 : -1;
      const forkAngle = angle + forkSign * (0.45 + seededRand(s + depth) * 0.48);
      grow(nx, ny, forkAngle, len * 0.76, width * 0.62, depth - 1, s + 5.71);
    }
  }

  // Upper-right dramatic vein reaching toward top-right corner
  grow(originX, originY, -0.78, 76, 1.9, maxDepth, seed + 1.1);
  // Mid-right sweeping horizontal vein
  grow(originX, originY, 0.14, 72, 1.75, maxDepth - 1, seed + 7.4);
  // Lower-right descending hairline vein reaching toward bottom-right corner
  grow(originX, originY, 0.92, 68, 1.5, maxDepth - 1, seed + 13.9);

  return segs;
}

/**
 * Generates sharp jagged crimson-cinnabar volcanic error fracture veins
 * shooting rightward from an active `.squiggly-error` token.
 */
function buildCinnabarFracture(
  originX: number,
  originY: number,
  boundsRight: number,
  seed: number
): BranchSegment[] {
  const segs: BranchSegment[] = [];
  const maxDepth = 4;

  function grow(
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    depth: number,
    s: number
  ): void {
    if (depth <= 0 || len < 12 || x > boundsRight - 8) return;
    const nx = x + Math.cos(angle) * len;
    const ny = y + Math.sin(angle) * len;
    segs.push({ x1: x, y1: y, x2: nx, y2: ny, width, depth, maxDepth });

    const jitter = (seededRand(s + depth * 4.3) - 0.5) * 0.55;
    grow(nx, ny, angle + jitter, len * 0.78, width * 0.72, depth - 1, s + 3.1);

    if (depth >= 2 && seededRand(s + depth * 8.1) > 0.35) {
      const sign = seededRand(s + depth * 2.7) > 0.5 ? 1 : -1;
      grow(nx, ny, angle + sign * 0.58, len * 0.64, width * 0.58, depth - 1, s + 6.9);
    }
  }

  grow(originX, originY, -0.06, 52, 1.65, maxDepth, seed + 2.3);
  grow(originX + 18, originY - 2, 0.42, 42, 1.2, maxDepth - 1, seed + 9.7);
  return segs;
}

export class KintsugiReplicaLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);

  private smoothCursorY = window.innerHeight * 0.46;
  private smoothCursorX = window.innerWidth * 0.56;
  private smoothRowY: number | null = null;
  private smoothScopeTop = 0;
  private smoothScopeBottom = 0;
  private hasScope = false;

  private lastDomPoll = 0;
  private cached: {
    spineX: number;
    topY: number;
    bottomY: number;
    edLeft: number;
    edRight: number;
    edTop: number;
    sbLeft: number;
    sbWidth: number;
    activeRowY: number | null;
    cursorX: number | null;
    cursorY: number | null;
    scopeBox: ScopeBox | null;
    errors: ErrorTarget[];
  } | null = null;

  private cachedVeinSeed = -1;
  private cachedVeins: BranchSegment[] = [];

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'kintsugi-replica-canvas';
    this.canvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.resize();
  }

  public resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private pollDom(nowMs: number): void {
    if (nowMs - this.lastDomPoll < 90 && this.cached) return;
    this.lastDomPoll = nowMs;

    const editor = document.querySelector('.part.editor') as HTMLElement | null;
    const sidebar = document.querySelector('.part.sidebar') as HTMLElement | null;
    const statusbar = document.querySelector('.part.statusbar') as HTMLElement | null;

    if (!editor) {
      this.cached = null;
      return;
    }

    const edRect = editor.getBoundingClientRect();
    const sbRect = sidebar ? sidebar.getBoundingClientRect() : null;
    const stRect = statusbar ? statusbar.getBoundingClientRect() : null;

    // Locate the vertical Gold Spine right along the Sidebar <-> Editor divider
    let spineX = edRect.left;
    if (sbRect && sbRect.width > 20 && sbRect.right <= edRect.left + 12) {
      spineX = (sbRect.right + edRect.left) * 0.5;
    }

    const topY = edRect.top + 36; // below tab bar
    const bottomY = stRect ? stRect.top : edRect.bottom;

    // Active file row in Explorer sidebar
    let activeRowY: number | null = null;
    if (sidebar && sbRect && sbRect.width > 30) {
      const sel = sidebar.querySelector(
        '.explorer-folders-view .monaco-list-row.selected, .explorer-folders-view .monaco-list-row.focused, .monaco-list-row.selected'
      ) as HTMLElement | null;
      if (sel) {
        const r = sel.getBoundingClientRect();
        if (r.height > 4 && r.top >= edRect.top && r.bottom <= bottomY) {
          activeRowY = r.top + r.height * 0.5;
        }
      }
    }

    // Active cursor in Monaco editor
    let cursorX: number | null = null;
    let cursorY: number | null = null;
    const cursorEl = editor.querySelector('.cursors-layer .cursor') as HTMLElement | null;
    if (cursorEl) {
      const cr = cursorEl.getBoundingClientRect();
      if (cr.height > 2 && cr.top >= topY - 4 && cr.bottom <= bottomY + 4) {
        cursorX = cr.left;
        cursorY = cr.top + cr.height * 0.5;
      }
    }

    // Detect the exact elevated scope bounds from GoldSpineController's border markers
    let scopeTop: number | null = null;
    let scopeBottom: number | null = null;
    const viewOverlays = editor.querySelector('.view-overlays');
    if (viewOverlays) {
      const overlayRects = viewOverlays.querySelectorAll('div');
      for (let i = 0; i < overlayRects.length; i++) {
        const el = overlayRects[i] as HTMLElement;
        const st = el.style;
        if (!st.borderColor && !st.backgroundColor) continue;
        const bc = st.borderColor;
        const bw = st.borderWidth;
        if (bc.includes('232, 190, 99') || bc.includes('246, 196, 83')) {
          const r = el.getBoundingClientRect();
          if (r.height < 4 || r.bottom < topY || r.top > bottomY) continue;
          if (bw.startsWith('1px 0px 0px') || scopeTop === null || r.top < scopeTop) {
            scopeTop = Math.min(scopeTop ?? r.top, r.top);
          }
          if (bw.includes('0px 1px') || scopeBottom === null || r.bottom > scopeBottom) {
            scopeBottom = Math.max(scopeBottom ?? r.bottom, r.bottom);
          }
        }
      }
    }

    // Determine editor inner code bounds for the floating 3D Obsidian Card
    const marginEl = editor.querySelector('.margin') as HTMLElement | null;
    const marginRight = marginEl ? marginEl.getBoundingClientRect().right : edRect.left + 54;
    const cardLeft = Math.max(edRect.left + 8, marginRight - 36);
    const cardRight = edRect.right - 22;

    let scopeBox: ScopeBox | null = null;
    if (scopeTop !== null && scopeBottom !== null && scopeBottom - scopeTop >= 28) {
      scopeBox = {
        top: Math.max(topY + 4, scopeTop - 3),
        bottom: Math.min(bottomY - 8, scopeBottom + 3),
        left: cardLeft,
        right: cardRight,
      };
    } else if (cursorY !== null) {
      // Graceful fallback halo box around the active cursor block
      scopeBox = {
        top: Math.max(topY + 8, cursorY - 56),
        bottom: Math.min(bottomY - 10, cursorY + 56),
        left: cardLeft,
        right: cardRight,
      };
    }

    // Collect visible `.squiggly-error` markers for live Cinnabar Seismic Fractures
    const errors: ErrorTarget[] = [];
    const seenErrY: number[] = [];
    const squiggles = editor.querySelectorAll('.squiggly-error');
    for (let i = 0; i < squiggles.length && errors.length < 4; i++) {
      const r = (squiggles[i] as HTMLElement).getBoundingClientRect();
      if (r.width <= 0 || r.top < topY || r.bottom > bottomY) continue;
      const ey = r.top + r.height * 0.5;
      if (seenErrY.some((y) => Math.abs(y - ey) < 14)) continue;
      seenErrY.push(ey);
      errors.push({ y: ey, rightX: r.right });
    }

    this.cached = {
      spineX,
      topY,
      bottomY,
      edLeft: edRect.left,
      edRight: edRect.right,
      edTop: edRect.top,
      sbLeft: sbRect ? sbRect.left : 0,
      sbWidth: sbRect ? sbRect.width : 0,
      activeRowY,
      cursorX,
      cursorY,
      scopeBox,
      errors,
    };
  }

  private drawFlareNode(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    coreColor: string,
    midColor: string,
    outerColor: string
  ): void {
    const g = ctx.createRadialGradient(x, y, 0.5, x, y, radius);
    g.addColorStop(0, coreColor);
    g.addColorStop(0.28, midColor);
    g.addColorStop(1, outerColor);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  public render(nowMs: number, mouseX: number, mouseY: number, typingHeat: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    this.pollDom(nowMs);
    ctx.clearRect(0, 0, this.width, this.height);
    if (!this.cached) return;

    const {
      spineX,
      topY,
      bottomY,
      edRight,
      sbLeft,
      sbWidth,
      activeRowY,
      cursorX,
      cursorY,
      scopeBox,
      errors,
    } = this.cached;

    const boost = 1 + typingHeat * 0.35;
    const pulse = 0.88 + Math.sin(nowMs * 0.0028) * 0.12;

    if (cursorY !== null) {
      this.smoothCursorY += (cursorY - this.smoothCursorY) * 0.18;
    }
    if (cursorX !== null) {
      this.smoothCursorX += (cursorX - this.smoothCursorX) * 0.18;
    }
    if (activeRowY !== null) {
      this.smoothRowY =
        this.smoothRowY === null ? activeRowY : this.smoothRowY + (activeRowY - this.smoothRowY) * 0.2;
    } else {
      this.smoothRowY = null;
    }

    // -----------------------------------------------------------------------
    // 1. FLOATING 3D ELEVATED OBSIDIAN GLASS CARD (Active Function Scope)
    // -----------------------------------------------------------------------
    if (scopeBox) {
      if (!this.hasScope) {
        this.smoothScopeTop = scopeBox.top;
        this.smoothScopeBottom = scopeBox.bottom;
        this.hasScope = true;
      } else {
        this.smoothScopeTop += (scopeBox.top - this.smoothScopeTop) * 0.22;
        this.smoothScopeBottom += (scopeBox.bottom - this.smoothScopeBottom) * 0.22;
      }

      const cardH = Math.max(26, this.smoothScopeBottom - this.smoothScopeTop);
      const cardW = Math.max(120, scopeBox.right - scopeBox.left);

      ctx.save();
      // Subtle 3D obsidian elevation rim + glass sheen
      this.drawRoundedRect(ctx, scopeBox.left, this.smoothScopeTop, cardW, cardH, 8);
      const rimGrad = ctx.createLinearGradient(
        scopeBox.left,
        this.smoothScopeTop,
        scopeBox.right,
        this.smoothScopeBottom
      );
      rimGrad.addColorStop(0, 'rgba(246, 196, 83, 0.38)');
      rimGrad.addColorStop(0.35, 'rgba(210, 218, 232, 0.16)');
      rimGrad.addColorStop(1, 'rgba(232, 190, 99, 0.14)');
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 1;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.stroke();

      // Luminous 2px 24K Gold Vertical Clamp along left border of the 3D card
      const clampGrad = ctx.createLinearGradient(
        scopeBox.left,
        this.smoothScopeTop,
        scopeBox.left,
        this.smoothScopeBottom
      );
      clampGrad.addColorStop(0, 'rgba(232, 190, 99, 0.25)');
      clampGrad.addColorStop(0.5, 'rgba(255, 224, 130, 0.95)');
      clampGrad.addColorStop(1, 'rgba(232, 190, 99, 0.25)');
      ctx.shadowColor = 'rgba(246, 196, 83, 0.7)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = clampGrad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(scopeBox.left + 0.5, this.smoothScopeTop + 6);
      ctx.lineTo(scopeBox.left + 0.5, this.smoothScopeBottom - 6);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 2. SURGICAL FOCUS RAIL (Quiet full-height rail + bright illuminated Focus Window)
    // -----------------------------------------------------------------------
    const cornerR = 14;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Ultra-calm 1.1px ambient rail so peripheral vision stays noise-free
    ctx.strokeStyle = 'rgba(232, 190, 99, 0.16)';
    ctx.lineWidth = 1.1;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(spineX, topY - 10);
    ctx.lineTo(spineX, bottomY - cornerR);
    ctx.quadraticCurveTo(spineX, bottomY, spineX + cornerR, bottomY);
    ctx.lineTo(edRight - 14, bottomY);
    ctx.stroke();

    // Illuminated razor-sharp 2px Focus Bracket directly aligned to active scope/cursor band
    if (this.hasScope && this.smoothScopeBottom > this.smoothScopeTop) {
      const fTop = Math.max(topY, this.smoothScopeTop);
      const fBot = Math.min(bottomY - cornerR, this.smoothScopeBottom);
      if (fBot > fTop + 4) {
        const focusGrad = ctx.createLinearGradient(spineX, fTop, spineX, fBot);
        focusGrad.addColorStop(0, 'rgba(232, 190, 99, 0.35)');
        focusGrad.addColorStop(0.5, `rgba(255, 224, 130, ${Math.min(0.95, 0.85 * boost)})`);
        focusGrad.addColorStop(1, 'rgba(232, 190, 99, 0.35)');

        ctx.strokeStyle = focusGrad;
        ctx.lineWidth = 2.0;
        ctx.shadowColor = 'rgba(246, 196, 83, 0.52)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(spineX, fTop);
        ctx.lineTo(spineX, fBot);
        ctx.stroke();

        // Precision architectural top & bottom focus caliper ticks
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(246, 196, 83, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(spineX, fTop);
        ctx.lineTo(spineX + 6, fTop);
        ctx.moveTo(spineX, fBot);
        ctx.lineTo(spineX + 6, fBot);
        ctx.stroke();
      }
    }

    // -----------------------------------------------------------------------
    // 3. CURVED MOLTEN GOLD FEED: ACTIVE EXPLORER FILE -> GOLD SPINE
    // -----------------------------------------------------------------------
    if (this.smoothRowY !== null && sbWidth > 40) {
      const ry = this.smoothRowY;
      const startX = sbLeft + 6;
      const feedGrad = ctx.createLinearGradient(startX, ry, spineX, ry);
      feedGrad.addColorStop(0, 'rgba(246, 196, 83, 0.10)');
      feedGrad.addColorStop(0.65, 'rgba(246, 196, 83, 0.58)');
      feedGrad.addColorStop(1, 'rgba(255, 246, 214, 0.96)');

      ctx.strokeStyle = feedGrad;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = 'rgba(246, 196, 83, 0.85)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(startX + 40, ry);
      ctx.lineTo(spineX - 16, ry);
      ctx.quadraticCurveTo(spineX, ry, spineX, ry - 16);
      ctx.moveTo(spineX - 16, ry);
      ctx.quadraticCurveTo(spineX, ry, spineX, ry + 16);
      ctx.stroke();

      this.drawFlareNode(
        ctx,
        spineX,
        ry,
        16,
        'rgba(255, 250, 228, 0.95)',
        'rgba(246, 196, 83, 0.55)',
        'rgba(232, 190, 99, 0)'
      );
    }

    // -----------------------------------------------------------------------
    // 4. MOLTEN LINE-18 INJECTION + RIGHT-SIDE BRANCHING 24K KINTSUGI VEINS
    // -----------------------------------------------------------------------
    if (cursorY !== null && this.smoothCursorY > topY && this.smoothCursorY < bottomY) {
      const cy = this.smoothCursorY;
      const veinOriginX = Math.min(edRight - 180, Math.max(this.smoothCursorX + 42, spineX + 320));

      // Tight, surgical focus node on vertical rail at cursor Y (zero visual glare)
      this.drawFlareNode(
        ctx,
        spineX,
        cy,
        12 * pulse,
        'rgba(255, 250, 228, 0.95)',
        'rgba(246, 196, 83, 0.55)',
        'rgba(232, 190, 99, 0)'
      );

      // Subtle precision focus thread into gutter (dims gently while actively typing)
      const flowCalm = Math.max(0.45, 1 - typingHeat * 0.45);
      const leadGrad = ctx.createLinearGradient(spineX, cy, spineX + 46, cy);
      leadGrad.addColorStop(0, `rgba(255, 244, 206, ${(0.82 * flowCalm).toFixed(2)})`);
      leadGrad.addColorStop(0.55, `rgba(246, 196, 83, ${(0.45 * flowCalm).toFixed(2)})`);
      leadGrad.addColorStop(1, 'rgba(232, 190, 99, 0)');
      ctx.strokeStyle = leadGrad;
      ctx.lineWidth = 1.25;
      ctx.shadowColor = 'rgba(246, 196, 83, 0.5)';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.moveTo(spineX, cy);
      ctx.lineTo(spineX + 46, cy);
      ctx.stroke();

      // Molten weld bridge from right of cursor -> branching Kintsugi core node
      const bridgeStart = Math.min(veinOriginX - 36, Math.max(this.smoothCursorX + 12, spineX + 180));
      const bridgeGrad = ctx.createLinearGradient(bridgeStart, cy, veinOriginX, cy);
      bridgeGrad.addColorStop(0, 'rgba(246, 196, 83, 0.05)');
      bridgeGrad.addColorStop(0.6, 'rgba(246, 196, 83, 0.68)');
      bridgeGrad.addColorStop(1, 'rgba(255, 248, 224, 0.98)');
      ctx.strokeStyle = bridgeGrad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bridgeStart, cy);
      ctx.lineTo(veinOriginX, cy);
      ctx.stroke();

      this.drawFlareNode(
        ctx,
        veinOriginX,
        cy,
        20 * pulse,
        'rgba(255, 252, 236, 0.96)',
        'rgba(246, 196, 83, 0.62)',
        'rgba(232, 190, 99, 0)'
      );

      // Recompute branching Kintsugi veins when cursor moves to a new zone
      const seedBucket = Math.floor(cy / 36) * 13 + Math.floor(veinOriginX / 80);
      if (seedBucket !== this.cachedVeinSeed) {
        this.cachedVeinSeed = seedBucket;
        this.cachedVeins = buildKintsugiVeins(
          veinOriginX,
          cy,
          topY,
          bottomY,
          edRight,
          seedBucket + 19
        );
      }

      // Draw organic branching 24K liquid-gold Kintsugi ceramic veins
      ctx.shadowColor = 'rgba(246, 196, 83, 0.65)';
      ctx.shadowBlur = 6;
      for (const seg of this.cachedVeins) {
        const mx = (seg.x1 + seg.x2) * 0.5;
        const my = (seg.y1 + seg.y2) * 0.5;
        const mouseDist = Math.hypot(mx - mouseX, my - mouseY);
        const specular = Math.max(0, 1 - mouseDist / 260);
        const depthFrac = seg.depth / seg.maxDepth;
        const alpha = Math.min(0.95, (0.26 + depthFrac * 0.52 + specular * 0.35) * boost);

        ctx.strokeStyle =
          depthFrac > 0.72 || specular > 0.55
            ? `rgba(255, 236, 168, ${alpha.toFixed(3)})`
            : `rgba(232, 190, 99, ${alpha.toFixed(3)})`;
        ctx.lineWidth = seg.width;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }

    // -----------------------------------------------------------------------
    // 5. SURGICAL CINNABAR ERROR MARKERS (Clean, zero-glare peripheral telemetry)
    // -----------------------------------------------------------------------
    for (let i = 0; i < errors.length; i++) {
      const err = errors[i];

      // Tight, focused cinnabar marker on vertical rail (no loud starburst flare)
      this.drawFlareNode(
        ctx,
        spineX,
        err.y,
        10,
        'rgba(255, 196, 188, 0.92)',
        'rgba(242, 95, 76, 0.65)',
        'rgba(242, 95, 76, 0)'
      );

      // Razor-thin crimson pointer tick
      const redLead = ctx.createLinearGradient(spineX, err.y, spineX + 40, err.y);
      redLead.addColorStop(0, 'rgba(242, 95, 76, 0.85)');
      redLead.addColorStop(1, 'rgba(242, 95, 76, 0)');
      ctx.strokeStyle = redLead;
      ctx.lineWidth = 1.25;
      ctx.shadowColor = 'rgba(242, 95, 76, 0.5)';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.moveTo(spineX, err.y);
      ctx.lineTo(spineX + 40, err.y);
      ctx.stroke();

      // Branching jagged crimson volcanic fracture shooting right from the error token
      const errOriginX = Math.min(edRight - 140, err.rightX + 12);
      const errVeins = buildCinnabarFracture(errOriginX, err.y, edRight, i * 29 + Math.floor(err.y / 18));
      for (const seg of errVeins) {
        const df = seg.depth / seg.maxDepth;
        ctx.strokeStyle =
          df > 0.7
            ? `rgba(255, 152, 136, ${(0.88 * df).toFixed(3)})`
            : `rgba(242, 95, 76, ${(0.72 * df).toFixed(3)})`;
        ctx.lineWidth = seg.width;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
