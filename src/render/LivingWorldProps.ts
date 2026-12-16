import * as THREE from 'three';
import type { EngineSnapshot, GamePhase, WeatherType } from '@core/types';
import { sampleWindField } from './SpringPhysics';
import { FLOOR_3D, SLOT_3D, ThreeToonKit } from './ThreeToonKit';

interface VehicleActor {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  dir: 1 | -1;
  laneZ: number;
  speed: number;
  x: number;
  phase: number;
  headlightMat: THREE.MeshBasicMaterial;
  taillightMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

interface SwallowActor {
  root: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  x: number;
  baseY: number;
  z: number;
  speed: number;
  phase: number;
  baseScale: number;
}

interface FireflyActor {
  x: number;
  y: number;
  z: number;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  phase: number;
  speed: number;
}

interface RippleSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  z: number;
  maxScale: number;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface SakuraPetalState {
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  phase: number;
  scale: number;
}

const MAX_RIPPLES = 34;
const MAX_FIREFLIES = 28;
const MAX_SAKURA_PETALS = 36;
const ROAD_WRAP_HALF_SPAN = 38;

export class LivingWorldProps {
  public readonly group = new THREE.Group();

  private readonly kit: ThreeToonKit;
  private timeSec = 0;
  private rippleSpawnAccum = 0;

  private vehicles: VehicleActor[] = [];
  private subwayGroup: THREE.Group | null = null;
  private subwayX = -11;
  private swallows: SwallowActor[] = [];
  private fireflies: FireflyActor[] = [];
  private fireflyMesh: THREE.InstancedMesh;
  private fireflyMat: THREE.MeshBasicMaterial;

  private ripples: RippleSlot[] = [];
  private sharedRippleGeo: THREE.RingGeometry;

  private sakuraPetals: SakuraPetalState[] = [];
  private sakuraMesh: THREE.InstancedMesh;
  private sakuraMat: THREE.MeshBasicMaterial;

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];
  private dummy = new THREE.Object3D();

  constructor(kit: ThreeToonKit) {
    this.kit = kit;
    this.group.name = 'LivingWorldProps';

    this.buildForegroundRoad();
    this.buildSubwayTunnel();
    this.buildVehicles();
    this.buildSwallows();

    const ffGeo = new THREE.SphereGeometry(0.06, 8, 6);
    this.ownedGeometries.push(ffGeo);
    this.fireflyMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 1.15, 0.38),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ownedMaterials.push(this.fireflyMat);
    this.fireflyMesh = new THREE.InstancedMesh(ffGeo, this.fireflyMat, MAX_FIREFLIES);
    this.fireflyMesh.frustumCulled = false;
    this.fireflyMesh.visible = false;
    this.group.add(this.fireflyMesh);
    this.seedFireflies();

    this.sharedRippleGeo = new THREE.RingGeometry(0.065, 0.105, 18);
    this.sharedRippleGeo.rotateX(-Math.PI / 2);
    this.ownedGeometries.push(this.sharedRippleGeo);
    this.warmRipplePool();

