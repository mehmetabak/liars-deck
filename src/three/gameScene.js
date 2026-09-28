import * as THREE from 'three';

export class GameScene {
  constructor(containerElement) {
    this.container = containerElement;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.revolvers = []; // 4 personal revolvers, 1 for each seat
    this.activeShooterSeat = 0;
    this.tableCards = []; // Cards placed in center
    this.smokeParticles = [];
    this.sparkParticles = [];
    this.muzzleFlashLight = null;
    this.isRussianRouletteMode = false;
    this.animating = true;

    // Player seat 3D angles around the table (4 seats: South (Player), West, North, East)
    this.seatPositions = [
      new THREE.Vector3(0, 0.4, 2.8),    // Seat 0: You (South)
      new THREE.Vector3(-3.0, 0.4, 0),   // Seat 1: Left (West)
      new THREE.Vector3(0, 0.4, -2.8),   // Seat 2: Top (North)
      new THREE.Vector3(3.0, 0.4, 0),    // Seat 3: Right (East)
    ];

    this.seatAngles = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
    this.localSeatIndex = 0;

    this.init();
  }

  setLocalSeat(seatIndex) {
    this.localSeatIndex = Number(seatIndex) || 0;
    this.updateFeltRotation();
  }

  updateFeltRotation() {
    if (this.feltMesh) {
      // Math.PI / 2 base orientation aligns canvas with screen coordinates (horizontal typography),
      // plus localSeatIndex offset ensures player's own seat is always South (+Z, in front of camera)
      this.feltMesh.rotation.y = Math.PI / 2 + this.localSeatIndex * (Math.PI / 2);
    }
  }

  getVisualSeatIndex(actualSeatIndex) {
    const actual = Number(actualSeatIndex) || 0;
    const local = Number(this.localSeatIndex) || 0;
    return (actual - local + 4) % 4;
  }

  get revolver() {
    return this.revolvers[this.activeShooterSeat]?.group;
  }
  get cylinderMesh() {
    return this.revolvers[this.activeShooterSeat]?.cylinderMesh;
  }
  get hammerMesh() {
    return this.revolvers[this.activeShooterSeat]?.hammerMesh;
  }

