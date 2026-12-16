import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ChibiAgent } from '@core/types';
import { getCharacterProfileById } from '@core/catalog';

export const SLOT_3D = 2.6;
export const FLOOR_3D = 2.4;
export const DEPTH_3D = 2.0;

export function slotTo3dX(slotX: number, plotWidth: number): number {
  return (slotX - plotWidth * 0.5) * SLOT_3D;
}

export function floorTo3dBottomY(floorIndex: number): number {
  if (floorIndex < 0) {
    return floorIndex * FLOOR_3D - 0.16;
  }
  return (floorIndex - 1) * FLOOR_3D;
}

export function floorTo3dCenterY(floorIndex: number): number {
  return floorTo3dBottomY(floorIndex) + FLOOR_3D * 0.5;
}

export function chibiPrefabForAgent(agent: Pick<ChibiAgent, 'profileId' | 'role' | 'modelPrefab'>): string {
  if (agent.modelPrefab) return agent.modelPrefab;
  const profile = getCharacterProfileById(agent.profileId);
  if (profile?.modelPrefab) return profile.modelPrefab;
  return chibiPrefabForRole(agent.role);
}

export function chibiPrefabForRole(role: string): string {
  const r = role.toLowerCase();
  if (r.includes('vip') || r.includes('vlogger') || r.includes('kritik') || r.includes('exec')) {
    return 'Chibi_vip';
  }
  if (r.includes('barista') || r.includes('chef') || r.includes('baker') || r.includes('kasir')) {
    return 'Chibi_barista';
  }
  if (r.includes('office') || r.includes('kantor') || r.includes('dev') || r.includes('analyst')) {
    return 'Chibi_office';
  }
  if (r.includes('gamer') || r.includes('arcade') || r.includes('pelajar')) {
    return 'Chibi_gamer';
  }
  if (r.includes('worker') || r.includes('arsitek') || r.includes('teknisi')) {
    return 'Chibi_worker';
  }
  return 'Chibi_resident';
}

export class ThreeToonKit {
  public readonly gradientMap: THREE.DataTexture;
  public readonly inkMaterial: THREE.MeshBasicMaterial;
  public readonly glassMaterial: THREE.MeshPhysicalMaterial;

  private prefabs = new Map<string, THREE.Object3D>();
  private toonMaterialCache = new Map<string, THREE.MeshToonMaterial>();
  private emissiveMaterialCache = new Map<string, THREE.MeshBasicMaterial>();
  private loaded = false;

