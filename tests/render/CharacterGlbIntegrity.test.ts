import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_CHARACTER_PROFILES } from '@core/catalog';

interface GltfJson {
  extensionsRequired?: string[];
  nodes?: Array<{ name?: string; mesh?: number; children?: number[]; translation?: [number, number, number] }>;
  meshes?: Array<{
    name?: string;
    primitives: Array<{ attributes: Record<string, number> }>;
  }>;
  accessors?: Array<{ count: number }>;
}

function parseGlbJson(filePath: string): { byteLength: number; json: GltfJson } {
  const buf = fs.readFileSync(filePath);
  const magic = buf.readUInt32LE(0);
  expect(magic).toBe(0x46546c67); // 'glTF'
  const version = buf.readUInt32LE(4);
  expect(version).toBe(2);

  const jsonChunkLen = buf.readUInt32LE(12);
  const jsonChunkType = buf.readUInt32LE(16);
  expect(jsonChunkType).toBe(0x4e4f534a); // 'JSON'

  const jsonStr = buf.subarray(20, 20 + jsonChunkLen).toString('utf8');
  return { byteLength: buf.byteLength, json: JSON.parse(jsonStr) as GltfJson };
}

describe('komorebi_characters.glb limb detail & offline ThreeToonKit integrity', () => {
  const glbPath = path.resolve(process.cwd(), 'public/assets/models/komorebi_characters.glb');
  const { byteLength, json } = parseGlbJson(glbPath);
  const nodesByName = new Map((json.nodes ?? []).map((n) => [n.name ?? '', n]));

  function getVertexCount(nodeName: string): number {
    const node = nodesByName.get(nodeName);
    if (!node || node.mesh === undefined) return 0;
    const mesh = json.meshes?.[node.mesh];
    if (!mesh) return 0;
    return mesh.primitives.reduce((sum, prim) => {
      const posIdx = prim.attributes.POSITION;
      return sum + (posIdx !== undefined ? (json.accessors?.[posIdx]?.count ?? 0) : 0);
    }, 0);
  }

  it('stays uncompressed (no KHR_draco_mesh_compression) for offline GLTFLoader and under 15 MB', () => {
    expect(byteLength).toBeLessThan(15 * 1024 * 1024);
    expect(json.extensionsRequired ?? []).not.toContain('KHR_draco_mesh_compression');
  });

  it('includes all 28 profile prefabs with articulated limb pivots and sculpted hands & shoes', () => {
    const prefabs = new Set(ALL_CHARACTER_PROFILES.map((p) => p.modelPrefab).filter(Boolean));
    expect(prefabs.size).toBe(28);

    for (const prefab of prefabs) {
      expect(nodesByName.has(prefab!)).toBe(true);
      for (const pivot of [`ArmL_${prefab}`, `ArmR_${prefab}`, `LegL_${prefab}`, `LegR_${prefab}`, `Body_${prefab}`, `Head_${prefab}`]) {
        expect(nodesByName.has(pivot), `Missing pivot ${pivot}`).toBe(true);
      }

      // Sculpted hands (thumb + 4 fingers) and multi-part shoes must be articulated detail (>200 verts, <1800 bloated sphere)
      for (const suffix of ['L', 'R']) {
        const handVerts = getVertexCount(`${prefab}_hand_${suffix}`);
        const shoeVerts = getVertexCount(`${prefab}_shoe_${suffix}`);
        const sleeveVerts = getVertexCount(`${prefab}_sleeve_${suffix}`);
        const legVerts = getVertexCount(`${prefab}_leg_${suffix}`);

        expect(handVerts, `${prefab}_hand_${suffix} vertex count`).toBeGreaterThanOrEqual(250);
        expect(handVerts, `${prefab}_hand_${suffix} bloated sphere regression`).toBeLessThan(1800);
        expect(shoeVerts, `${prefab}_shoe_${suffix} vertex count`).toBeGreaterThanOrEqual(250);
        expect(shoeVerts, `${prefab}_shoe_${suffix} bloated sphere regression`).toBeLessThan(1800);
        expect(sleeveVerts, `${prefab}_sleeve_${suffix} vertex count`).toBeGreaterThanOrEqual(180);
        expect(legVerts, `${prefab}_leg_${suffix} vertex count`).toBeGreaterThanOrEqual(180);
      }

      // Smooth chubby head (welded smooth topology < 2000 verts) & contoured curved hair/torso (> 240 verts)
      const headVerts = getVertexCount(`${prefab}_head`);
      const bangsVerts = getVertexCount(`${prefab}_bangs`);
      const torsoVerts = getVertexCount(`${prefab}_torso`);
      expect(headVerts, `${prefab}_head smooth welded count`).toBeGreaterThanOrEqual(500);
      expect(headVerts, `${prefab}_head split-facet regression`).toBeLessThan(2000);
      expect(bangsVerts, `${prefab}_bangs contoured hair count`).toBeGreaterThanOrEqual(240);
      expect(torsoVerts, `${prefab}_torso contoured outfit count`).toBeGreaterThanOrEqual(240);
    }

    // Verify secondary spring pivots exist for trailing hair & ahoge
    for (const hairPivot of ['HairTail_Chibi_hana', 'HairTail_Chibi_sora', 'HairTail_Chibi_rei', 'Ahoge_Chibi_hana', 'Ahoge_Chibi_hiro']) {
      expect(nodesByName.has(hairPivot), `Missing secondary spring pivot ${hairPivot}`).toBe(true);
    }

    // Verify upgraded shoulder clearance & elongated arms (GLTF Y-up)
    const armL = nodesByName.get('ArmL_Chibi_hana');
    const handL = nodesByName.get('Chibi_hana_hand_L');
    expect(armL?.translation?.[0] ?? 0).toBeLessThanOrEqual(-0.19);
    expect(handL?.translation?.[1] ?? 0).toBeLessThanOrEqual(-0.25);
  });
});
