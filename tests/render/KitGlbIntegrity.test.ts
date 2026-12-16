import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readGlbJson(filePath: string): {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  nodes?: Array<{ name?: string }>;
} {
  const buf = readFileSync(filePath);
  expect(buf.toString('ascii', 0, 4)).toBe('glTF');
  const version = buf.readUInt32LE(4);
  expect(version).toBe(2);

  const jsonChunkLen = buf.readUInt32LE(12);
  const chunkType = buf.toString('ascii', 16, 20);
  expect(chunkType).toBe('JSON');

  const jsonStr = buf.toString('utf8', 20, 20 + jsonChunkLen);
  return JSON.parse(jsonStr);
}

describe('komorebi_kit.glb asset integrity (mistake-to-check)', () => {
  it('contains no Draco compression and preserves all required Room, Prefab, and Prop nodes', () => {
    const glbPath = resolve(process.cwd(), 'public/assets/models/komorebi_kit.glb');
    const gltf = readGlbJson(glbPath);

    expect(gltf.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression');
    expect(gltf.extensionsRequired ?? []).not.toContain('KHR_draco_mesh_compression');

    const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
    const expectedPrefabs = [
      'Room_lobby',
      'Room_cafe',
      'Room_apartment',
      'Room_office',
      'Room_minimarket',
      'Room_arcade',
      'Room_restaurant',
      'Room_penthouse',
      'Room_elevator',
      'Room_escalator',
      'Room_express_elevator',
      'Room_rooftop_garden',
      'Room_rooftop_sign',
      'Room_rooftop_solar',
      'Room_utility_b1',
      'Room_crew_room',
      'Prefab_elevator_cab',
      'Prefab_express_cab',
      'Prop_CraneHook',
      'Prop_HouseA',
      'Prop_HouseB',
      'Prop_PlotUnit',
      'Prop_Streetlamp',
      'Prop_Tree',
      'Chibi_worker',
    ];

    for (const name of expectedPrefabs) {
      expect(nodeNames.has(name), `Missing prefab node ${name} in komorebi_kit.glb`).toBe(true);
    }

    // Verify upgraded interior, architectural prop & articulated Chibi_worker accents exist
    expect(nodeNames.has('Room_lobby_ChandRing')).toBe(true);
    expect(nodeNames.has('Room_cafe_Cup0')).toBe(true);
    expect(nodeNames.has('Room_arcade_Joy0')).toBe(true);
    expect(nodeNames.has('Room_restaurant_Noren0')).toBe(true);
    expect(nodeNames.has('Room_utility_b1_Valve0')).toBe(true);
    expect(nodeNames.has('Prop_HouseA_Chimney')).toBe(true);
    expect(nodeNames.has('Prop_HouseB_ShopSignGlow')).toBe(true);
    expect(nodeNames.has('Room_escalator_Step0')).toBe(true);
    expect(nodeNames.has('Room_rooftop_garden_PergolaBeam')).toBe(true);
    expect(nodeNames.has('ArmL_Chibi_worker')).toBe(true);
    expect(nodeNames.has('ArmR_Chibi_worker')).toBe(true);
    expect(nodeNames.has('Chibi_worker_hand_L')).toBe(true);
    expect(nodeNames.has('Chibi_worker_hand_R')).toBe(true);
  });
});
