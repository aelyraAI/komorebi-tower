import * as THREE from 'three';
import type { GamePhase, WeatherType } from '@core/types';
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
    const buildings = [
      [-28, 7.5, 4.4], [-22, 9.5, 4.8], [-16, 6.2, 4.2], [-10, 8.8, 5.0],
      [-4, 5.4, 4.4], [3, 6.0, 4.6], [10, 9.2, 5.2], [17, 7.0, 4.5],
      [23, 9.8, 4.9], [29, 6.8, 4.2],
    ];
    for (const [bx, bh, bw] of buildings) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 3.0), this.cityBodyMat);
      mesh.position.set(bx, bh * 0.5 - 0.5, -22);
      skyline.add(mesh);

      const cols = 2;
      const rows = Math.max(2, Math.floor(bh / 2.6));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), this.cityWindowsMat);
          win.position.set(bx + (c - 0.5) * 1.25, 1.1 + r * 2.0, -20.45);
          skyline.add(win);
        }
      }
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

  private rebuildNeighborhood(plotWidth: number): void {
    if (this.lastPlotWidth === plotWidth) return;
    this.lastPlotWidth = plotWidth;

    while (this.neighborhoodGroup.children.length > 0) {
      this.neighborhoodGroup.remove(this.neighborhoodGroup.children[0]);
    }

    const halfW = plotWidth * SLOT_3D * 0.5;
    const placements: Array<{ prefab: string; x: number; z: number; scale?: number; rotY?: number }> = [
      { prefab: 'Prop_HouseA', x: -halfW - 4.6, z: -0.6, scale: 0.96, rotY: 0.08 },
      { prefab: 'Prop_HouseA', x: halfW + 4.6, z: -0.6, scale: 0.96, rotY: -0.08 },
      { prefab: 'Prop_Tree', x: -halfW - 1.55, z: 0.55, scale: 1.0 },
      { prefab: 'Prop_Tree', x: halfW + 1.55, z: 0.55, scale: 1.0 },
      { prefab: 'Prop_Tree', x: -halfW - 7.4, z: -1.1, scale: 1.12 },
      { prefab: 'Prop_Tree', x: halfW + 7.4, z: -1.1, scale: 1.12 },
      { prefab: 'Prop_Streetlamp', x: -halfW - 2.3, z: 1.35, scale: 0.95 },
      { prefab: 'Prop_Streetlamp', x: halfW + 2.3, z: 1.35, scale: 0.95 },
    ];

    for (const p of placements) {
      const obj = this.kit.clonePrefab(p.prefab);
      if (!obj) continue;
      obj.position.set(p.x, 0, p.z);
      if (p.scale) obj.scale.setScalar(p.scale);
      if (p.rotY) obj.rotation.y = p.rotY;
      this.neighborhoodGroup.add(obj);
    }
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
    this.rebuildNeighborhood(plotWidth);

    // Keep background plane & orb loosely centered with camera parallax
    this.skyPlane.position.x = camX * 0.85;
    this.skyPlane.position.y = Math.max(12, camY * 0.7 + 10);

    const pal = PHASE_PALETTES[phase];
    const blend = Math.min(1, dtSec * 1.8);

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
    orbMat.color.setHex(phase === 'night' ? 0xf8fafc : phase === 'evening' ? 0xff8c42 : 0xfef08a);
    this.celestialOrb.position.set(
      camX * 0.7 + pal.sunPos[0] * 0.9,
      Math.max(14, camY * 0.6 + pal.sunPos[1] * 0.75),
      -26,
    );

    const nowSec = performance.now() * 0.001;
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dtSec;
      c.group.position.y = c.baseY + Math.sin(nowSec * 0.6 + c.speed * 10) * 0.25;
      if (c.group.position.x > 34) {
        c.group.position.x = -34;
      }
    }

    // Weather particles
    this.rainMesh.visible = weather === 'rainy';
    if (weather === 'rainy') {
      for (let i = 0; i < MAX_RAIN; i++) {
        const drop = this.rainDrops[i];
        drop.y -= drop.vy * dtSec;
        drop.x -= 2.4 * dtSec;
        if (drop.y < -1) {
          drop.y = 26 + Math.random() * 6;
          drop.x = camX + (Math.random() - 0.5) * 44;
        }
        this.dummy.position.set(drop.x, drop.y, drop.z);
        this.dummy.rotation.set(0, 0, -0.14);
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
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.rot += 2.1 * dtSec;
        if (p.y < -0.5) {
          p.y = 24 + Math.random() * 5;
          p.x = camX + (Math.random() - 0.5) * 44 + 8;
        }
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(p.rot, p.rot * 0.7, Math.sin(p.rot));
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
    this.cityBodyMat.dispose();
    this.cityWindowsMat.dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.sakuraMesh.geometry.dispose();
    (this.sakuraMesh.material as THREE.Material).dispose();
  }
}