  init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    // 1. Scene & Fog (subtle ambient depth)
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a100d, 0.005);

    // 2. Camera (Elevated angle to fully frame the poker table above bottom UI)
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.45, 60);
    this.camera.position.set(0, 7.2, 4.4);
    this.camera.lookAt(0, 0.15, -0.75);

    // 3. Renderer — no alpha so WebGL owns its background (prevents CSS compositing flicker)
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.isMobile(), alpha: false });
    this.renderer.setClearColor(0x0a100d, 1); // Match scene fog/bg: deep forest dark
    this.renderer.setSize(width, height);
    // Mobile: cap pixel ratio at 1.0 to prevent GPU overload & flickering
    const maxPR = this.isMobile() ? 1.0 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPR));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.container.appendChild(this.renderer.domElement);

    // 4. Lighting
    this.setupLighting();

    // 5. Table & Environment
    this.createPokerTable();
    this.createAmbientDust();

    // 6. 4 3D Personal Revolvers on Players' Desks
    this.createAllRevolvers();

    // 7. Event Listeners
    window.addEventListener('resize', this.onWindowResize.bind(this));

    // 8. Start Render Loop — store bound ref once to avoid new fn on every frame
    this._animateBound = this.animate.bind(this);
    this.animate();
  }

  isMobile() {
    return window.innerWidth <= 850 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  }

  setupLighting() {
    // 1. Warm, bright ambient casino illumination
    const ambientLight = new THREE.AmbientLight(0xfff5ea, 2.2);
    this.scene.add(ambientLight);

    // 2. Powerful overhead Casino Chandelier Spotlight
    const spotLight = new THREE.SpotLight(0xfff1d0, 4.5);
    spotLight.position.set(0, 7.5, 0.8);
    spotLight.angle = Math.PI / 3;
    spotLight.penumbra = 0.45;
    spotLight.decay = 1.2;
    spotLight.distance = 20;
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.width = 1024;
    spotLight.shadow.mapSize.height = 1024;
    spotLight.shadow.bias = -0.001;
    this.scene.add(spotLight);

    // 3. Top-down direct fill light for crystal-clear table visibility
    const topFill = new THREE.DirectionalLight(0xffffff, 2.0);
    topFill.position.set(0, 8, 3);
    this.scene.add(topFill);

    // 4. Accent rim light from behind (cool casino cyan)
    const rimLight = new THREE.DirectionalLight(0x2ed573, 1.0);
    rimLight.position.set(-4, 3, -4);
    this.scene.add(rimLight);

    // Muzzle flash dynamic light (normally 0 intensity)
    this.muzzleFlashLight = new THREE.PointLight(0xffaa33, 0, 15);
    this.muzzleFlashLight.position.set(0, 1, 0);
    this.scene.add(this.muzzleFlashLight);
  }

  createProceduralFeltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // 1. Vibrant emerald casino felt base with subtle radial glow
    const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
    grad.addColorStop(0, '#27ae60'); // Bright vibrant casino emerald
    grad.addColorStop(0.65, '#1e824c');
    grad.addColorStop(1, '#145a32');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // 2. Micro fabric weave
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
    }

    // 3. Bright golden foil betting line ring
    ctx.strokeStyle = '#ffd32a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(512, 512, 430, 0, Math.PI * 2);
    ctx.stroke();

    // Secondary dashed inner rail
    ctx.setLineDash([14, 12]);
    ctx.strokeStyle = 'rgba(255, 211, 42, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(512, 512, 405, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Center emblem circle
    ctx.strokeStyle = 'rgba(255, 211, 42, 0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(512, 512, 200, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Authentic Casino Saloon Typography in bright gold
    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 38px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("LIAR'S DECK", 512, 465);

    ctx.font = '56px serif';
    ctx.fillText("♠ 💀 ♠", 512, 520);

    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillText("HIGH ROLLER RUSSIAN BLUFF", 512, 565);

    // 6. 4 Player Bet Box Zones with Distinct Casino Medallions
    // Angles align with 3D table quadrants: Seat 0 (South), Seat 1 (West), Seat 2 (North), Seat 3 (East)
    const seatAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    const seatBadgeColors = ['#ffd32a', '#4bcffa', '#2ed573', '#e056fd'];
    seatAngles.forEach((ang, idx) => {
      ctx.save();
      ctx.translate(512, 512);
      ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(255, 211, 42, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-80, 275, 160, 95);

      // Distinct Casino Badge Chip with Seat Number
      ctx.fillStyle = seatBadgeColors[idx];
      ctx.beginPath();
      ctx.arc(0, 275, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0a100d';
      ctx.font = '900 16px "Outfit", sans-serif';
      ctx.fillText(`#${idx + 1}`, 0, 276);

      ctx.fillStyle = '#ffeaa7';
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.fillText(`KOLTUK ${idx + 1}`, 0, 325);
      ctx.restore();
    });

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  // Authentic High-Roller Casino Polished Mahogany & Walnut Wood Texture
  createProceduralWoodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // 1. Base Rich Mahogany & Warm Amber Walnut Gradient
    const baseGrad = ctx.createRadialGradient(512, 512, 40, 512, 512, 512);
    baseGrad.addColorStop(0, '#64260d');   // Warm glowing mahogany core
    baseGrad.addColorStop(0.3, '#7d3410');  // Honey amber walnut
    baseGrad.addColorStop(0.65, '#5c220a'); // Deep lustrous chestnut
    baseGrad.addColorStop(1, '#381204');    // Dark espresso edge
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 1024);

    // 2. 16 Bookmatched Radial Veneer Segments (Authentic luxury casino craftsmanship)
    const segments = 16;
    const angleStep = (Math.PI * 2) / segments;
    for (let s = 0; s < segments; s++) {
      const startAngle = s * angleStep;
      const endAngle = startAngle + angleStep;

      // Subtle warmth alternation between adjacent planks
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255, 175, 75, 0.05)' : 'rgba(0, 0, 0, 0.07)';
      ctx.beginPath();
      ctx.moveTo(512, 512);
      ctx.arc(512, 512, 512, startAngle, endAngle);
      ctx.closePath();
      ctx.fill();

      // Delicate antique brass string inlay between veneer segments
      ctx.strokeStyle = 'rgba(229, 185, 92, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(512, 512);
      ctx.lineTo(512 + Math.cos(startAngle) * 512, 512 + Math.sin(startAngle) * 512);
      ctx.stroke();
    }

    // 3. Natural Organic Concentric Wood Growth Rings
    for (let r = 18; r < 512; r += 3.5 + Math.random() * 4.5) {
      const alpha = 0.05 + Math.random() * 0.09;
      const isDark = Math.random() > 0.38;
      ctx.strokeStyle = isDark ? `rgba(28, 8, 2, ${alpha})` : `rgba(245, 175, 95, ${alpha * 0.65})`;
      ctx.lineWidth = 1 + Math.random() * 2.2;
      ctx.beginPath();

      const points = 40;
      for (let p = 0; p <= points; p++) {
        const theta = (p / points) * Math.PI * 2;
        const wobble = Math.sin(theta * 8 + r * 0.12) * (2.2 + Math.sin(theta * 3) * 2);
        const curR = r + wobble;
        const px = 512 + Math.cos(theta) * curR;
        const py = 512 + Math.sin(theta) * curR;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // 4. Fine Longitudinal Wood Grain Streaks
    for (let i = 0; i < 700; i++) {
      const angle = Math.random() * Math.PI * 2;
      const startR = 100 + Math.random() * 180;
      const len = 70 + Math.random() * 240;
      const endR = Math.min(startR + len, 512);

      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255, 210, 130, 0.05)' : 'rgba(20, 5, 2, 0.07)';
      ctx.lineWidth = 0.8 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(512 + Math.cos(angle) * startR, 512 + Math.sin(angle) * startR);
      ctx.lineTo(
        512 + Math.cos(angle + (Math.random() - 0.5) * 0.015) * endR,
        512 + Math.sin(angle + (Math.random() - 0.5) * 0.015) * endR
      );
      ctx.stroke();
    }

    // 5. Polished Golden Brass Accent Inlay Rings
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(512, 512, 502, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 185, 92, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(512, 512, 488, 0, Math.PI * 2);
    ctx.stroke();

    // 6. High-Gloss Satin Furniture Lacquer Varnish Sheen
    const varnishGrad = ctx.createLinearGradient(0, 0, 1024, 1024);
    varnishGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    varnishGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.01)');
    varnishGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    ctx.fillStyle = varnishGrad;
    ctx.fillRect(0, 0, 1024, 1024);

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    return texture;
  }

  createPokerTable() {
    this.tableGroup = new THREE.Group();

    const woodTexture = this.createProceduralWoodTexture();
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.28,
      metalness: 0.06,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.3,
      metalness: 0.85,
    });

    // 1. Felt Playing Surface with Emerald Velvet Texture
    const feltTexture = this.createProceduralFeltTexture();
    const feltGeo = new THREE.CylinderGeometry(2.55, 2.55, 0.20, 64);
    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTexture,
      roughness: 0.82,
      metalness: 0.04,
    });
    const feltMesh = new THREE.Mesh(feltGeo, feltMat);
    feltMesh.receiveShadow = true;
    feltMesh.position.y = -0.098; // Top surface at y = +0.002
    this.feltMesh = feltMesh;
    this.updateFeltRotation();
    this.tableGroup.add(feltMesh);

    // 2. Carved Brass/Gold Bevel Lip between Felt & Wood Racetrack
    const feltBevelGeo = new THREE.TorusGeometry(2.54, 0.025, 12, 64);
    const feltBevel = new THREE.Mesh(feltBevelGeo, brassMat);
    feltBevel.rotation.x = Math.PI / 2;
    feltBevel.position.y = 0.012;
    this.tableGroup.add(feltBevel);

    // 3. Wide Luxury Mahogany Wood Racetrack (From radius 2.50 up to 3.88!)
    // Annular ring geometry with an empty center hole: NO wood geometry sits
    // beneath the green felt, completely eliminating Z-fighting on mobile GPUs!
    const racetrackShape = new THREE.Shape();
    racetrackShape.absarc(0, 0, 3.88, 0, Math.PI * 2, false);
    const racetrackHole = new THREE.Path();
    racetrackHole.absarc(0, 0, 2.50, 0, Math.PI * 2, true);
    racetrackShape.holes.push(racetrackHole);

    const racetrackGeo = new THREE.ExtrudeGeometry(racetrackShape, {
      depth: 0.24,
      bevelEnabled: false,
      curveSegments: 64,
    });
    racetrackGeo.rotateX(Math.PI / 2);
    const racetrack = new THREE.Mesh(racetrackGeo, woodMat);
    racetrack.position.y = 0.0;
    racetrack.receiveShadow = true;
    this.tableGroup.add(racetrack);

    // 4. Embedded Brass Cup Holders on the Wooden Racetrack
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + Math.PI / 8;
      const cupGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.05, 16);
      const cup = new THREE.Mesh(cupGeo, brassMat);
      cup.position.set(Math.cos(angle) * 3.35, 0.015, Math.sin(angle) * 3.35);
      this.tableGroup.add(cup);
    }

    // 6. Sculpted Outer Wooden Bullnose Edge / Rail (Radius 3.85 - 4.15)
    const outerRailGeo = new THREE.TorusGeometry(3.92, 0.18, 16, 64);
    const outerRail = new THREE.Mesh(outerRailGeo, woodMat);
    outerRail.rotation.x = Math.PI / 2;
    outerRail.position.y = 0.04;
    outerRail.castShadow = true;
    this.tableGroup.add(outerRail);

    // 7. Padded Saddle Leather Armrest on top of outer wood edge
    const leatherGeo = new THREE.TorusGeometry(4.08, 0.14, 16, 64);
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x4a2211, // Rich warm saddle mahogany leather
      roughness: 0.55,
      metalness: 0.08,
    });
    const leatherMesh = new THREE.Mesh(leatherGeo, leatherMat);
    leatherMesh.rotation.x = Math.PI / 2;
    leatherMesh.position.y = 0.06;
    leatherMesh.castShadow = true;
    this.tableGroup.add(leatherMesh);

    // 8. Heavy Turned Mahogany Pedestal Base with Brass Rings
    const pedestalGeo = new THREE.CylinderGeometry(0.85, 1.35, 2.2, 32);
    const pedestal = new THREE.Mesh(pedestalGeo, woodMat);
    pedestal.position.y = -1.25;
    this.tableGroup.add(pedestal);

    const pedestalRingGeo = new THREE.TorusGeometry(1.1, 0.06, 12, 32);
    const pedestalRing = new THREE.Mesh(pedestalRingGeo, brassMat);
    pedestalRing.rotation.x = Math.PI / 2;
    pedestalRing.position.y = -1.1;
    this.tableGroup.add(pedestalRing);

    // Heavy Brass Foot Base
    const footGeo = new THREE.CylinderGeometry(1.8, 1.9, 0.2, 32);
    const foot = new THREE.Mesh(footGeo, brassMat);
    foot.position.y = -2.25;
    this.tableGroup.add(foot);

    this.scene.add(this.tableGroup);

    // 9. Add Poker Chip Stacks around seats
    this.createChipStacks();
  }

  // Procedural authentic casino clay chip top/face texture
  createChipTopTexture(def) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const cx = 128, cy = 128, R = 122;

    // 1. Base outer rim in primary clay color
    ctx.fillStyle = def.primary;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // 2. 6 Radial Edge Spots (Crisp authentic casino inserts)
    const numSpots = 6;
    for (let i = 0; i < numSpots; i++) {
      const angle = (i * Math.PI * 2) / numSpots;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Contrast accent block
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.rect(-15, R - 32, 30, 34);
      ctx.fill();

      // Precision trim pinstripes
      ctx.fillStyle = def.trim || '#ffd32a';
      ctx.fillRect(-15, R - 32, 4, 34);
      ctx.fillRect(11, R - 32, 4, 34);

      ctx.restore();
    }

    // 3. Inner molded bead ring
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 32, 0, Math.PI * 2);
    ctx.stroke();

    // Dashed inner gold stitch
    ctx.strokeStyle = def.trim || '#ffd32a';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, R - 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Recessed Center Medallion (Inlay)
    const inlayR = 66;
    const grad = ctx.createRadialGradient(cx - 15, cy - 15, 10, cx, cy, inlayR);
    grad.addColorStop(0, def.inlayStart);
    grad.addColorStop(1, def.inlayEnd);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, inlayR, 0, Math.PI * 2);
    ctx.fill();

    // Metallic foil border ring
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, inlayR - 4, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Casino Header Text
    ctx.fillStyle = def.textColor || '#1e272e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11px "Outfit", "Arial Black", sans-serif';
    ctx.fillText("LIAR'S DECK", cx, cy - 36);

    // 6. Big Bold Denomination Value & Icon
    ctx.fillStyle = def.denomColor || def.primary;
    ctx.font = '900 30px "Outfit", "Arial Black", sans-serif';
    ctx.fillText(def.denomText, cx, cy - 2);

    // 7. Subtext
    ctx.fillStyle = def.subColor || '#636e72';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(def.subText, cx, cy + 30);

    // 8. Outer rim bevel shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 1, 0, Math.PI * 2);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    return texture;
  }

  // Procedural authentic casino clay chip cylindrical edge texture with stripes & knurling
  createChipEdgeTexture(def) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // 1. Base primary color
    ctx.fillStyle = def.primary;
    ctx.fillRect(0, 0, 512, 64);

    // 2. 6 Vertical Edge Inserts matching top face spots
    const numSpots = 6;
    const spotWidth = 56;
    const step = 512 / numSpots;

    for (let i = 0; i < numSpots; i++) {
      const x = i * step + (step - spotWidth) / 2;

      ctx.fillStyle = def.accent;
      ctx.fillRect(x, 0, spotWidth, 64);

      ctx.fillStyle = def.trim || '#ffd32a';
      ctx.fillRect(x, 0, 8, 64);
      ctx.fillRect(x + spotWidth - 8, 0, 8, 64);
    }

    // 3. Tactile knurling horizontal ridges
    for (let y = 6; y < 64; y += 8) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(0, y, 512, 1.5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(0, y + 1.5, 512, 1.5);
    }

    // Top & bottom beveled edge shadows
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, 512, 3);
    ctx.fillRect(0, 61, 512, 3);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }

  createChipMaterials() {
    const chipDefs = {
      blue: {
        primary: '#0c2461',
        accent: '#ffffff',
        trim: '#ffd32a',
        inlayStart: '#ffffff',
        inlayEnd: '#dcdde1',
        textColor: '#0c2461',
        denomColor: '#0984e3',
        denomText: '♠ 100',
        subText: 'BALATRO HIGH',
        subColor: '#718093',
      },
      red: {
        primary: '#b71540',
        accent: '#ffffff',
        trim: '#ffd32a',
        inlayStart: '#ffffff',
        inlayEnd: '#ffeaa7',
        textColor: '#b71540',
        denomColor: '#e84118',
        denomText: '♥ 500',
        subText: 'ROYAL FLUSH',
        subColor: '#718093',
      },
      black: {
        primary: '#1e272e',
        accent: '#ff3838',
        trim: '#ffd32a',
        inlayStart: '#ffeaa7',
        inlayEnd: '#d4af37',
        textColor: '#1e272e',
        denomColor: '#1e272e',
        denomText: '💀 1000',
        subText: 'RUSSIAN BLUFF',
        subColor: '#485460',
      },
      gold: {
        primary: '#d4af37',
        accent: '#10ac84',
        trim: '#ffffff',
        inlayStart: '#1e272e',
        inlayEnd: '#0b0f12',
        textColor: '#ffd32a',
        denomColor: '#ffd32a',
        denomText: '👑 5000',
        subText: 'VIP SUITE',
        subColor: '#a4b0be',
      },
    };

    const materials = {};
    for (const [key, def] of Object.entries(chipDefs)) {
      const topTex = this.createChipTopTexture(def);
      const edgeTex = this.createChipEdgeTexture(def);

      const edgeMat = new THREE.MeshStandardMaterial({
        map: edgeTex,
        roughness: 0.38,
        metalness: 0.15,
      });

      const capMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.30,
        metalness: 0.20,
      });

      // Three.js CylinderGeometry materials: [side, topCap, bottomCap]
      materials[key] = [edgeMat, capMat, capMat];
    }
    return materials;
  }

  // Create High-End Casino Chip Stacks sitting flush on the table racetrack
  createChipStacks() {
    const chipGroup = new THREE.Group();
    const materials = this.createChipMaterials();
    const chipGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.024, 32);

    // 4 Distinct authentic piles per seat on the player's left side
    const pileLayouts = [
      { key: 'black', count: 9, localX: -0.56, localZ: 2.72 }, // Tall $1,000 tower
      { key: 'red', count: 7, localX: -0.78, localZ: 2.68 },   // Mid $500 stack
      { key: 'blue', count: 6, localX: -0.66, localZ: 2.48 },  // Low $100 stack
      { key: 'gold', count: 4, localX: -0.36, localZ: 2.30, hasTossedBet: true }, // Active bet pile on felt
    ];

    this.seatAngles.forEach((seatAngle) => {
      pileLayouts.forEach((pile) => {
        const matSet = materials[pile.key];
        const stackCount = pile.count + Math.floor(Math.random() * 2);

        for (let h = 0; h < stackCount; h++) {
          const chip = new THREE.Mesh(chipGeo, matSet);
          // Tabletop surface is at Y = 0.00, so first chip center is at Y = 0.012
          const chipY = 0.012 + h * 0.024;

          // Tiny tactile random jitter so stacks look like real physical chips
          const jitterX = (Math.random() - 0.5) * 0.005;
          const jitterZ = (Math.random() - 0.5) * 0.005;
          const rotJitter = (Math.random() - 0.5) * 0.25;

          const localPos = new THREE.Vector3(
            pile.localX + jitterX,
            chipY,
            pile.localZ + jitterZ
          );

          // Rotate around table center to player's seat quadrant
          localPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), seatAngle);

          chip.position.copy(localPos);
          chip.rotation.y = seatAngle + rotJitter;
          chip.castShadow = true;
          chip.receiveShadow = true;
          chipGroup.add(chip);
        }

        // For the active bet pile, add an extra chip casually tossed next to the stack
        if (pile.hasTossedBet) {
          const tossedChip = new THREE.Mesh(chipGeo, matSet);
          const tossedY = 0.012;
          const localTossed = new THREE.Vector3(
            pile.localX + 0.16,
            tossedY,
            pile.localZ - 0.08
          ).applyAxisAngle(new THREE.Vector3(0, 1, 0), seatAngle);

          tossedChip.position.copy(localTossed);
          tossedChip.rotation.y = seatAngle + Math.random() * Math.PI;
          // Very slight tilt on felt
          tossedChip.rotation.z = (Math.random() - 0.5) * 0.04;
          tossedChip.castShadow = true;
          tossedChip.receiveShadow = true;
          chipGroup.add(tossedChip);
        }
      });
    });

    this.scene.add(chipGroup);
  }

  // 6. Create 4 Personal Revolvers (One on each player's desk/racetrack)
  createAllRevolvers() {
    this.revolvers = [];
    for (let i = 0; i < 4; i++) {
      const rev = this.createRevolverForSeat(i);
      this.revolvers.push(rev);
    }
  }

  createRevolverForSeat(seatIndex) {
    const revGroup = new THREE.Group();

    // 1. High-end PBR materials
    const bluedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x181e22, // Sleek dark gunmetal blued-steel
      metalness: 0.94,
      roughness: 0.25,
    });

    const polishedBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37, // Polished brass accents
      metalness: 0.90,
      roughness: 0.20,
    });

    const walnutWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3d1b0f, // Deep lustrous walnut wood
      metalness: 0.05,
      roughness: 0.35,
    });

    const darkBoreMat = new THREE.MeshStandardMaterial({
      color: 0x050608,
      roughness: 0.96,
      metalness: 0.1,
    });

    // 2. Barrel Assembly (Aligned with 12 o'clock top firing chamber, zero step-down)
    const barrelGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.40, 24);
    const barrel = new THREE.Mesh(barrelGeo, bluedSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.086, 0.26);
    barrel.castShadow = true;
    revGroup.add(barrel);

    // Continuous solid top rib along the barrel (joins top strap smoothly with zero drop)
    const ribGeo = new THREE.BoxGeometry(0.026, 0.016, 0.40);
    const rib = new THREE.Mesh(ribGeo, bluedSteelMat);
    rib.position.set(0, 0.110, 0.26);
    rib.castShadow = true;
    revGroup.add(rib);

    // Barrel bore / hollow muzzle hole
    const boreGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.03, 16);
    const bore = new THREE.Mesh(boreGeo, darkBoreMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.086, 0.455);
    revGroup.add(bore);

    // Brass muzzle crown ring
    const muzzleGeo = new THREE.TorusGeometry(0.023, 0.004, 10, 24);
    const muzzle = new THREE.Mesh(muzzleGeo, polishedBrassMat);
    muzzle.position.set(0, 0.086, 0.46);
    revGroup.add(muzzle);

    // Solid underlug & ejector rod shroud beneath the barrel
    const underlugGeo = new THREE.BoxGeometry(0.024, 0.026, 0.28);
    const underlug = new THREE.Mesh(underlugGeo, bluedSteelMat);
    underlug.position.set(0, 0.056, 0.20);
    underlug.castShadow = true;
    revGroup.add(underlug);

    // Knurled ejector rod brass head emerging from underlug
    const ejectorHeadGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.020, 16);
    const ejectorHead = new THREE.Mesh(ejectorHeadGeo, polishedBrassMat);
    ejectorHead.rotation.x = Math.PI / 2;
    ejectorHead.position.set(0, 0.056, 0.35);
    revGroup.add(ejectorHead);

    // Front sight blade (Centered, perfectly flush on rib)
    const sightGeo = new THREE.BoxGeometry(0.006, 0.018, 0.032);
    const sight = new THREE.Mesh(sightGeo, polishedBrassMat);
    sight.position.set(0, 0.126, 0.435);
    revGroup.add(sight);

    // 3. Cylinder Assembly (Seamless, smooth mechanical cylinder)
    const cylinderGroup = new THREE.Group();
    const cylGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.16, 32);
    const cylinderMain = new THREE.Mesh(cylGeo, bluedSteelMat);
    cylinderMain.rotation.x = Math.PI / 2;
    cylinderMain.castShadow = true;
    cylinderGroup.add(cylinderMain);

    // Central brass arbor pin
    const arborGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.18, 16);
    const arbor = new THREE.Mesh(arborGeo, polishedBrassMat);
    arbor.rotation.x = Math.PI / 2;
    cylinderGroup.add(arbor);

    // Front & rear brass decorative rings on cylinder
    const cylRingGeo = new THREE.TorusGeometry(0.064, 0.002, 6, 32);
    const cylRingFront = new THREE.Mesh(cylRingGeo, polishedBrassMat);
    cylRingFront.position.set(0, 0, 0.076);
    cylinderGroup.add(cylRingFront);

    const cylRingRear = new THREE.Mesh(cylRingGeo, polishedBrassMat);
    cylRingRear.position.set(0, 0, -0.076);
    cylinderGroup.add(cylRingRear);

    // 6 Chamber cavities and rear brass cartridge rims (Top chamber is at 12 o'clock, Y = +0.038)
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + Math.PI / 2; // 0-th chamber exactly at 12 o'clock
      const hx = Math.cos(angle) * 0.038;
      const hy = Math.sin(angle) * 0.038;

      // Chamber bore inside
      const holeGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.162, 16);
      const hole = new THREE.Mesh(holeGeo, darkBoreMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(hx, hy, 0);
      cylinderGroup.add(hole);

      // Brass cartridge rim at the back of each chamber
      const rimGeo = new THREE.TorusGeometry(0.015, 0.0025, 6, 16);
      const rim = new THREE.Mesh(rimGeo, polishedBrassMat);
      rim.position.set(hx, hy, -0.08);
      cylinderGroup.add(rim);
    }

    cylinderGroup.position.set(0, 0.048, 0.0);
    revGroup.add(cylinderGroup);

    // 4. Receiver & Frame (Cohesive, perfectly flush with top rib)
    const topStrapGeo = new THREE.BoxGeometry(0.048, 0.018, 0.20);
    const topStrap = new THREE.Mesh(topStrapGeo, bluedSteelMat);
    topStrap.position.set(0, 0.120, 0.01);
    topStrap.castShadow = true;
    revGroup.add(topStrap);

    const bottomStrapGeo = new THREE.BoxGeometry(0.048, 0.018, 0.20);
    const bottomStrap = new THREE.Mesh(bottomStrapGeo, bluedSteelMat);
    bottomStrap.position.set(0, -0.024, 0.01);
    bottomStrap.castShadow = true;
    revGroup.add(bottomStrap);

    // Recoil shield behind cylinder
    const recoilShieldGeo = new THREE.BoxGeometry(0.054, 0.14, 0.06);
    const recoilShield = new THREE.Mesh(recoilShieldGeo, bluedSteelMat);
    recoilShield.position.set(0, 0.048, -0.105);
    recoilShield.castShadow = true;
    revGroup.add(recoilShield);

    // 5. Hammer (Rotatable for cocking, strikes top chamber primer)
    const hammer = new THREE.Group();
    const hammerBodyGeo = new THREE.BoxGeometry(0.018, 0.05, 0.034);
    const hammerBody = new THREE.Mesh(hammerBodyGeo, polishedBrassMat);
    hammerBody.position.set(0, 0.025, 0);
    hammer.add(hammerBody);

    const spurGeo = new THREE.BoxGeometry(0.016, 0.014, 0.028);
    const spur = new THREE.Mesh(spurGeo, polishedBrassMat);
    spur.position.set(0, 0.046, -0.012);
    hammer.add(spur);

    hammer.position.set(0, 0.088, -0.13);
    hammer.castShadow = true;
    revGroup.add(hammer);

    // 6. Trigger & Trigger Guard
    const guardGeo = new THREE.TorusGeometry(0.034, 0.005, 8, 20, Math.PI);
    const guard = new THREE.Mesh(guardGeo, polishedBrassMat);
    guard.rotation.y = Math.PI / 2;
    guard.position.set(0, -0.046, -0.018);
    revGroup.add(guard);

    const triggerGeo = new THREE.CylinderGeometry(0.004, 0.005, 0.028, 8);
    const trigger = new THREE.Mesh(triggerGeo, bluedSteelMat);
    trigger.rotation.x = Math.PI / 6;
    trigger.position.set(0, -0.040, -0.014);
    revGroup.add(trigger);

    // 7. Ergonomic Seamless Walnut Grip
    const gripGroup = new THREE.Group();
    
    // Smooth walnut grip body
    const gripGeo = new THREE.BoxGeometry(0.044, 0.17, 0.068);
    const grip = new THREE.Mesh(gripGeo, walnutWoodMat);
    grip.position.set(0, -0.08, -0.02);
    grip.castShadow = true;
    gripGroup.add(grip);

    // Polished brass backstrap running along the grip spine
    const backstrapGeo = new THREE.BoxGeometry(0.046, 0.18, 0.010);
    const backstrap = new THREE.Mesh(backstrapGeo, polishedBrassMat);
    backstrap.position.set(0, -0.08, -0.056);
    gripGroup.add(backstrap);

    // Brass butt plate & lanyard loop
    const buttPlateGeo = new THREE.BoxGeometry(0.048, 0.010, 0.072);
    const buttPlate = new THREE.Mesh(buttPlateGeo, polishedBrassMat);
    buttPlate.position.set(0, -0.168, -0.02);
    gripGroup.add(buttPlate);

    const lanyardGeo = new THREE.TorusGeometry(0.010, 0.0025, 6, 12);
    const lanyard = new THREE.Mesh(lanyardGeo, polishedBrassMat);
    lanyard.position.set(0, -0.180, -0.02);
    gripGroup.add(lanyard);

    // Brass medallion on left & right grip sides
    const medalGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.048, 12);
    const medal = new THREE.Mesh(medalGeo, polishedBrassMat);
    medal.rotation.z = Math.PI / 2;
    medal.position.set(0, -0.07, -0.016);
    gripGroup.add(medal);

    // Natural clean handle sweep (~22 degrees) seamlessly joining frame
    gripGroup.rotation.x = -0.38;
    gripGroup.position.set(0, -0.045, -0.105);
    revGroup.add(gripGroup);

    // Desk Rest Position & Rotation (Lying flat and straight on the racetrack)
    let restPos = new THREE.Vector3();
    let restRot = new THREE.Euler();
    let aimPos = new THREE.Vector3();
    let aimRot = new THREE.Euler();

    if (seatIndex === 0) {
      // Seat 0: You (South)
      restPos.set(0.65, 0.042, 2.65);
      restRot.set(0, -Math.PI / 4, Math.PI / 2);
      // Aim straight at player POV (level, zero roll distortion)
      aimPos.set(0.0, 1.10, 2.15);
      aimRot.set(-0.25, 0, 0); // Slight upward tilt pointing straight into player face/eyes!
    } else if (seatIndex === 1) {
      // Seat 1: Bot Ali (West)
      restPos.set(-2.65, 0.042, 0.65);
      restRot.set(0, -Math.PI / 4 - Math.PI / 2, Math.PI / 2);
      // Aim straight at Bot Ali's temple (West - level, zero roll)
      aimPos.set(-2.40, 1.15, 0.0);
      aimRot.set(0, -Math.PI / 2, 0);
    } else if (seatIndex === 2) {
      // Seat 2: Bot Zeynep (North)
      restPos.set(-0.65, 0.042, -2.65);
      restRot.set(0, -Math.PI / 4 - Math.PI, Math.PI / 2);
      // Aim straight at Bot Zeynep's temple (North - level, zero roll)
      aimPos.set(0.0, 1.15, -2.40);
      aimRot.set(0, Math.PI, 0);
    } else if (seatIndex === 3) {
      // Seat 3: Bot Mert (East)
      restPos.set(2.65, 0.042, -0.65);
      restRot.set(0, -Math.PI / 4 + Math.PI / 2, Math.PI / 2);
      // Aim straight at Bot Mert's temple (East - level, zero roll)
      aimPos.set(2.40, 1.15, 0.0);
      aimRot.set(0, Math.PI / 2, 0);
    }

    revGroup.position.copy(restPos);
    revGroup.rotation.copy(restRot);

    this.scene.add(revGroup);

    return {
      group: revGroup,
      cylinderMesh: cylinderGroup,
      hammerMesh: hammer,
      triggerMesh: trigger,
      seatIndex: seatIndex,
      restPos: restPos.clone(),
      restRot: restRot.clone(),
      aimPos: aimPos.clone(),
      aimRot: aimRot.clone(),
    };
  }

  createAmbientDust() {
    const particleCount = 60;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 8;
      positions[i + 1] = Math.random() * 4 + 0.2;
      positions[i + 2] = (Math.random() - 0.5) * 8;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xe5b95c,
      size: 0.035,
      transparent: true,
      opacity: 0.4,
    });

    this.dustParticles = new THREE.Points(geometry, material);
    this.scene.add(this.dustParticles);
  }

  // Smoothly lift shooter's revolver from their desk and aim it right at their head!
  aimRevolverAt(seatIndex = 0, duration = 0.8) {
    this.activeShooterSeat = seatIndex;
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    const startPos = rev.group.position.clone();
    const startRot = rev.group.rotation.clone();
    const targetPos = rev.aimPos;
    const targetRot = rev.aimRot;
    const startTime = performance.now();

    const animateAim = (now) => {
      const elapsed = (now - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      // Smooth cubic ease-in-out
      const ease = progress < 0.5 
        ? 4 * progress * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      rev.group.position.lerpVectors(startPos, targetPos, ease);
      // Natural hand arc lift
      rev.group.position.y += Math.sin(progress * Math.PI) * 0.25;

      rev.group.quaternion.slerpQuaternions(
        new THREE.Quaternion().setFromEuler(startRot),
        new THREE.Quaternion().setFromEuler(targetRot),
        ease
      );

      if (progress < 1) {
        requestAnimationFrame(animateAim);
      }
    };

    requestAnimationFrame(animateAim);
  }

  // Fast spinning of the active shooter's 6-shot cylinder
  spinCylinderAnimation(duration = 1.0, seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev || !rev.cylinderMesh) return;
    const startTime = performance.now();
    const totalRotation = Math.PI * 14 + (Math.random() * Math.PI * 2);

    const animateSpin = (now) => {
      const elapsed = (now - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);

      rev.cylinderMesh.rotation.z = totalRotation * easeOut;

      if (progress < 1) {
        requestAnimationFrame(animateSpin);
      }
    };

    requestAnimationFrame(animateSpin);
  }

  // Cock the hammer back with a mechanical jerk
  cockHammerAnimation(seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev || !rev.hammerMesh) return;
    rev.hammerMesh.rotation.x = -Math.PI / 5;
  }

  // Squeeze the trigger back mechanically
  squeezeTriggerAnimation(seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev || !rev.triggerMesh) return;
    rev.triggerMesh.rotation.x = Math.PI / 3;
  }

  // Release the hammer forward (Dry click or Fatal gunshot)
  releaseHammerAnimation(isBang = false, seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    // Hammer strikes firing pin forward instantaneously
    if (rev.hammerMesh) rev.hammerMesh.rotation.x = 0;
    // Trigger relaxes slightly
    if (rev.triggerMesh) rev.triggerMesh.rotation.x = Math.PI / 6;

    if (isBang) {
      this.triggerMuzzleFlash(seatIndex);
    } else {
      this.triggerDryFireTwitch(seatIndex);
    }
  }

  // Dry click subtle, tense mechanical twitch
  triggerDryFireTwitch(seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    const startPos = rev.aimPos ? rev.aimPos.clone() : rev.group.position.clone();
    const startRot = rev.aimRot ? rev.aimRot.clone() : rev.group.rotation.clone();

    // Sudden mechanical click jerk
    rev.group.translateZ(-0.06);
    rev.group.rotation.x += 0.025;

    setTimeout(() => {
      const returnStart = performance.now();
      const relaxToAim = (now) => {
        const elapsed = (now - returnStart) / 120;
        const p = Math.min(elapsed, 1);
        rev.group.position.lerpVectors(rev.group.position, startPos, p);
        rev.group.quaternion.slerpQuaternions(
          rev.group.quaternion,
          new THREE.Quaternion().setFromEuler(startRot),
          p
        );
        if (p < 1) requestAnimationFrame(relaxToAim);
      };
      requestAnimationFrame(relaxToAim);
    }, 60);

    // Smoothly lower gun back to desk after relief pause
    setTimeout(() => {
      this.animateRevolverToDesk(seatIndex, false);
    }, 1100);
  }

  // Visceral 3D Muzzle flash explosion, flame tongue, incandescent sparks, smoke & violent recoil
  triggerMuzzleFlash(seatIndex = this.activeShooterSeat) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    // 1. Calculate precise muzzle position and barrel forward vector
    const muzzleLocal = new THREE.Vector3(0, 0.086, 0.465);
    const muzzleWorld = muzzleLocal.clone().applyMatrix4(rev.group.matrixWorld);
    
    // Barrel forward direction vector pointing out of muzzle
    const forwardDir = new THREE.Vector3(0, 0, 1).applyQuaternion(rev.group.quaternion).normalize();

    // 2. High-intensity dynamic muzzle flash illumination
    if (this.muzzleFlashLight) {
      this.muzzleFlashLight.intensity = 28.0;
      this.muzzleFlashLight.position.copy(muzzleWorld);
      const flashLightStart = performance.now();
      const fadeLight = (now) => {
        const elapsed = (now - flashLightStart) / 140;
        if (elapsed < 1) {
          this.muzzleFlashLight.intensity = 28.0 * (1 - elapsed);
          requestAnimationFrame(fadeLight);
        } else {
          this.muzzleFlashLight.intensity = 0;
        }
      };
      requestAnimationFrame(fadeLight);
    }

    // 3. Spectacular Multi-Layer 3D Muzzle Blast (Core + Starburst + Directional Flame Cone)
    const blastGroup = new THREE.Group();
    blastGroup.position.copy(muzzleWorld);

    // Core white-hot fireball
    const coreGeo = new THREE.OctahedronGeometry(0.12, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    blastGroup.add(coreMesh);

    // Glowing golden starburst corona
    const starGeo = new THREE.OctahedronGeometry(0.26, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    blastGroup.add(starMesh);

    // Directional incandescent flame cone blasting out of the crown
    const coneGeo = new THREE.ConeGeometry(0.14, 0.50, 12);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xff3800,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), forwardDir);
    coneMesh.position.copy(forwardDir).multiplyScalar(0.24);
    blastGroup.add(coneMesh);

    this.scene.add(blastGroup);

    // Flash expansion and dissipation
    const flashStart = performance.now();
    const flashDuration = 110;
    const animateFlash = (now) => {
      const elapsed = now - flashStart;
      const progress = elapsed / flashDuration;
      if (progress < 1) {
        const scale = 1 + progress * 0.9;
        blastGroup.scale.set(scale, scale, scale);
        coreMat.opacity = Math.max(0, 1 - progress * 1.6);
        starMat.opacity = Math.max(0, 1 - progress);
        coneMat.opacity = Math.max(0, 1 - progress);
        requestAnimationFrame(animateFlash);
      } else {
        this.scene.remove(blastGroup);
        coreGeo.dispose();
        coreMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        coneGeo.dispose();
        coneMat.dispose();
      }
    };
    requestAnimationFrame(animateFlash);

    // 4. Dynamic Fiery Spark Projectiles
    this.spawnMuzzleSparks(muzzleWorld, forwardDir);

    // 5. Billowing smoke burst emitted right from muzzle crown
    this.spawnSmokeBurst(muzzleWorld, forwardDir);

    // 6. Camera Shockwave Concussion
    if (this.camera) {
      const camKick = forwardDir.clone().multiplyScalar(-0.18);
      this.camera.position.add(camKick);
      setTimeout(() => {
        if (this.camera) this.camera.position.sub(camKick);
      }, 90);
    }

    // 7. Dynamic Violent Recoil Kick
    this.animateViolentRecoil(seatIndex);
  }

  // Violent Magnum Recoil Physics with Spring Recovery
  animateViolentRecoil(seatIndex) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    const startPos = rev.aimPos ? rev.aimPos.clone() : rev.group.position.clone();
    const startRot = rev.aimRot ? rev.aimRot.clone() : rev.group.rotation.clone();
    const startTime = performance.now();

    const animateRecoil = (now) => {
      const elapsed = (now - startTime) / 1000;
      
      if (elapsed < 0.045) {
        // High-velocity explosive kick
        const p = elapsed / 0.045;
        rev.group.position.copy(startPos);
        rev.group.rotation.copy(startRot);
        rev.group.translateZ(-0.25 * p);
        rev.group.rotation.x -= 0.40 * p;
        requestAnimationFrame(animateRecoil);
      } else if (elapsed < 0.22) {
        // Concussive vibration and hanging muzzle
        const tremble = Math.sin(elapsed * 90) * 0.012;
        rev.group.position.copy(startPos);
        rev.group.rotation.copy(startRot);
        rev.group.translateZ(-0.23 + tremble);
        rev.group.rotation.x -= (0.36 + tremble * 2);
        requestAnimationFrame(animateRecoil);
      } else if (elapsed < 0.65) {
        // Heavy settling back
        const p = (elapsed - 0.22) / 0.43;
        const ease = 1 - Math.pow(1 - p, 2);
        rev.group.position.copy(startPos);
        rev.group.rotation.copy(startRot);
        rev.group.translateZ(-0.23 * (1 - ease * 0.5));
        rev.group.rotation.x -= 0.36 * (1 - ease * 0.5);
        requestAnimationFrame(animateRecoil);
      } else {
        // Fatal shot: limp drop onto desk
        this.animateRevolverToDesk(seatIndex, true);
      }
    };

    requestAnimationFrame(animateRecoil);
  }

  // Spawn high-speed glowing spark particles
  spawnMuzzleSparks(origin, dir) {
    const sparkGeo = new THREE.BoxGeometry(0.015, 0.015, 0.045);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffe600,
      transparent: true,
      opacity: 1.0,
    });

    for (let i = 0; i < 20; i++) {
      const spark = new THREE.Mesh(sparkGeo, sparkMat.clone());
      spark.position.copy(origin);
      this.scene.add(spark);

      // Speed along barrel forward direction with slight cone spray
      const speed = 0.08 + Math.random() * 0.12;
      const spread = new THREE.Vector3(
        (Math.random() - 0.5) * 0.05,
        (Math.random() - 0.5) * 0.05,
        (Math.random() - 0.5) * 0.05
      );
      const vel = dir.clone().multiplyScalar(speed).add(spread);

      this.sparkParticles.push({
        mesh: spark,
        life: 1.0,
        decay: 0.04 + Math.random() * 0.03,
        vel: vel,
      });
    }
  }

  // Smoothly lower/drop revolver back to its desk position
  animateRevolverToDesk(seatIndex, isDropped = false) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const rev = this.revolvers[visualSeat];
    if (!rev) return;

    const startPos = rev.group.position.clone();
    const startRot = rev.group.rotation.clone();
    const targetPos = rev.restPos.clone();
    const targetRot = rev.restRot.clone();

    if (isDropped) {
      targetPos.x += (Math.random() - 0.5) * 0.15;
      targetPos.z += (Math.random() - 0.5) * 0.15;
      targetRot.y += (Math.random() - 0.5) * 0.35;
    }

    const duration = isDropped ? 0.45 : 0.75;
    const startTime = performance.now();

    const animateDown = (now) => {
      const elapsed = (now - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const ease = isDropped 
        ? progress * progress 
        : 1 - Math.pow(1 - progress, 3);

      rev.group.position.lerpVectors(startPos, targetPos, ease);
      rev.group.quaternion.slerpQuaternions(
        new THREE.Quaternion().setFromEuler(startRot),
        new THREE.Quaternion().setFromEuler(targetRot),
        ease
      );

      if (progress < 1) {
        requestAnimationFrame(animateDown);
      }
    };

    requestAnimationFrame(animateDown);
  }

  resetAllRevolversToDesk() {
    this.revolvers.forEach((rev) => {
      rev.group.position.copy(rev.restPos);
      rev.group.rotation.copy(rev.restRot);
      if (rev.hammerMesh) rev.hammerMesh.rotation.x = 0;
      if (rev.triggerMesh) rev.triggerMesh.rotation.x = Math.PI / 6;
    });
  }

  spawnSmokeBurst(origin, dir = new THREE.Vector3(0, 0, 1)) {
    const smokeGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x888888,
      transparent: true,
      opacity: 0.7,
    });

    for (let i = 0; i < 12; i++) {
      const smokeMesh = new THREE.Mesh(smokeGeo, smokeMat.clone());
      smokeMesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.08,
        origin.y + (Math.random() - 0.5) * 0.08,
        origin.z + (Math.random() - 0.5) * 0.08
      );
      this.scene.add(smokeMesh);
      this.smokeParticles.push({
        mesh: smokeMesh,
        life: 1.0,
        vel: new THREE.Vector3(
          dir.x * 0.015 + (Math.random() - 0.5) * 0.014,
          0.020 + Math.random() * 0.018, // Natural hot smoke rise
          dir.z * 0.015 + (Math.random() - 0.5) * 0.014
        ),
      });
    }
  }

  // High-contrast, authentic Balatro playing card back texture
  createCardBackTexture() {
    if (this._cardBackTexture) {
      return this._cardBackTexture;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');

    // 1. Pure crisp white card border (critical for high contrast on table)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 384);

    // 2. Rich crimson red inner body
    ctx.fillStyle = '#b71540';
    ctx.fillRect(10, 10, 236, 364);

    // 3. Ornate gold border
    ctx.strokeStyle = '#f5cd79';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 228, 356);

    // 4. Diamond crosshatch lattice pattern
    ctx.strokeStyle = 'rgba(245, 205, 121, 0.45)';
    ctx.lineWidth = 2;
    for (let x = -384; x < 600; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x + 364, 374);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + 364, 10);
      ctx.lineTo(x, 374);
      ctx.stroke();
    }

    // 5. Center gold medallion with spade
    ctx.fillStyle = '#f5cd79';
    ctx.beginPath();
    ctx.arc(128, 192, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111111';
    ctx.font = 'bold 44px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♠', 128, 192);

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    this._cardBackTexture = texture;
    return texture;
  }

  // Put 3D cards face-down onto the table when played
  addPlayedCardsToTable(cardsInput, seatIndex) {
    const visualSeat = this.getVisualSeatIndex(seatIndex);
    const fromPos = this.seatPositions[visualSeat] || this.seatPositions[0];
    const cardBackTexture = this.createCardBackTexture();

    // Support both an array of card objects or a number
    const cardList = Array.isArray(cardsInput)
      ? cardsInput
      : Array.from({ length: Number(cardsInput) || 1 }, () => ({ rank: 'A', suit: '♠', isJoker: false }));

    cardList.forEach((cardData, i) => {
      // Generous card scale so cards are clearly visible on the table!
      const cardGeo = new THREE.BoxGeometry(0.68, 0.02, 1.02);
      const cardMat = new THREE.MeshStandardMaterial({
        map: cardBackTexture,
        roughness: 0.35,
        metalness: 0.1,
      });
      const card = new THREE.Mesh(cardGeo, cardMat);
      card.castShadow = true;
      card.receiveShadow = true;

      // Attach complete card identity to 3D mesh
      card.userData = {
        cardInfo: {
          rank: cardData.rank,
          suit: cardData.suit || (['♥', '♦'].includes(cardData.suit) ? cardData.suit : '♠'),
          isJoker: !!cardData.isJoker,
          id: cardData.id,
        },
        seatIndex: seatIndex,
      };

      // Start from player seat with slight height
      card.position.copy(fromPos);
      card.position.y += 0.8;

      // Target in table center pot with slight random fan
      const stackIndex = this.tableCards.length;
      const targetPos = new THREE.Vector3(
        (Math.random() - 0.5) * 0.9,
        0.045 + stackIndex * 0.024,
        (Math.random() - 0.5) * 0.8 + 0.15
      );
      const targetRot = (Math.random() - 0.5) * 0.8;

      this.scene.add(card);
      this.tableCards.push(card);

      // Staggered juicy 3D toss animation
      this.animateCardToss(card, targetPos, targetRot, i * 90);
    });
  }

  animateCardToss(card, targetPos, targetRot, delay = 0) {
    const startTime = performance.now() + delay;
    const startPos = card.position.clone();
    const duration = 0.55;

    const toss = (now) => {
      if (now < startTime) {
        requestAnimationFrame(toss);
        return;
      }
      const elapsed = (now - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);

      card.position.lerpVectors(startPos, targetPos, ease);
      // High dramatic toss arc over the table
      card.position.y = startPos.y + (targetPos.y - startPos.y) * ease + Math.sin(progress * Math.PI) * 1.5;
      
      // Dynamic flip & spin in the air
      card.rotation.x = Math.sin(progress * Math.PI) * 0.35;
      card.rotation.y = targetRot * ease;
      card.rotation.z = Math.sin(progress * Math.PI) * 0.7;

      if (progress < 1) {
        requestAnimationFrame(toss);
      } else {
        // Settled onto table felt
        card.position.copy(targetPos);
        card.rotation.set(0, targetRot, 0);
      }
    };
    requestAnimationFrame(toss);
  }

  // Dramatic card flip when LIAR is called: ONLY inspect challenged player's cards, others stay face down!
  revealTableCards(revealedCards = [], tableTarget = 'A') {
    const challengedCount = Array.isArray(revealedCards) ? revealedCards.length : 0;
    if (challengedCount === 0 || this.tableCards.length === 0) return;

    // Only inspect the cards of the person who played last (the top cards of the pot)
    const startIndex = Math.max(0, this.tableCards.length - challengedCount);
    const challengedCards = this.tableCards.slice(startIndex);

    challengedCards.forEach((cardMesh, i) => {
      let cardInfo = revealedCards[i] || cardMesh.userData?.cardInfo || { rank: tableTarget, suit: '♠', isJoker: false };
      if (cardMesh.userData) cardMesh.userData.cardInfo = cardInfo;

      // Check if it's a bluff (didn't match target and is not joker)
      const isBluffCard = !cardInfo.isJoker && (cardInfo.rank !== tableTarget);

      // Update front texture with authentic graphics, true suits, and status stamps
      const canvasTexture = this.generateCardCanvasTexture(cardInfo, true, isBluffCard, tableTarget);
      const frontMat = new THREE.MeshStandardMaterial({
        map: canvasTexture,
        roughness: 0.35,
        metalness: 0.08,
      });

      cardMesh.material = frontMat;

      // Fast, snappy lift & flip (only 35ms stagger between the challenged cards, zero lag!)
      const startTime = performance.now() + i * 35;
      const startRotX = cardMesh.rotation.x;
      const startY = cardMesh.position.y;

      const flip = (now) => {
        if (now < startTime) {
          requestAnimationFrame(flip);
          return;
        }
        const elapsed = (now - startTime) / 1000;
        const progress = Math.min(elapsed / 0.42, 1);
        const ease = 1 - Math.pow(1 - progress, 3);

        cardMesh.position.y = startY + Math.sin(progress * Math.PI) * 0.35 + (progress * 0.06);
        cardMesh.rotation.x = startRotX + Math.PI * ease;
        cardMesh.rotation.z = Math.sin(progress * Math.PI) * 0.08;

        if (progress < 1) {
          requestAnimationFrame(flip);
        }
      };
      requestAnimationFrame(flip);
    });
  }

  clearTableCards() {
    this.tableCards.forEach((card) => {
      this.scene.remove(card);
    });
    this.tableCards = [];
  }

  // Synchronize table cards for mid-round reconnecting players
  syncTableCards(potCardsCount = 0) {
    const current = this.tableCards.length;
    const diff = Number(potCardsCount) - current;
    if (diff <= 0) return;
    const cardBackTexture = this.createCardBackTexture();
    for (let i = 0; i < diff; i++) {
      const cardGeo = new THREE.BoxGeometry(0.68, 0.02, 1.02);
      const cardMat = new THREE.MeshStandardMaterial({
        map: cardBackTexture,
        roughness: 0.35,
        metalness: 0.1,
      });
      const card = new THREE.Mesh(cardGeo, cardMat);
      card.castShadow = true;
      card.receiveShadow = true;
      const stackIndex = this.tableCards.length;
      card.position.set(
        (Math.random() - 0.5) * 0.9,
        0.045 + stackIndex * 0.024,
        (Math.random() - 0.5) * 0.8 + 0.15
      );
      card.rotation.y = (Math.random() - 0.5) * 0.8;
      this.scene.add(card);
      this.tableCards.push(card);
    }
  }

  // Generate crisp procedural card face texture with full Balatro aesthetics
  generateCardCanvasTexture(cardInfo, isChallengedTurn = false, isBluffCard = false, tableTarget = 'A') {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');

    const isRed = ['♥', '♦'].includes(cardInfo.suit);
    const mainColor = cardInfo.isJoker ? '#e84118' : (isRed ? '#d63031' : '#1e272e');
    const rankStr = cardInfo.isJoker ? '★' : (cardInfo.rank || 'A');
    const suitStr = cardInfo.isJoker ? '🃏' : (cardInfo.suit || (isRed ? '♥' : '♠'));

    // 1. Crisp rounded card base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 320, 460);

    // Subtle ivory inner stock
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(10, 10, 300, 440);

    // 2. Ornate vintage borders
    ctx.strokeStyle = cardInfo.isJoker ? '#e84118' : (isRed ? '#e74c3c' : '#2c3e50');
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 288, 428);

    ctx.strokeStyle = '#d4af37'; // Antique gold pin-stripe
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 22, 276, 416);

    // Corner filigree flourishes
    ctx.fillStyle = '#d4af37';
    [[24, 24], [296, 24], [24, 436], [296, 436]].forEach(([fx, fy]) => {
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Top-Left Index (Rank & Suit)
    ctx.fillStyle = mainColor;
    ctx.font = '900 38px "Outfit", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(rankStr, 46, 56);

    ctx.font = '34px serif';
    ctx.fillText(suitStr, 46, 94);

    // 4. Bottom-Right Index (Inverted 180 degrees)
    ctx.save();
    ctx.translate(320 - 46, 460 - 56);
    ctx.rotate(Math.PI);
    ctx.font = '900 38px "Outfit", "Arial Black", sans-serif';
    ctx.fillText(rankStr, 0, 0);
    ctx.font = '34px serif';
    ctx.fillText(suitStr, 0, 38);
    ctx.restore();

    // 5. Center Motif Artwork
    ctx.save();
    ctx.translate(160, 230);

    // Decorative center frame
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-75, -95, 150, 190);

    if (cardInfo.isJoker) {
      // JOKER Special Artwork
      ctx.fillStyle = '#ff4757';
      ctx.font = 'bold 84px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🃏', 0, -15);

      ctx.fillStyle = '#2f3542';
      ctx.fillRect(-70, 45, 140, 32);
      ctx.fillStyle = '#ffd32a';
      ctx.font = 'bold 18px "Courier New", monospace';
      ctx.fillText('JOKER / WILD', 0, 66);
    } else {
      // Ace, King, Queen or other rank
      if (rankStr === 'K') {
        // King Crown & Crest
        ctx.fillStyle = '#f39c12';
        ctx.font = '52px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', 0, -42);

        ctx.fillStyle = mainColor;
        ctx.font = '900 86px "Outfit", "Arial Black", serif';
        ctx.fillText('K', 0, 24);

        ctx.fillStyle = '#7f8c8d';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('PAPAZ (KING)', 0, 72);
      } else if (rankStr === 'Q') {
        // Queen Tiara
        ctx.fillStyle = '#e056fd';
        ctx.font = '50px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💎', 0, -42);

        ctx.fillStyle = mainColor;
        ctx.font = '900 86px "Outfit", "Arial Black", serif';
        ctx.fillText('Q', 0, 24);

        ctx.fillStyle = '#7f8c8d';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('KIZ (QUEEN)', 0, 72);
      } else {
        // Ace (A)
        ctx.fillStyle = mainColor;
        ctx.font = '64px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(suitStr, 0, -38);

        ctx.font = '900 86px "Outfit", "Arial Black", serif';
        ctx.fillText('A', 0, 28);

        ctx.fillStyle = '#7f8c8d';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('AS (ACE)', 0, 72);
      }
    }
    ctx.restore();

    // 6. Challenged Turn Stamp: Crystal-clear Truth or Bluff Stamp!
    if (isChallengedTurn) {
      ctx.save();
      ctx.translate(160, 385);
      ctx.rotate(-0.06);

      if (isBluffCard) {
        // Red BLÖF stamp
        ctx.fillStyle = 'rgba(235, 47, 6, 0.94)';
        ctx.fillRect(-85, -20, 170, 40);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(-83, -18, 166, 36);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px "Outfit", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✖ YALAN (BLÖF)', 0, 0);
      } else {
        // Green DOĞRU stamp
        ctx.fillStyle = 'rgba(16, 172, 132, 0.94)';
        ctx.fillRect(-85, -20, 170, 40);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(-83, -18, 166, 36);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px "Outfit", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓ DOĞRU KART', 0, 0);
      }
      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    return texture;
  }

  setCameraMode(mode = 'table', seatIndex = 0) {
    let targetPos = new THREE.Vector3(0, 7.2, 4.4);
    let targetLook = new THREE.Vector3(0, 0.15, -0.75);

    if (mode === 'roulette') {
      const visualSeat = this.getVisualSeatIndex(seatIndex);
      if (visualSeat === 0) {
        // Player (YOU) - Direct intense POV looking down the barrel at your face
        targetPos = new THREE.Vector3(0, 1.9, 3.2);
        targetLook = new THREE.Vector3(0, 1.05, 2.15);
      } else if (visualSeat === 1) {
        // Left (West) - Cinematic framing
        targetPos = new THREE.Vector3(-0.9, 1.8, 1.3);
        targetLook = new THREE.Vector3(-2.35, 1.05, 0.0);
      } else if (visualSeat === 2) {
        // Top (North) - Cinematic framing
        targetPos = new THREE.Vector3(0.0, 1.8, -0.9);
        targetLook = new THREE.Vector3(0.0, 1.05, -2.35);
      } else if (visualSeat === 3) {
        // Right (East) - Cinematic framing
        targetPos = new THREE.Vector3(0.9, 1.8, 1.3);
        targetLook = new THREE.Vector3(2.35, 1.05, 0.0);
      }
    }

    const startPos = this.camera.position.clone();
    const startTime = performance.now();

    const moveCam = (now) => {
      const elapsed = (now - startTime) / 1000;
      const progress = Math.min(elapsed / 0.8, 1);
      const ease = 0.5 - Math.cos(progress * Math.PI) / 2;

      this.camera.position.lerpVectors(startPos, targetPos, ease);
      this.camera.lookAt(targetLook.x, targetLook.y, targetLook.z);

      if (progress < 1) {
        requestAnimationFrame(moveCam);
      }
    };
    requestAnimationFrame(moveCam);
  }

  onWindowResize() {
    if (!this.container || !this.camera || !this.renderer) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / height;
    this.camera.aspect = aspect;

    // Responsive FOV:
    // Mobile Portrait (Android / iPhone): aspect < 0.75 -> fov 56 to frame full poker table
    // Tablet Portrait (iPad): aspect < 1.05 -> fov 50
    // PC Desktop / iPad Landscape: aspect >= 1.05 -> fov 45
    if (aspect < 0.75) {
      this.camera.fov = 56;
    } else if (aspect < 1.05) {
      this.camera.fov = 50;
    } else {
      this.camera.fov = height <= 520 ? 48 : 45;
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    const maxPR = this.isMobile() ? 1.0 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPR));
  }

  animate() {
    if (!this.animating) return;
    // Use stored bound reference — never create a new function on every frame
    requestAnimationFrame(this._animateBound);

    // Gentle dust particle drift
    if (this.dustParticles) {
      this.dustParticles.rotation.y += 0.0006;
    }

    // Update fiery spark particles
    for (let i = this.sparkParticles.length - 1; i >= 0; i--) {
      const sp = this.sparkParticles[i];
      sp.mesh.position.add(sp.vel);
      sp.life -= sp.decay;
      sp.mesh.scale.multiplyScalar(0.96);
      sp.mesh.material.opacity = Math.max(0, sp.life);

      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        sp.mesh.material.dispose();
        this.sparkParticles.splice(i, 1);
      }
    }

    // Update smoke particles
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.mesh.position.add(p.vel);
      p.life -= 0.016;
      p.mesh.scale.multiplyScalar(1.025);
      p.mesh.material.opacity = Math.max(0, p.life * 0.7);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.smokeParticles.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.animating = false;
    window.removeEventListener('resize', this.onWindowResize.bind(this));
    if (this.renderer && this.renderer.domElement) {
      this.renderer.dispose();
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