    const petalGeo = new THREE.PlaneGeometry(0.16, 0.11);
    this.ownedGeometries.push(petalGeo);
    this.sakuraMat = new THREE.MeshBasicMaterial({
      color: 0xfbcfe8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.ownedMaterials.push(this.sakuraMat);
    this.sakuraMesh = new THREE.InstancedMesh(petalGeo, this.sakuraMat, MAX_SAKURA_PETALS);
    this.sakuraMesh.frustumCulled = false;
    this.sakuraMesh.visible = false;
    this.group.add(this.sakuraMesh);
    this.seedSakuraPetals();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private toonMat(color: number): THREE.MeshToonMaterial {
    return this.trackMat(
      new THREE.MeshToonMaterial({
        color,
        gradientMap: this.kit.gradientMap,
      }),
    );
  }

  private buildForegroundRoad(): void {
    const roadGroup = new THREE.Group();
    roadGroup.name = 'ForegroundRoad';

    const asphaltGeo = this.trackGeo(new THREE.BoxGeometry(110, 0.024, 2.2));
    const asphaltMat = this.toonMat(0x475569);
    const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphalt.position.set(0, -0.002, 3.8);
    asphalt.receiveShadow = true;
    roadGroup.add(asphalt);

    const curbGeo = this.trackGeo(new THREE.BoxGeometry(110, 0.055, 0.18));
    const curbMat = this.toonMat(0xd6cfc2);
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(0, 0.016, 2.66);
    curb.receiveShadow = true;
    roadGroup.add(curb);

    const dashGeo = this.trackGeo(new THREE.BoxGeometry(1.45, 0.01, 0.09));
    const dashMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    const dashCount = 30;
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    dashes.receiveShadow = true;
    for (let i = 0; i < dashCount; i++) {
      this.dummy.position.set((i - dashCount * 0.5) * 3.6, 0.011, 3.8);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      dashes.setMatrixAt(i, this.dummy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    roadGroup.add(dashes);

    // Pedestrian crosswalk (Odan-hodo) strips & safety bollards flanking avenue
    const stripeGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.012, 1.75));
    const stripeCount = 12;
    const zebra = new THREE.InstancedMesh(stripeGeo, dashMat, stripeCount);
    zebra.receiveShadow = true;
    let zi = 0;
    for (const crossX of [-11.5, 11.5]) {
      for (let s = 0; s < 6; s++) {
        this.dummy.position.set(crossX + (s - 2.5) * 0.72, 0.012, 3.8);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        zebra.setMatrixAt(zi++, this.dummy.matrix);
      }
    }
    zebra.instanceMatrix.needsUpdate = true;
    roadGroup.add(zebra);

    const bollardGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.42, 8));
    const bollardMat = this.toonMat(0x475569);
    const bollardBandMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const bandGeo = this.trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.08, 8));
    for (const bx of [-13.5, -9.5, 9.5, 13.5]) {
      const b = new THREE.Mesh(bollardGeo, bollardMat);
      b.position.set(bx, 0.21, 2.52);
      b.castShadow = true;
      const band = new THREE.Mesh(bandGeo, bollardBandMat);
      band.position.set(bx, 0.34, 2.52);
      roadGroup.add(b, band);
    }

    this.group.add(roadGroup);
  }

  private createWheel(radius: number, width: number, tireMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
    const wheel = new THREE.Group();
    const tireGeo = this.trackGeo(new THREE.CylinderGeometry(radius, radius, width, 14));
    tireGeo.rotateX(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheel.add(tire);

    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.02, 10));
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    wheel.add(hub);
    return wheel;
  }

  private createVehicleLights(
    frontX: number,
    rearX: number,
    halfZ: number,
    y: number,
    singleTrack = false,
  ): {
    group: THREE.Group;
    headlightMat: THREE.MeshBasicMaterial;
    taillightMat: THREE.MeshBasicMaterial;
    beamMat: THREE.MeshBasicMaterial;
  } {
    const lightGroup = new THREE.Group();
    const headlightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    const taillightMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfca5a5 }));
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.25, 1.08, 0.65),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const zOffsets = singleTrack ? [0] : [-halfZ * 0.62, halfZ * 0.62];
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.065, 8, 8));
    const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.04, 0.075, 0.11));
    const beamGeo = this.trackGeo(new THREE.ConeGeometry(0.45, 1.85, 12, 1, true));
    beamGeo.rotateZ(Math.PI / 2);

    for (const zo of zOffsets) {
      const h = new THREE.Mesh(headGeo, headlightMat);
      h.position.set(frontX, y, zo);
      lightGroup.add(h);

      const t = new THREE.Mesh(tailGeo, taillightMat);
      t.position.set(rearX, y + 0.04, zo);
      lightGroup.add(t);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(frontX + 0.92, y - 0.07, zo);
      beam.scale.set(1, 0.35, 1);
      lightGroup.add(beam);
    }

    return { group: lightGroup, headlightMat, taillightMat, beamMat };
  }

  private buildVehicles(): void {
    const tireMat = this.toonMat(0x1e293b);
    const hubMat = this.toonMat(0xe2e8f0);
    const glassMat = this.toonMat(0x93c5fd);

    // 1. Stylized Anime Kei-van (mint & cream) moving +X on z = 4.2
    {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const lower = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.76, 0.44, 0.88)),
        this.toonMat(0x6ee7b7),
      );
      lower.position.set(0, 0.36, 0);
      lower.castShadow = true;
      lower.receiveShadow = true;
      bodyGroup.add(lower);

      const upper = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.60, 0.48, 0.82)),
        this.toonMat(0xfefce8),
      );
      upper.position.set(-0.04, 0.78, 0);
      upper.castShadow = true;
      bodyGroup.add(upper);

      const windshield = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.10, 0.34, 0.72)),
        glassMat,
      );
      windshield.position.set(0.74, 0.76, 0);
      windshield.rotation.z = 0.22;
      bodyGroup.add(windshield);

      const sideWindow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.18, 0.26, 0.85)),
        glassMat,
      );
      sideWindow.position.set(-0.06, 0.78, 0);
      bodyGroup.add(sideWindow);

      const parcel = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.55, 0.22, 0.56)),
        this.toonMat(0xf59e0b),
      );
      parcel.position.set(-0.15, 1.12, 0);
      parcel.castShadow = true;
      bodyGroup.add(parcel);

      const lights = this.createVehicleLights(0.89, -0.89, 0.44, 0.34);
      bodyGroup.add(lights.group);

      const wheelRadius = 0.19;
      const wheels: THREE.Object3D[] = [];
      for (const [wx, wz] of [
        [0.54, 0.44],
        [-0.54, 0.44],
        [0.54, -0.44],
        [-0.54, -0.44],
      ]) {
        const w = this.createWheel(wheelRadius, 0.12, tireMat, hubMat);
        w.position.set(wx, wheelRadius, wz);
        root.add(w);
        wheels.push(w);
      }

      root.position.set(-14, 0, 4.2);
      this.group.add(root);
      this.vehicles.push({
        root,
        bodyGroup,
        wheels,
        wheelRadius,
        dir: 1,
        laneZ: 4.2,
        speed: 2.55,
        x: -14,
        phase: 0.4,
        ...lights,
      });
    }

    // 2. Red/White Delivery Scooter moving -X on z = 3.42
    {
      const root = new THREE.Group();
      root.rotation.y = Math.PI;
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const deck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.92, 0.14, 0.30)),
        this.toonMat(0xf8fafc),
      );
      deck.position.set(0, 0.22, 0);
      deck.castShadow = true;
      bodyGroup.add(deck);

      const frontShield = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.24, 0.58, 0.32)),
        this.toonMat(0xef4444),
      );
      frontShield.position.set(0.36, 0.48, 0);
      frontShield.rotation.z = 0.18;
      frontShield.castShadow = true;
      bodyGroup.add(frontShield);

      const handlebar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.46)),
        this.toonMat(0x334155),
      );
      handlebar.position.set(0.28, 0.78, 0);
      bodyGroup.add(handlebar);

      const cargoBox = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.38, 0.40)),
        this.toonMat(0xef4444),
      );
      cargoBox.position.set(-0.34, 0.50, 0);
      cargoBox.castShadow = true;
      bodyGroup.add(cargoBox);

      const cargoStripe = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.44, 0.10, 0.42)),
        this.toonMat(0xffffff),
      );
      cargoStripe.position.set(-0.34, 0.52, 0);
      bodyGroup.add(cargoStripe);

      const riderTorso = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.26)),
        this.toonMat(0x3b82f6),
      );
      riderTorso.position.set(0.03, 0.62, 0);
      riderTorso.rotation.z = -0.2;
      riderTorso.castShadow = true;
      bodyGroup.add(riderTorso);

      const riderHelmet = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.145, 10, 10)),
        this.toonMat(0xfef2f2),
      );
      riderHelmet.position.set(0.09, 0.90, 0);
      riderHelmet.castShadow = true;
      bodyGroup.add(riderHelmet);

      const lights = this.createVehicleLights(0.49, -0.56, 0.2, 0.45, true);
      bodyGroup.add(lights.group);

      const wheelRadius = 0.15;
      const wheels: THREE.Object3D[] = [];
      for (const wx of [0.38, -0.34]) {
        const w = this.createWheel(wheelRadius, 0.09, tireMat, hubMat);
        w.position.set(wx, wheelRadius, 0);
        root.add(w);
        wheels.push(w);
      }

      root.position.set(16, 0, 3.42);
      this.group.add(root);
      this.vehicles.push({
        root,
        bodyGroup,
        wheels,
        wheelRadius,
        dir: -1,
        laneZ: 3.42,
        speed: 3.55,
        x: 16,
        phase: 1.7,
        ...lights,
      });
    }

    // 3. Compact Pastel Sedan (sky blue) moving +X on z = 4.22
    {
      const sedanA = this.buildCompactSedan(0x93c5fd, 0xf8fafc, tireMat, hubMat, glassMat);
      sedanA.root.position.set(12, 0, 4.22);
      this.group.add(sedanA.root);
      this.vehicles.push({
        ...sedanA,
        dir: 1,
        laneZ: 4.22,
        speed: 3.1,
        x: 12,
        phase: 3.1,
      });
    }

    // 4. Compact Pastel Sedan (sakura blush) moving -X on z = 3.38
    {
      const sedanB = this.buildCompactSedan(0xf9a8d4, 0xfff1f2, tireMat, hubMat, glassMat);
      sedanB.root.rotation.y = Math.PI;
      sedanB.root.position.set(-10, 0, 3.38);
      this.group.add(sedanB.root);
      this.vehicles.push({
        ...sedanB,
        dir: -1,
        laneZ: 3.38,
        speed: 2.85,
        x: -10,
        phase: 4.6,
      });
    }

    // 5. Sleek Black & Gold VIP Limousine cruising on z = 4.26
    {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const chassis = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.25, 0.44, 0.94)),
        this.toonMat(0x0f172a),
      );
      chassis.position.set(0, 0.35, 0);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      bodyGroup.add(chassis);

      const trim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.28, 0.06, 0.96)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 })),
      );
      trim.position.set(0, 0.37, 0);
      bodyGroup.add(trim);

      const cabin = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.1, 0.36, 0.84)),
        this.toonMat(0x1e293b),
      );
      cabin.position.set(-0.18, 0.72, 0);
      cabin.castShadow = true;
      bodyGroup.add(cabin);

      const glassStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.88, 0.22, 0.87)),
        glassMat,
      );
      glassStrip.position.set(-0.18, 0.73, 0);
      bodyGroup.add(glassStrip);

      const lights = this.createVehicleLights(1.64, -1.64, 0.42, 0.40);
      bodyGroup.add(lights.group);

      const wheelRadius = 0.175;
      const wheels: THREE.Object3D[] = [];
      for (const wx of [-1.08, 1.08]) {
        for (const wz of [-0.46, 0.46]) {
          const w = this.createWheel(wheelRadius, 0.1, tireMat, hubMat);
          w.position.set(wx, wheelRadius, wz);
          root.add(w);
          wheels.push(w);
        }
      }

      root.position.set(-22, 0, 4.26);
      this.group.add(root);
      this.vehicles.push({
        root,
        bodyGroup,
        wheels,
        wheelRadius,
        dir: 1,
        laneZ: 4.26,
        speed: 2.35,
        x: -22,
        phase: 5.4,
        ...lights,
      });
    }
  }

  private buildSubwayTunnel(): void {
    // Subterranean Tokyo Metro cutaway visibly mounted on the earth front section (z = 5.04)
    const tunnel = new THREE.Group();
    tunnel.name = 'SubwayTunnel';
    const baseY = -2.15;
    const baseZ = 5.06;

    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(96, 1.55, 0.12)),
      this.toonMat(0x0f172a),
    );
    backWall.position.set(0, baseY + 0.65, baseZ);
    tunnel.add(backWall);

    const railBed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(96, 0.14, 0.68)),
      this.toonMat(0x334155),
    );
    railBed.position.set(0, baseY - 0.12, baseZ + 0.25);
    tunnel.add(railBed);

    const lintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(96, 0.14, 0.68)),
      this.toonMat(0x1e293b),
    );
    lintel.position.set(0, baseY + 1.42, baseZ + 0.25);
    tunnel.add(lintel);

    const steelRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(96, 0.04, 0.06)),
      this.toonMat(0x94a3b8),
    );
    steelRail.position.set(0, baseY - 0.03, baseZ + 0.45);
    tunnel.add(steelRail);

    // Warm tunnel lamp strips along ceiling
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 0.06, 0.08));
    const lampMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    for (let x = -30; x <= 30; x += 6) {
      const l = new THREE.Mesh(lampGeo, lampMat);
      l.position.set(x, baseY + 1.32, baseZ + 0.12);
      tunnel.add(l);
    }

    // 3-Car Stylized Anime Metro Train
    const train = new THREE.Group();
    const carBodyMat = this.toonMat(0xf1f5f9);
    const stripeMat = this.toonMat(0x0284c7);
    const winMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const carGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 0.96, 0.46));
    const stripeGeo = this.trackGeo(new THREE.BoxGeometry(3.42, 0.14, 0.48));
    const winGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.48));

    for (let c = -1; c <= 1; c++) {
      const cx = c * 3.65;
      const car = new THREE.Mesh(carGeo, carBodyMat);
      car.position.set(cx, baseY + 0.50, baseZ + 0.32);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.set(cx, baseY + 0.28, baseZ + 0.32);
      train.add(car, stripe);

      for (const wx of [-1.05, -0.35, 0.35, 1.05]) {
        const w = new THREE.Mesh(winGeo, winMat);
        w.position.set(cx + wx, baseY + 0.62, baseZ + 0.32);
        train.add(w);
      }
    }

    const headLamp = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.11, 8, 8)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    headLamp.position.set(5.4, baseY + 0.34, baseZ + 0.35);
    train.add(headLamp);

    train.position.x = this.subwayX;
    tunnel.add(train);
    this.subwayGroup = train;
    this.group.add(tunnel);
  }

  private buildCompactSedan(
    bodyHex: number,
    roofHex: number,
    tireMat: THREE.Material,
    hubMat: THREE.Material,
    glassMat: THREE.Material,
  ): Omit<VehicleActor, 'dir' | 'laneZ' | 'speed' | 'x' | 'phase'> {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const chassis = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.94, 0.42, 0.90)),
      this.toonMat(bodyHex),
    );
    chassis.position.set(0, 0.34, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyGroup.add(chassis);

    const cabin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.10, 0.36, 0.78)),
      this.toonMat(roofHex),
    );
    cabin.position.set(-0.08, 0.70, 0);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const windows = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.92, 0.24, 0.81)),
      glassMat,
    );
    windows.position.set(-0.08, 0.69, 0);
    bodyGroup.add(windows);

    const frontGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.70)),
      glassMat,
    );
    frontGlass.position.set(0.46, 0.66, 0);
    frontGlass.rotation.z = -0.45;
    bodyGroup.add(frontGlass);

    const lights = this.createVehicleLights(0.97, -0.97, 0.45, 0.34);
    bodyGroup.add(lights.group);

    const wheelRadius = 0.18;
    const wheels: THREE.Object3D[] = [];
    for (const [wx, wz] of [
      [0.60, 0.45],
      [-0.60, 0.45],
      [0.60, -0.45],
      [-0.60, -0.45],
    ]) {
      const w = this.createWheel(wheelRadius, 0.12, tireMat, hubMat);
      w.position.set(wx, wheelRadius, wz);
      root.add(w);
      wheels.push(w);
    }

    return {
      root,
      bodyGroup,
      wheels,
      wheelRadius,
      ...lights,
    };
  }

  private buildSwallows(): void {
    const bodyMat = this.toonMat(0x1e293b);
    const bellyMat = this.toonMat(0xf8fafc);
    const bodyGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.38, 6));
    bodyGeo.rotateZ(-Math.PI / 2);
    const bellyGeo = this.trackGeo(new THREE.SphereGeometry(0.07, 6, 6));
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.02, 0.32));

    const flockSpecs: Array<[number, number, number, number, number, number]> = [
      [-18, 15.5, -10, 2.7, 0.2, 1.0],
      [-19.5, 16.2, -11, 2.7, 0.9, 0.9],
      [-21.0, 15.1, -9.5, 2.7, 1.7, 0.85],
      [4, 18.8, -14, 2.3, 2.4, 0.95],
      [2.6, 19.3, -15, 2.3, 3.1, 0.85],
      [15, 14.2, -8.5, 3.1, 4.0, 1.05],
      [13.4, 14.9, -9.2, 3.1, 4.7, 0.9],
      [-7, 20.4, -16, 2.5, 5.4, 0.85],
    ];

    for (const [x, baseY, z, speed, phase, baseScale] of flockSpecs) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      root.add(body);
      const belly = new THREE.Mesh(bellyGeo, bellyMat);
      belly.position.set(0.03, -0.02, 0);
      belly.scale.set(1.3, 0.7, 0.8);
      root.add(belly);

      const wingL = new THREE.Group();
      const wingLMesh = new THREE.Mesh(wingGeo, bodyMat);
      wingLMesh.position.set(-0.02, 0, -0.16);
      wingLMesh.rotation.y = 0.25;
      wingL.add(wingLMesh);
      root.add(wingL);

      const wingR = new THREE.Group();
      const wingRMesh = new THREE.Mesh(wingGeo, bodyMat);
      wingRMesh.position.set(-0.02, 0, 0.16);
      wingRMesh.rotation.y = -0.25;
      wingR.add(wingRMesh);
      root.add(wingR);

      root.position.set(x, baseY, z);
      root.scale.setScalar(baseScale);
      this.group.add(root);

      this.swallows.push({
        root,
        wingL,
        wingR,
        x,
        baseY,
        z,
        speed,
        phase,
        baseScale,
      });
    }
  }

  private seedFireflies(): void {
    for (let i = 0; i < MAX_FIREFLIES; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const anchorX = side * (8.2 + (i % 7) * 1.45);
      const anchorY = 0.55 + ((i * 37) % 100) / 100 * 3.8;
      const anchorZ = -1.2 + ((i * 53) % 100) / 100 * 3.1;
      this.fireflies.push({
        x: anchorX,
        y: anchorY,
        z: anchorZ,
        anchorX,
        anchorY,
        anchorZ,
        phase: i * 0.73,
        speed: 0.75 + (i % 5) * 0.18,
      });
    }
  }

  private warmRipplePool(): void {
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const material = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(this.sharedRippleGeo, material);
      mesh.visible = false;
      this.group.add(mesh);
      this.ripples.push({
        active: false,
        elapsed: 0,
        duration: 0.55,
        x: 0,
        y: 0.02,
        z: 1,
        maxScale: 2.2,
        mesh,
        material,
      });
    }
  }

  private seedSakuraPetals(): void {
    for (let i = 0; i < MAX_SAKURA_PETALS; i++) {
      this.sakuraPetals.push({
        x: (Math.random() - 0.5) * 38,
        y: Math.random() * 16,
        z: -1.5 + Math.random() * 6.2,
        fallSpeed: 0.9 + Math.random() * 0.65,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        phase: i * 0.41,
        scale: 0.75 + Math.random() * 0.55,
      });
    }
  }

  private spawnRipple(halfW: number, maxFloor: number): void {
    const slot = this.ripples.find((r) => !r.active);
    if (!slot) return;

    const onRoof = maxFloor >= 1 && Math.random() < 0.28;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 0.46 + Math.random() * 0.24;
    slot.maxScale = 1.8 + Math.random() * 0.9;
    if (onRoof) {
      slot.x = (Math.random() * 2 - 1) * Math.max(1.5, halfW - 0.35);
      slot.y = maxFloor * FLOOR_3D + 0.02;
      slot.z = (Math.random() * 2 - 1) * 0.72;
    } else {
      slot.x = (Math.random() * 2 - 1) * (halfW + 9.5);
      slot.y = 0.02;
      slot.z = 0.1 + Math.random() * 2.4;
    }

    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.scale.setScalar(0.3);
    slot.mesh.visible = true;
    slot.material.opacity = 0.62;
  }

  private updateVehicles(phase: GamePhase, dtSec: number, camX: number): void {
    const isNight = phase === 'night';
    const isEvening = phase === 'evening';
    const headIntensity = isNight ? 1.4 : isEvening ? 1.15 : 0.95;
    const beamOpacity = isNight ? 0.34 : isEvening ? 0.20 : 0;

    for (const v of this.vehicles) {
      v.x += v.dir * v.speed * dtSec;
      const minX = camX - ROAD_WRAP_HALF_SPAN;
      const maxX = camX + ROAD_WRAP_HALF_SPAN;
      if (v.dir > 0 && v.x > maxX) v.x = minX;
      if (v.dir < 0 && v.x < minX) v.x = maxX;

      v.root.position.set(v.x, 0, v.laneZ);

      // Soft suspension bounce + subtle road pitch
      const bounce = Math.abs(Math.sin(this.timeSec * 5.8 + v.phase)) * 0.02;
      v.bodyGroup.position.y = bounce;
      v.bodyGroup.rotation.z = Math.sin(this.timeSec * 3.1 + v.phase) * 0.014;

      const spinDelta = (v.speed * dtSec) / Math.max(0.08, v.wheelRadius);
      for (const wheel of v.wheels) {
        wheel.rotation.z -= spinDelta;
      }

      if (isNight || isEvening) {
        v.headlightMat.color.setRGB(headIntensity, headIntensity * 0.88, headIntensity * 0.45);
        v.taillightMat.color.setRGB(1.28, 0.24, 0.22);
      } else {
        v.headlightMat.color.setHex(0xfef3c7);
        v.taillightMat.color.setHex(0xfca5a5);
      }
      v.beamMat.opacity += (beamOpacity - v.beamMat.opacity) * Math.min(1, dtSec * 3);
      v.beamMat.visible = v.beamMat.opacity > 0.01;
    }
  }

  private updateSwallows(phase: GamePhase, weather: WeatherType, dtSec: number, camX: number): void {
    const active = (phase === 'morning' || phase === 'afternoon') && weather !== 'rainy';
    for (const b of this.swallows) {
      b.root.visible = active;
      if (!active) continue;

      b.x += b.speed * dtSec;
      if (b.x > camX + 34) b.x = camX - 34;

      const cycle = (this.timeSec * 1.1 + b.phase) % 3.2;
      let flap = 0.18;
      if (cycle < 1.35) {
        flap = Math.sin(cycle * 14.5) * 0.65;
      } else {
        flap = 0.16 + Math.sin(this.timeSec * 3.4 + b.phase) * 0.05;
      }

      b.wingL.rotation.x = flap;
      b.wingR.rotation.x = -flap;
      b.root.position.set(
        b.x,
        b.baseY + Math.sin(this.timeSec * 0.85 + b.phase) * 0.55,
        b.z,
      );
      b.root.rotation.z = Math.cos(this.timeSec * 0.85 + b.phase) * 0.08;
    }
  }

  private updateFireflies(phase: GamePhase, halfW: number): void {
    const active = phase === 'evening' || phase === 'night';
    this.fireflyMesh.visible = active;
    if (!active) return;

    const phaseStrength = phase === 'night' ? 1.0 : 0.72;
    this.fireflyMat.opacity = 0.88 * phaseStrength;

    for (let i = 0; i < MAX_FIREFLIES; i++) {
      const f = this.fireflies[i];
      const side = i % 2 === 0 ? -1 : 1;
      const targetAnchorX = side * (halfW + 1.4 + (i % 7) * 1.35);
      f.x = targetAnchorX + Math.sin(this.timeSec * f.speed + f.phase) * 1.25;
      f.y = f.anchorY + Math.sin(this.timeSec * (f.speed * 1.3) + f.phase * 1.7) * 0.48;
      f.z = f.anchorZ + Math.cos(this.timeSec * (f.speed * 0.9) + f.phase) * 0.9;

      const twinkle = 0.25 + 0.95 * Math.pow(0.5 + 0.5 * Math.sin(this.timeSec * 3.4 + f.phase * 2.1), 2);
      this.dummy.position.set(f.x, f.y, f.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(twinkle * phaseStrength);
      this.dummy.updateMatrix();
      this.fireflyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.fireflyMesh.instanceMatrix.needsUpdate = true;
  }

  private updateRipples(weather: WeatherType, halfW: number, maxFloor: number, dtSec: number): void {
    if (weather === 'rainy') {
      this.rippleSpawnAccum += dtSec * 38;
      const toSpawn = Math.min(4, Math.floor(this.rippleSpawnAccum));
      this.rippleSpawnAccum -= toSpawn;
      for (let i = 0; i < toSpawn; i++) {
        this.spawnRipple(halfW, maxFloor);
      }
    } else {
      this.rippleSpawnAccum = 0;
    }

    for (const r of this.ripples) {
      if (!r.active) continue;
      r.elapsed += dtSec;
      const t = r.elapsed / r.duration;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - (1 - t) * (1 - t);
      r.mesh.scale.setScalar(0.3 + easeOut * r.maxScale);
      r.material.opacity = (1 - t) * 0.62;
    }
  }

  private updateSakuraPetals(weather: WeatherType, dtSec: number, camX: number): void {
    const active = weather === 'sakura';
    this.sakuraMesh.visible = active;
    if (!active) return;

    for (let i = 0; i < MAX_SAKURA_PETALS; i++) {
      const p = this.sakuraPetals[i];
      const wind = sampleWindField(this.timeSec, weather, p.phase);

      p.x += (-0.95 - wind.gustX * 2.1 + wind.swaySecondary * 0.35) * dtSec;
      p.y += (-p.fallSpeed + wind.swaySecondary * 0.28) * dtSec;
      p.z += Math.sin(this.timeSec * 1.6 + p.phase) * 0.35 * dtSec;

      p.rotX += (1.8 + Math.abs(wind.swayPrimary) * 1.4) * dtSec;
      p.rotY += (1.35 + wind.gustX * 0.9) * dtSec;
      p.rotZ = wind.slantRad + Math.sin(this.timeSec * 3.1 + p.phase) * 0.65;

      if (p.y < 0.04 || p.x < camX - 24) {
        p.y = 14 + Math.random() * 5;
        p.x = camX + (Math.random() - 0.35) * 34 + 6;
        p.z = -1.5 + Math.random() * 6.0;
      }

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      this.dummy.scale.setScalar(p.scale);
      this.dummy.updateMatrix();
      this.sakuraMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.sakuraMesh.instanceMatrix.needsUpdate = true;
  }

  public update(snap: EngineSnapshot, dtSec: number, camX = 0): void {
    const dt = Math.min(0.05, Math.max(0, dtSec));
    this.timeSec += dt;

    const halfW = snap.plotWidth * SLOT_3D * 0.5;
    let maxFloor = 0;
    for (const f of snap.floors) {
      if (f.built && f.floorIndex > maxFloor) maxFloor = f.floorIndex;
    }

    this.updateVehicles(snap.phase, dt, camX);
    if (this.subwayGroup) {
      this.subwayX += 8.6 * dt;
      if (this.subwayX > camX + 38) {
        this.subwayX = camX - 38;
      }
      this.subwayGroup.position.x = this.subwayX;
    }
    this.updateSwallows(snap.phase, snap.weather, dt, camX);
    this.updateFireflies(snap.phase, halfW);
    this.updateRipples(snap.weather, halfW, maxFloor, dt);
    this.updateSakuraPetals(snap.weather, dt, camX);
  }

  public dispose(): void {
    for (const geo of this.ownedGeometries) geo.dispose();
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedGeometries = [];
    this.ownedMaterials = [];
  }
}
