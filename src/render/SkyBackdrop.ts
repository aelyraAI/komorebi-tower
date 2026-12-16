import * as THREE from 'three';
import type { GamePhase, WeatherType } from '@core/types';
import { sampleWindField } from './SpringPhysics';
import { SLOT_3D, ThreeToonKit } from './ThreeToonKit';

interface PhasePalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  cityColor: number;
  cityWindowOpacity: number;
}

const PHASE_PALETTES: Record<GamePhase, PhasePalette> = {
  morning: {
    skyTop: 0x4ea8ee,
    skyMid: 0xaee3ff,
    skyHorizon: 0xfef3c7,
    hemiSky: 0xfff5e4,
    hemiGround: 0x90a9c0,
    hemiIntensity: 1.38,
    sunColor: 0xfff2d2,
    sunIntensity: 1.5,
    sunPos: [10, 14, 14],
    cityColor: 0xbad9ef,
    cityWindowOpacity: 0.14,
  },
  afternoon: {
    skyTop: 0x2f99eb,
    skyMid: 0x9ad8fc,
    skyHorizon: 0xf6f8e2,
    hemiSky: 0xffffff,
    hemiGround: 0x8aa2b8,
    hemiIntensity: 1.42,
    sunColor: 0xfff8e6,
    sunIntensity: 1.65,
    sunPos: [14, 18, 13],
    cityColor: 0xaad2ef,
    cityWindowOpacity: 0.10,
  },
  evening: {
    skyTop: 0x312e81,
    skyMid: 0xea6a47,
    skyHorizon: 0xfde047,
    hemiSky: 0xffb899,
    hemiGround: 0x4b4269,
    hemiIntensity: 1.25,
    sunColor: 0xffa65c,
    sunIntensity: 1.3,
    sunPos: [-12, 8, 12],
    cityColor: 0x4f4673,
    cityWindowOpacity: 0.65,
  },
  night: {
    skyTop: 0x0b1226,
    skyMid: 0x172544,
    skyHorizon: 0x2c3c63,
    hemiSky: 0x6f93d6,
    hemiGround: 0x1f293d,
    hemiIntensity: 0.92,
    sunColor: 0xbfdbfe,
    sunIntensity: 0.72,
    sunPos: [-9, 15, 11],
    cityColor: 0x1b2844,
    cityWindowOpacity: 0.92,
  },
};

interface CloudCluster {
  group: THREE.Group;
  speed: number;
  baseY: number;
}

interface SwayFoliageTarget {
  canopy: THREE.Group;
  puffs: Array<{ mesh: THREE.Object3D; baseRotZ: number; baseRotX: number; phase: number }>;
  phaseOffset: number;
}

interface StreetlampAccent {
  orbMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
  orbMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  poolMesh: THREE.Mesh;
}

interface SunbeamShaft {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseX: number;
  phase: number;
  baseOpacity: number;
}

const MAX_RAIN = 140;
const MAX_SAKURA = 65;

export class SkyBackdrop {
  public readonly group = new THREE.Group();
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly dirLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.DirectionalLight;

  private readonly kit: ThreeToonKit;
  private skyCanvas: HTMLCanvasElement;
  private skyTexture: THREE.CanvasTexture;
  private skyMaterial: THREE.MeshBasicMaterial;
  private skyPlane: THREE.Mesh;

  private celestialOrb: THREE.Mesh;
  private clouds: CloudCluster[] = [];
  private cityWindowsMat: THREE.MeshBasicMaterial;
  private cityBodyMat: THREE.MeshBasicMaterial;
  private neighborhoodGroup = new THREE.Group();
  private lastPlotWidth = -1;

  private swayTargets: SwayFoliageTarget[] = [];
  private streetlampAccents: StreetlampAccent[] = [];
  private houseWindowMats: THREE.MeshBasicMaterial[] = [];
  private sunbeamGroup = new THREE.Group();
  private sunbeamShafts: SunbeamShaft[] = [];
  private sunbeamTexture: THREE.CanvasTexture;
  private radialGlowTexture: THREE.CanvasTexture;

  private bushGeo: THREE.SphereGeometry;
  private bushMat: THREE.MeshToonMaterial;
  private lampOrbGeo: THREE.SphereGeometry;
  private lampHaloGeo: THREE.PlaneGeometry;
  private lampPoolGeo: THREE.CircleGeometry;
  private houseWinGeo: THREE.PlaneGeometry;
  private skylineGeoList: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private neighborhoodGeos: THREE.BufferGeometry[] = [];
  private neighborhoodMaterials: THREE.Material[] = [];
  private timeSec = 0;