  constructor() {
    const ramp = new Uint8Array([
      148, 148, 148, 255,
      224, 224, 224, 255,
      255, 255, 255, 255,
    ]);
    this.gradientMap = new THREE.DataTexture(ramp, 3, 1, THREE.RGBAFormat);
    this.gradientMap.minFilter = THREE.NearestFilter;
    this.gradientMap.magFilter = THREE.NearestFilter;
    this.gradientMap.generateMipmaps = false;
    this.gradientMap.needsUpdate = true;

    this.inkMaterial = new THREE.MeshBasicMaterial({
      color: 0x261a14,
      side: THREE.FrontSide,
    });

    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xbfe9ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    });
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public async load(
    kitUrl = './assets/models/komorebi_kit.glb',
    charactersUrl = './assets/models/komorebi_characters.glb',
  ): Promise<void> {
    if (this.loaded) return;
    const loader = new GLTFLoader();
    const [kitGltf, charGltf] = await Promise.all([
      loader.loadAsync(kitUrl),
      loader.loadAsync(charactersUrl).catch(() => null),
    ]);

    for (const child of kitGltf.scene.children) {
      this.applyToonMaterials(child, false);
      this.prefabs.set(child.name, child);
    }
    if (charGltf) {
      for (const child of charGltf.scene.children) {
        this.applyToonMaterials(child, true);
        this.prefabs.set(child.name, child);
      }
    }
    this.loaded = true;
  }

  private getToonMaterial(color: THREE.Color, withRim = false): THREE.MeshToonMaterial {
    const hex = color.getHexString() + (withRim ? '_rim' : '');
    const existing = this.toonMaterialCache.get(hex);
    if (existing) return existing;
    const mat = new THREE.MeshToonMaterial({
      color: color.clone(),
      gradientMap: this.gradientMap,
    });
    if (withRim) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uRimColor = { value: new THREE.Color(0xfff3d6) };
        shader.uniforms.uRimStrength = { value: 0.22 };
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;',
          )
          .replace(
            '#include <opaque_fragment>',
            `float rimFresnel = 1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition)));
            float rimBand = smoothstep(0.64, 0.90, rimFresnel);
            outgoingLight += uRimColor * (rimBand * uRimStrength);
            #include <opaque_fragment>`,
          );
      };
      mat.customProgramCacheKey = () => 'komorebi-toon-rim-v1';
    }
    this.toonMaterialCache.set(hex, mat);
    return mat;
  }

  public createFaceAtlasMaterial(src: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({
      map: src.map,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const uvOffset = { value: new THREE.Vector2(0, 0) };
    mat.userData.uFaceUvOffset = uvOffset;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFaceUvOffset = uvOffset;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uFaceUvOffset;')
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
            vec4 sampledDiffuseColor = texture2D( map, vMapUv + uFaceUvOffset );
            #ifdef DECODE_VIDEO_TEXTURE
              sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
            #endif
            diffuseColor *= sampledDiffuseColor;
          #endif`,
        );
    };
    mat.customProgramCacheKey = () => 'komorebi-face-atlas-v1';
    return mat;
  }

  private getEmissiveMaterial(color: THREE.Color): THREE.MeshBasicMaterial {
    const hex = color.getHexString();
    const existing = this.emissiveMaterialCache.get(hex);
    if (existing) return existing;
    const mat = new THREE.MeshBasicMaterial({
      color: color.clone(),
    });
    this.emissiveMaterialCache.set(hex, mat);
    return mat;
  }

  private faceMaterials: THREE.MeshBasicMaterial[] = [];

  private applyToonMaterials(root: THREE.Object3D, isCharacter = false): void {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.material) return;
      const src = obj.material as THREE.MeshStandardMaterial;
      const matName = src.name || '';
      const baseColor = src.color ? src.color.clone() : new THREE.Color(0xffffff);

      if ((matName.startsWith('Face_') || src.map) && src.map) {
        src.map.colorSpace = THREE.SRGBColorSpace;
        src.map.needsUpdate = true;
        const faceMat = new THREE.MeshBasicMaterial({
          map: src.map,
          transparent: true,
          alphaTest: 0.08,
          side: THREE.DoubleSide,
        });
        this.faceMaterials.push(faceMat);
        obj.material = faceMat;
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.renderOrder = 2;
      } else if (matName.includes('InkOutline')) {
        obj.material = this.inkMaterial;
        obj.castShadow = false;
        obj.receiveShadow = false;
      } else if (matName.includes('Glass')) {
        obj.material = this.glassMaterial;
        obj.castShadow = false;
        obj.receiveShadow = false;
      } else if (
        matName.includes('Bulb')
        || matName.includes('Neon')
        || matName.includes('ShaftLed')
        || matName.includes('ExpressLed')
        || matName.includes('Screen')
        || matName.includes('StarGlow')
      ) {
        obj.material = this.getEmissiveMaterial(baseColor);
        obj.castShadow = false;
        obj.receiveShadow = false;
      } else {
        obj.material = this.getToonMaterial(baseColor, isCharacter);
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  public clonePrefab(name: string): THREE.Group | null {
    const proto = this.prefabs.get(name);
    if (!proto) return null;
    const wrapper = new THREE.Group();
    const cloned = proto.clone(true);
    cloned.position.set(0, 0, 0);
    wrapper.add(cloned);
    return wrapper;
  }

  public getPrefabNames(): string[] {
    return Array.from(this.prefabs.keys());
  }

  public dispose(): void {
    this.gradientMap.dispose();
    this.inkMaterial.dispose();
    this.glassMaterial.dispose();
    for (const m of this.toonMaterialCache.values()) m.dispose();
    for (const m of this.emissiveMaterialCache.values()) m.dispose();
    for (const m of this.faceMaterials) {
      m.map?.dispose();
      m.dispose();
    }
    this.faceMaterials = [];
    this.toonMaterialCache.clear();
    this.emissiveMaterialCache.clear();
    this.prefabs.clear();
  }
}

export interface CanvasBadgeOptions {
  text: string;
  bgColor: string;
  textColor: string;
  borderColor?: string;
  fontSize?: number;
  width?: number;
  height?: number;
  radius?: number;
}

export function drawBadgeCanvas(canvas: HTMLCanvasElement, opts: CanvasBadgeOptions): void {
  const w = opts.width ?? 256;
  const h = opts.height ?? 64;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  const r = opts.radius ?? Math.min(20, h * 0.42);
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, r);
  ctx.fillStyle = opts.bgColor;
  ctx.fill();
  if (opts.borderColor) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = opts.borderColor;
    ctx.stroke();
  }

  ctx.fillStyle = opts.textColor;
  ctx.font = `800 ${opts.fontSize ?? 28}px "Nunito", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.text, w / 2, h / 2 + 1, w - 24);
}