  private rainMesh: THREE.InstancedMesh;
  private sakuraMesh: THREE.InstancedMesh;
  private rainDrops: Array<{ x: number; y: number; z: number; vy: number }> = [];
  private sakuraPetals: Array<{ x: number; y: number; z: number; vx: number; vy: number; rot: number }> = [];
  private dummy = new THREE.Object3D();

  private currentTop = new THREE.Color(PHASE_PALETTES.morning.skyTop);
  private currentMid = new THREE.Color(PHASE_PALETTES.morning.skyMid);
  private currentHor = new THREE.Color(PHASE_PALETTES.morning.skyHorizon);
  private targetTop = new THREE.Color();
  private targetMid = new THREE.Color();
  private targetHor = new THREE.Color();
  private targetHemiSky = new THREE.Color();
  private targetHemiGround = new THREE.Color();
  private targetSunCol = new THREE.Color();
  private targetCityCol = new THREE.Color();
  private lastGradientHash = '';

  constructor(kit: ThreeToonKit, scene: THREE.Scene) {
    this.kit = kit;
    this.group.name = 'SkyBackdrop';

    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x90a9c0, 1.38);
    scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff2d2, 1.5);
    this.dirLight.position.set(10, 14, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 60;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = 34;
    this.dirLight.shadow.camera.bottom = -10;
    this.dirLight.shadow.bias = -0.0005;
    scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0xc2e6ff, 0.42);
    this.fillLight.position.set(-12, 8, -8);
    scene.add(this.fillLight);

    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 4;
    this.skyCanvas.height = 256;
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;

    this.skyMaterial = new THREE.MeshBasicMaterial({ map: this.skyTexture, depthWrite: false });
    this.skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), this.skyMaterial);
    this.skyPlane.position.set(0, 18, -32);
    this.group.add(this.skyPlane);

    this.celestialOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    this.celestialOrb.position.set(14, 21, -26);
    this.group.add(this.celestialOrb);

    this.sunbeamTexture = this.createSunbeamTexture();
    this.radialGlowTexture = this.createRadialGlowTexture();
    this.bushGeo = new THREE.SphereGeometry(0.42, 10, 8);
    this.bushMat = new THREE.MeshToonMaterial({
      color: 0x5fb85b,
      gradientMap: this.kit.gradientMap,
    });
    this.lampOrbGeo = new THREE.SphereGeometry(0.24, 12, 10);
    this.lampHaloGeo = new THREE.PlaneGeometry(1.5, 1.5);
    this.lampPoolGeo = new THREE.CircleGeometry(1.45, 18);
    this.lampPoolGeo.rotateX(-Math.PI / 2);
    this.houseWinGeo = new THREE.PlaneGeometry(0.42, 0.44);

    this.cityBodyMat = new THREE.MeshBasicMaterial({ color: 0x94b2d4 });
    this.cityWindowsMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.15,
    });

    this.buildSkyline();
    this.buildClouds();
    this.buildEarthAndSidewalk();
    this.group.add(this.neighborhoodGroup);
    this.buildKomorebiSunbeams();
    this.group.add(this.sunbeamGroup);

    // Rain & Sakura InstancedMeshes
    const rainGeo = new THREE.BoxGeometry(0.035, 0.65, 0.035);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.55,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, MAX_RAIN);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.group.add(this.rainMesh);

    const petalGeo = new THREE.PlaneGeometry(0.18, 0.13);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    this.sakuraMesh = new THREE.InstancedMesh(petalGeo, petalMat, MAX_SAKURA);
    this.sakuraMesh.frustumCulled = false;
    this.sakuraMesh.visible = false;
    this.group.add(this.sakuraMesh);

    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 28,
        z: -3 + Math.random() * 10,
        vy: 18 + Math.random() * 10,
      });
    }
    for (let i = 0; i < MAX_SAKURA; i++) {
      this.sakuraPetals.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 26,
        z: -2 + Math.random() * 9,
        vx: -1.6 - Math.random() * 1.4,
        vy: -1.2 - Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
      });
    }

    this.redrawSkyGradient();
  }

  private buildSkyline(): void {
    const skyline = new THREE.Group();
    skyline.name = 'Skyline';

    // Distant soft mountain / hill silhouettes at z = -29
    const hillMat = new THREE.MeshBasicMaterial({ color: 0xa5c8e4, transparent: true, opacity: 0.48 });
    this.ownedMaterials.push(hillMat);
    const hills: Array<[number, number, number, number]> = [
      [-26, 5.2, 24, 1.0],
      [-6, 6.4, 28, 1.0],
      [16, 5.8, 26, 1.0],
      [34, 4.6, 22, 1.0],
    ];
    for (const [hx, hr, hw] of hills) {
      const hillGeo = new THREE.ConeGeometry(hw * 0.5, hr * 2.1, 4);
      hillGeo.scale(1.4, 1, 0.25);
      this.skylineGeoList.push(hillGeo);
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, hr * 0.6 - 0.5, -28.5);
      hill.rotation.y = 0.45;
      skyline.add(hill);
    }

    // Main skyline silhouettes + rooftop spires, penthouses, and lit windows
    const buildings: Array<[number, number, number, boolean]> = [
      [-31, 8.2, 4.4, false],
      [-25, 11.4, 4.8, true],
      [-19, 6.8, 4.2, false],
      [-13, 10.2, 5.0, false],
      [-6, 6.1, 4.4, false],
      [1, 7.6, 4.6, true],
      [8, 11.6, 5.2, false],
      [15, 7.4, 4.5, false],
      [21, 12.8, 4.9, true],
      [28, 8.4, 4.2, false],
      [34, 9.6, 4.6, false],
    ];
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    this.ownedMaterials.push(beaconMat);

    for (const [bx, bh, bw, hasSpire] of buildings) {
      const bGeo = new THREE.BoxGeometry(bw, bh, 3.0);
      this.skylineGeoList.push(bGeo);
      const mesh = new THREE.Mesh(bGeo, this.cityBodyMat);
      mesh.position.set(bx, bh * 0.5 - 0.5, -22);
      skyline.add(mesh);

      // Rooftop mechanical crown
      const capGeo = new THREE.BoxGeometry(bw * 0.58, 0.7, 1.8);
      this.skylineGeoList.push(capGeo);
      const cap = new THREE.Mesh(capGeo, this.cityBodyMat);
      cap.position.set(bx, bh - 0.15, -22);
      skyline.add(cap);

      if (hasSpire) {
        const spireGeo = new THREE.CylinderGeometry(0.05, 0.1, 2.8, 6);
        this.skylineGeoList.push(spireGeo);
        const spire = new THREE.Mesh(spireGeo, this.cityBodyMat);
        spire.position.set(bx, bh + 1.5, -22);
        skyline.add(spire);

        const tipGeo = new THREE.SphereGeometry(0.14, 8, 8);
        this.skylineGeoList.push(tipGeo);
        const tip = new THREE.Mesh(tipGeo, beaconMat);
        tip.position.set(bx, bh + 2.95, -22);
        skyline.add(tip);
      }

      const cols = 3;
      const rows = Math.max(2, Math.floor(bh / 2.2));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const winGeo = new THREE.PlaneGeometry(0.46, 0.64);
          this.skylineGeoList.push(winGeo);
          const win = new THREE.Mesh(winGeo, this.cityWindowsMat);
          win.position.set(bx + (c - 1) * 1.12, 1.1 + r * 1.85, -20.45);
          skyline.add(win);
        }
      }
    }

    // Mid-ground urban townhomes & billboards at z = -14 for rich depth parallax
    const midMat = new THREE.MeshBasicMaterial({ color: 0xc2d5e8, transparent: true, opacity: 0.72 });
    this.ownedMaterials.push(midMat);
    const midBuildings: Array<[number, number, number]> = [
      [-23, 4.4, 3.6],
      [-15, 5.2, 3.8],
      [14, 4.8, 3.6],
      [22, 5.5, 4.0],
    ];
    for (const [mx, mh, mw] of midBuildings) {
      const mGeo = new THREE.BoxGeometry(mw, mh, 2.2);
      this.skylineGeoList.push(mGeo);
      const mMesh = new THREE.Mesh(mGeo, midMat);
      mMesh.position.set(mx, mh * 0.5 - 0.3, -14.5);
      skyline.add(mMesh);
    }

    this.group.add(skyline);
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.kit.gradientMap,
    });
    const specs: Array<[number, number, number, number]> = [
      [-18, 16.5, 1.0, 0.42],
      [-4, 21.0, 1.25, 0.30],
      [12, 18.0, 0.92, 0.36],
      [24, 22.5, 1.15, 0.25],
    ];
    for (const [cx, cy, sc, spd] of specs) {
      const g = new THREE.Group();
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 1.35],
        [-1.1, -0.25, 0.1, 0.95],
        [1.15, -0.2, -0.1, 1.0],
        [0.45, 0.45, 0.1, 0.9],
      ];
      for (const [px, py, pz, r] of puffs) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
        s.position.set(px, py, pz);
        g.add(s);
      }
      g.scale.setScalar(sc);
      g.position.set(cx, cy, -13);
      this.group.add(g);
      this.clouds.push({ group: g, speed: spd, baseY: cy });
    }
  }

  private buildEarthAndSidewalk(): void {
    // Subterranean earth slab beneath sidewalk
    const earthMat = new THREE.MeshToonMaterial({
      color: 0x3b2c25,
      gradientMap: this.kit.gradientMap,
    });
    const earth = new THREE.Mesh(new THREE.BoxGeometry(110, 14, 18), earthMat);
    earth.position.set(0, -7.18, -4);
    earth.receiveShadow = true;
    this.group.add(earth);

    // Sidewalk apron at y = -0.18..0
    const walkMat = new THREE.MeshToonMaterial({
      color: 0xe6ded2,
      gradientMap: this.kit.gradientMap,
    });
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(110, 0.32, 14), walkMat);
    sidewalk.position.set(0, -0.16, -1.5);
    sidewalk.receiveShadow = true;
    this.group.add(sidewalk);

    // Lawn/curb accent strip behind building
    const lawnMat = new THREE.MeshToonMaterial({
      color: 0x86c76d,
      gradientMap: this.kit.gradientMap,
    });
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(110, 0.12, 9), lawnMat);
    lawn.position.set(0, -0.02, -7.5);
    lawn.receiveShadow = true;
    this.group.add(lawn);
  }

  private createSunbeamTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const horiz = ctx.createLinearGradient(0, 0, 128, 0);
      horiz.addColorStop(0, 'rgba(255,255,255,0)');
      horiz.addColorStop(0.28, 'rgba(255,255,255,0.45)');
      horiz.addColorStop(0.5, 'rgba(255,255,255,1)');
      horiz.addColorStop(0.72, 'rgba(255,255,255,0.45)');
      horiz.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = horiz;
      ctx.fillRect(0, 0, 128, 256);

      ctx.globalCompositeOperation = 'destination-in';
      const vert = ctx.createLinearGradient(0, 0, 0, 256);
      vert.addColorStop(0, 'rgba(255,255,255,0)');
      vert.addColorStop(0.22, 'rgba(255,255,255,0.9)');
      vert.addColorStop(0.75, 'rgba(255,255,255,0.45)');
      vert.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = vert;
      ctx.fillRect(0, 0, 128, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createRadialGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255, 245, 200, 1)');
      grad.addColorStop(0.32, 'rgba(255, 215, 130, 0.55)');
      grad.addColorStop(0.7, 'rgba(255, 185, 90, 0.14)');
      grad.addColorStop(1, 'rgba(255, 185, 90, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildKomorebiSunbeams(): void {
    this.sunbeamGroup.name = 'KomorebiSunbeams';
    const specs: Array<[number, number, number, number, number, number]> = [
      [-10.5, 13.5, -3.5, 4.6, 32, 0.12],
      [-2.5, 14.5, -2.0, 3.8, 34, 0.15],
      [5.5, 14.0, 1.45, 3.4, 33, 0.13],
      [12.5, 13.0, -4.0, 4.4, 30, 0.11],
    ];
    for (let i = 0; i < specs.length; i++) {
      const [bx, by, bz, w, h, baseOpacity] = specs[i];
      const mat = new THREE.MeshBasicMaterial({
        map: this.sunbeamTexture,
        color: 0xfff3c4,
        transparent: true,
        opacity: baseOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.ownedMaterials.push(mat);
      const geo = new THREE.PlaneGeometry(w, h);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(bx, by, bz);
      mesh.rotation.z = -0.36;
      mesh.renderOrder = 3;
      this.sunbeamGroup.add(mesh);
      this.sunbeamShafts.push({
        mesh,
        material: mat,
        baseX: bx,
        phase: i * 1.4,
        baseOpacity,
      });
    }
  }

  private attachTreeWindRig(treeRoot: THREE.Group, phaseOffset: number): void {
    const canopyNodes: THREE.Object3D[] = [];
    treeRoot.traverse((child) => {
      if (/^TP\d/.test(child.name)) {
        canopyNodes.push(child);
      }
    });

    const canopyPivot = new THREE.Group();
    canopyPivot.name = 'TreeCanopyPivot';
    const pivotY = 1.75;
    canopyPivot.position.set(0, pivotY, 0);

    const puffs: SwayFoliageTarget['puffs'] = [];
    if (canopyNodes.length > 0 && canopyNodes[0].parent) {
      const protoParent = canopyNodes[0].parent;
      protoParent.add(canopyPivot);
      for (let i = 0; i < canopyNodes.length; i++) {
        const node = canopyNodes[i];
        node.position.y -= pivotY;
        canopyPivot.add(node);
        puffs.push({
          mesh: node,
          baseRotZ: node.rotation.z,
          baseRotX: node.rotation.x,
          phase: phaseOffset + i * 0.65,
        });
      }
      this.swayTargets.push({ canopy: canopyPivot, puffs, phaseOffset });
    } else {
      treeRoot.add(canopyPivot);
      this.swayTargets.push({ canopy: treeRoot, puffs, phaseOffset });
    }
  }

  private createBush(x: number, z: number, scale: number, phaseOffset: number): void {
    const bushRoot = new THREE.Group();
    bushRoot.name = 'Prop_Bush';
    bushRoot.position.set(x, 0, z);
    bushRoot.scale.setScalar(scale);

    const canopy = new THREE.Group();
    const puffs: SwayFoliageTarget['puffs'] = [];
    const offsets: Array<[number, number, number, number]> = [
      [0, 0.34, 0, 1.0],
      [-0.36, 0.26, 0.08, 0.78],
      [0.36, 0.25, -0.06, 0.82],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [px, py, pz, s] = offsets[i];
      const puff = new THREE.Mesh(this.bushGeo, this.bushMat);
      puff.position.set(px, py, pz);
      puff.scale.setScalar(s);
      puff.castShadow = true;
      puff.receiveShadow = true;
      canopy.add(puff);
      puffs.push({ mesh: puff, baseRotZ: 0, baseRotX: 0, phase: phaseOffset + i * 0.8 });
    }
    bushRoot.add(canopy);
    this.neighborhoodGroup.add(bushRoot);
    this.swayTargets.push({ canopy, puffs, phaseOffset });
  }

  private attachStreetlampGlow(lampRoot: THREE.Group): void {
    const globe = lampRoot.getObjectByName('Globe');
    const orbPos = globe ? globe.position.clone() : new THREE.Vector3(0, 2.68, 0);

    const orbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 1.15, 0.6),
      transparent: true,
      opacity: 0,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTexture,
      color: 0xffd27d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTexture,
      color: 0xffc864,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.neighborhoodMaterials.push(orbMat, haloMat, poolMat);

    const orbMesh = new THREE.Mesh(this.lampOrbGeo, orbMat);
    orbMesh.position.copy(orbPos);
    orbMesh.visible = false;
    (globe?.parent ?? lampRoot).add(orbMesh);

    const haloMesh = new THREE.Mesh(this.lampHaloGeo, haloMat);
    haloMesh.position.set(orbPos.x, orbPos.y, orbPos.z + 0.18);
    haloMesh.visible = false;
    (globe?.parent ?? lampRoot).add(haloMesh);

    const poolMesh = new THREE.Mesh(this.lampPoolGeo, poolMat);
    poolMesh.position.set(0, 0.018, 0);
    poolMesh.visible = false;
    lampRoot.add(poolMesh);

    this.streetlampAccents.push({
      orbMat,
      haloMat,
      poolMat,
      orbMesh,
      haloMesh,
      poolMesh,
    });
  }

  private attachHouseWindowGlow(houseRoot: THREE.Group, isShopfront = false): void {
    const winPositions: Array<[number, number, number]> = isShopfront
      ? [
          [-0.75, 2.75, -1.16],
          [0.75, 2.75, -1.16],
          [-0.42, 0.85, -1.16],
        ]
      : [
          [-0.65, 1.75, -1.15],
          [0.65, 1.75, -1.15],
        ];
    for (const [wx, wy, wz] of winPositions) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.22, 0.96, 0.45),
        transparent: true,
        opacity: 0,
      });
      this.neighborhoodMaterials.push(mat);
      const pane = new THREE.Mesh(this.houseWinGeo, mat);
      pane.position.set(wx, wy, Math.abs(wz));
      houseRoot.add(pane);
      this.houseWindowMats.push(mat);
    }
  }

  private createSidewalkStreetFurniture(halfW: number): void {
    // 1. Cozy Japanese Jidohanbaiki (vending machine) beside left tree
    const vmGroup = new THREE.Group();
    vmGroup.position.set(-halfW - 3.35, 0, 1.45);
    const bodyGeo = new THREE.BoxGeometry(0.72, 1.42, 0.56);
    const dispGeo = new THREE.PlaneGeometry(0.54, 0.62);
    this.neighborhoodGeos.push(bodyGeo, dispGeo);
    const bodyMat = new THREE.MeshToonMaterial({ color: 0xef4444, gradientMap: this.kit.gradientMap });
    const dispMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    this.neighborhoodMaterials.push(bodyMat, dispMat);
    const vmBody = new THREE.Mesh(bodyGeo, bodyMat);
    vmBody.position.y = 0.71;
    vmBody.castShadow = true;
    const vmDisp = new THREE.Mesh(dispGeo, dispMat);
    vmDisp.position.set(0, 0.94, 0.29);
    vmGroup.add(vmBody, vmDisp);
    this.neighborhoodGroup.add(vmGroup);

    // 2. Wooden anime park bench + postbox beside right shopfront
    const benchGroup = new THREE.Group();
    benchGroup.position.set(halfW + 3.1, 0, 1.42);
    const seatGeo = new THREE.BoxGeometry(1.18, 0.1, 0.44);
    const backGeo = new THREE.BoxGeometry(1.18, 0.34, 0.08);
    const legGeo = new THREE.BoxGeometry(0.08, 0.42, 0.4);
    this.neighborhoodGeos.push(seatGeo, backGeo, legGeo);
    const woodMat = new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap: this.kit.gradientMap });
    const ironMat = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: this.kit.gradientMap });
    this.neighborhoodMaterials.push(woodMat, ironMat);
    const seat = new THREE.Mesh(seatGeo, woodMat);
    seat.position.y = 0.4;
    const back = new THREE.Mesh(backGeo, woodMat);
    back.position.set(0, 0.68, -0.18);
    const legL = new THREE.Mesh(legGeo, ironMat);
    legL.position.set(-0.48, 0.21, 0);
    const legR = new THREE.Mesh(legGeo, ironMat);
    legR.position.set(0.48, 0.21, 0);
    benchGroup.add(seat, back, legL, legR);
    this.neighborhoodGroup.add(benchGroup);

    // 3. Cute red round mailbox
    const postGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.98, 12);
    const capGeo = new THREE.SphereGeometry(0.18, 12, 8);
    this.neighborhoodGeos.push(postGeo, capGeo);
    const post = new THREE.Mesh(postGeo, bodyMat);
    post.position.set(halfW + 1.15, 0.49, 1.65);
    post.castShadow = true;
    const postCap = new THREE.Mesh(capGeo, bodyMat);
    postCap.position.set(halfW + 1.15, 0.98, 1.65);
    this.neighborhoodGroup.add(post, postCap);
  }

  private rebuildNeighborhood(plotWidth: number): void {
    if (this.lastPlotWidth === plotWidth) return;
    this.lastPlotWidth = plotWidth;

    while (this.neighborhoodGroup.children.length > 0) {
      this.neighborhoodGroup.remove(this.neighborhoodGroup.children[0]);
    }
    for (const geo of this.neighborhoodGeos) {
      geo.dispose();
    }
    for (const mat of this.neighborhoodMaterials) {
      mat.dispose();
    }
    this.neighborhoodGeos = [];
    this.neighborhoodMaterials = [];
    this.swayTargets = [];
    this.streetlampAccents = [];
    this.houseWindowMats = [];

    const halfW = plotWidth * SLOT_3D * 0.5;
    const placements: Array<{ prefab: string; x: number; z: number; scale?: number; rotY?: number }> = [
      { prefab: 'Prop_HouseA', x: -halfW - 4.8, z: -0.55, scale: 0.98, rotY: 0.08 },
      { prefab: 'Prop_HouseB', x: halfW + 4.8, z: -0.55, scale: 0.98, rotY: -0.08 },
      { prefab: 'Prop_Tree', x: -halfW - 1.55, z: 0.55, scale: 1.0 },
      { prefab: 'Prop_Tree', x: halfW + 1.55, z: 0.55, scale: 1.0 },
      { prefab: 'Prop_Tree', x: -halfW - 7.8, z: -1.1, scale: 1.14 },
      { prefab: 'Prop_Tree', x: halfW + 7.8, z: -1.1, scale: 1.14 },
      { prefab: 'Prop_Streetlamp', x: -halfW - 2.35, z: 1.35, scale: 0.95 },
      { prefab: 'Prop_Streetlamp', x: halfW + 2.35, z: 1.35, scale: 0.95 },
    ];

    let treeIdx = 0;
    for (const p of placements) {
      const obj = this.kit.clonePrefab(p.prefab);
      if (!obj) continue;
      obj.position.set(p.x, 0, p.z);
      if (p.scale) obj.scale.setScalar(p.scale);
      if (p.rotY) obj.rotation.y = p.rotY;
      this.neighborhoodGroup.add(obj);

      if (p.prefab === 'Prop_Tree') {
        this.attachTreeWindRig(obj, treeIdx * 1.17);
        treeIdx++;
      } else if (p.prefab === 'Prop_Streetlamp') {
        this.attachStreetlampGlow(obj);
      } else if (p.prefab === 'Prop_HouseA') {
        this.attachHouseWindowGlow(obj, false);
      } else if (p.prefab === 'Prop_HouseB') {
        this.attachHouseWindowGlow(obj, true);
      }
    }

    this.createSidewalkStreetFurniture(halfW);

    // Flanking sidewalk bushes that sway with the same wind field
    this.createBush(-halfW - 2.9, 0.85, 0.92, 0.5);
    this.createBush(halfW + 2.9, 0.85, 0.95, 1.8);
    this.createBush(-halfW - 6.3, 0.35, 1.05, 2.7);
    this.createBush(halfW + 6.3, 0.35, 1.0, 3.6);
  }

  private redrawSkyGradient(): void {
    const hash = `${this.currentTop.getHexString()}_${this.currentMid.getHexString()}_${this.currentHor.getHexString()}`;
    if (hash === this.lastGradientHash) return;
    this.lastGradientHash = hash;

    const ctx = this.skyCanvas.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${this.currentTop.getHexString()}`);
    grad.addColorStop(0.55, `#${this.currentMid.getHexString()}`);
    grad.addColorStop(1, `#${this.currentHor.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
    this.skyTexture.needsUpdate = true;
  }

  public update(
    phase: GamePhase,
    weather: WeatherType,
    plotWidth: number,
    dtSec: number,
    camX: number,
    camY: number,
  ): void {
    const dt = Math.min(0.05, Math.max(0, dtSec));
    this.timeSec += dt;
    this.rebuildNeighborhood(plotWidth);

    // Keep background plane & orb loosely centered with camera parallax
    this.skyPlane.position.x = camX * 0.85;
    this.skyPlane.position.y = Math.max(12, camY * 0.7 + 10);

    const pal = PHASE_PALETTES[phase];
    const blend = Math.min(1, dt * 1.8);

    this.targetTop.setHex(pal.skyTop);
    this.targetMid.setHex(pal.skyMid);
    this.targetHor.setHex(pal.skyHorizon);
    this.currentTop.lerp(this.targetTop, blend);
    this.currentMid.lerp(this.targetMid, blend);
    this.currentHor.lerp(this.targetHor, blend);
    this.redrawSkyGradient();

    this.targetHemiSky.setHex(pal.hemiSky);
    this.targetHemiGround.setHex(pal.hemiGround);
    this.hemiLight.color.lerp(this.targetHemiSky, blend);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, blend);
    this.hemiLight.intensity += (pal.hemiIntensity - this.hemiLight.intensity) * blend;

    this.targetSunCol.setHex(pal.sunColor);
    this.dirLight.color.lerp(this.targetSunCol, blend);
    this.dirLight.intensity += (pal.sunIntensity - this.dirLight.intensity) * blend;
    this.dirLight.position.x += (pal.sunPos[0] - this.dirLight.position.x) * blend;
    this.dirLight.position.y += (pal.sunPos[1] - this.dirLight.position.y) * blend;
    this.dirLight.position.z += (pal.sunPos[2] - this.dirLight.position.z) * blend;

    this.targetCityCol.setHex(pal.cityColor);
    this.cityBodyMat.color.lerp(this.targetCityCol, blend);
    this.cityWindowsMat.opacity += (pal.cityWindowOpacity - this.cityWindowsMat.opacity) * blend;

    const orbMat = this.celestialOrb.material as THREE.MeshBasicMaterial;
    if (phase === 'night') {
      orbMat.color.setRGB(1.12, 1.16, 1.25);
    } else if (phase === 'evening') {
      orbMat.color.setRGB(1.35, 0.75, 0.35);
    } else {
      orbMat.color.setRGB(1.22, 1.15, 0.72);
    }
    this.celestialOrb.position.set(
      camX * 0.7 + pal.sunPos[0] * 0.9,
      Math.max(14, camY * 0.6 + pal.sunPos[1] * 0.75),
      -26,
    );

    // Multi-frequency organic wind sway on flanking trees & bushes
    for (let i = 0; i < this.swayTargets.length; i++) {
      const target = this.swayTargets[i];
      const wind = sampleWindField(this.timeSec, weather, target.phaseOffset);
      target.canopy.rotation.z = -wind.swayPrimary * 0.085 - wind.slantRad * 0.45;
      target.canopy.rotation.x = wind.swaySecondary * 0.045;
      for (const puff of target.puffs) {
        const localWind = sampleWindField(this.timeSec, weather, puff.phase);
        puff.mesh.rotation.z = puff.baseRotZ - localWind.swaySecondary * 0.055;
        puff.mesh.rotation.x = puff.baseRotX + localWind.swayPrimary * 0.035;
      }
    }

    // Cloud breeze drift coupled with wind field
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const wind = sampleWindField(this.timeSec, weather, i * 1.15);
      c.group.position.x += (c.speed + Math.max(-0.08, wind.gustX * 0.32)) * dt;
      c.group.position.y =
        c.baseY + Math.sin(this.timeSec * 0.6 + c.speed * 10) * 0.25 + wind.swaySecondary * 0.07;
      if (c.group.position.x > 34) {
        c.group.position.x = -34;
      }
    }

    // Warm angled "Komorebi" sunbeam shafts (morning/afternoon + warm dusk)
    const beamMult =
      weather === 'rainy'
        ? 0.12
        : phase === 'morning'
          ? 1.0
          : phase === 'afternoon'
            ? 0.85
            : phase === 'evening'
              ? 0.65
              : 0.0;
    const beamHex = phase === 'evening' ? 0xff9a52 : phase === 'afternoon' ? 0xfff8dc : 0xfff3c4;
    for (const shaft of this.sunbeamShafts) {
      const shimmer = 0.82 + 0.18 * Math.sin(this.timeSec * 0.75 + shaft.phase);
      const targetOpacity = shaft.baseOpacity * beamMult * shimmer;
      shaft.material.opacity += (targetOpacity - shaft.material.opacity) * Math.min(1, dt * 2.5);
      shaft.material.color.setHex(beamHex);
      shaft.mesh.position.x =
        shaft.baseX + camX * 0.35 + Math.sin(this.timeSec * 0.3 + shaft.phase) * 0.45;
      shaft.mesh.visible = shaft.material.opacity > 0.004;
    }

    // Glowing warm streetlight orbs & neighborhood house windows at evening/night
    const lampStrength =
      phase === 'night' ? 1.0 : phase === 'evening' ? 0.82 : weather === 'rainy' ? 0.28 : 0.0;
    for (const lamp of this.streetlampAccents) {
      lamp.orbMat.opacity += (lampStrength - lamp.orbMat.opacity) * Math.min(1, dt * 3.0);
      lamp.haloMat.opacity += (lampStrength * 0.52 - lamp.haloMat.opacity) * Math.min(1, dt * 3.0);
      lamp.poolMat.opacity += (lampStrength * 0.34 - lamp.poolMat.opacity) * Math.min(1, dt * 3.0);
      const show = lamp.orbMat.opacity > 0.02;
      lamp.orbMesh.visible = show;
      lamp.haloMesh.visible = show;
      lamp.poolMesh.visible = show;
      if (show) {
        const pulse = 0.94 + 0.06 * Math.sin(this.timeSec * 2.2);
        lamp.orbMat.color.setRGB(1.42 * pulse, 1.15 * pulse, 0.58 * pulse);
      }
    }
    const houseWinTarget = phase === 'night' ? 0.88 : phase === 'evening' ? 0.65 : 0.05;
    for (const wMat of this.houseWindowMats) {
      wMat.opacity += (houseWinTarget - wMat.opacity) * Math.min(1, dt * 2.5);
    }

    // Weather particles
    const globalWind = sampleWindField(this.timeSec, weather, 0);
    this.rainMesh.visible = weather === 'rainy';
    if (weather === 'rainy') {
      const windDriftX = -2.4 - globalWind.gustX * 1.4;
      const rainTilt = -0.14 - globalWind.slantRad * 0.35;
      for (let i = 0; i < MAX_RAIN; i++) {
        const drop = this.rainDrops[i];
        drop.y -= drop.vy * dt;
        drop.x += windDriftX * dt;
        if (drop.y < -1) {
          drop.y = 26 + Math.random() * 6;
          drop.x = camX + (Math.random() - 0.5) * 44;
        }
        this.dummy.position.set(drop.x, drop.y, drop.z);
        this.dummy.rotation.set(0, 0, rainTilt);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    this.sakuraMesh.visible = weather === 'sakura';
    if (weather === 'sakura') {
      for (let i = 0; i < MAX_SAKURA; i++) {
        const p = this.sakuraPetals[i];
        const wind = sampleWindField(this.timeSec, weather, i * 0.37);
        p.x += (p.vx - wind.gustX * 1.2) * dt;
        p.y += (p.vy + wind.swaySecondary * 0.2) * dt;
        p.rot += 2.1 * dt;
        if (p.y < -0.5) {
          p.y = 24 + Math.random() * 5;
          p.x = camX + (Math.random() - 0.5) * 44 + 8;
        }
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(p.rot, p.rot * 0.7, wind.slantRad + Math.sin(p.rot));
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.sakuraMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.sakuraMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.skyTexture.dispose();
    this.skyMaterial.dispose();
    this.sunbeamTexture.dispose();
    this.radialGlowTexture.dispose();
    this.bushGeo.dispose();
    this.bushMat.dispose();
    this.lampOrbGeo.dispose();
    this.lampHaloGeo.dispose();
    this.lampPoolGeo.dispose();
    this.houseWinGeo.dispose();
    for (const shaft of this.sunbeamShafts) {
      shaft.mesh.geometry.dispose();
    }
    for (const geo of this.skylineGeoList) geo.dispose();
    for (const geo of this.neighborhoodGeos) geo.dispose();
    for (const mat of this.ownedMaterials) mat.dispose();
    for (const mat of this.neighborhoodMaterials) mat.dispose();
    this.cityBodyMat.dispose();
    this.cityWindowsMat.dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.sakuraMesh.geometry.dispose();
    (this.sakuraMesh.material as THREE.Material).dispose();
  }
}
