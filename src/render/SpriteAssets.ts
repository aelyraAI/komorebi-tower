import { Assets, Texture } from 'pixi.js';

export const ART_ASSET_URLS = {
  chibi_worker: './assets/art/chibi/worker.png',
  chibi_barista: './assets/art/chibi/barista.png',
  chibi_office: './assets/art/chibi/office.png',
  chibi_vip: './assets/art/chibi/vip.png',
  chibi_gamer: './assets/art/chibi/gamer.png',
  chibi_resident: './assets/art/chibi/resident.png',

  room_lobby: './assets/art/rooms/lobby.png',
  room_cafe_lv1: './assets/art/rooms/cafe_lv1.png',
  room_cafe_lv3: './assets/art/rooms/cafe_lv3.png',
  room_apartment: './assets/art/rooms/apartment.png',
  room_apartment_2: './assets/art/rooms/apartment_2.png',
  room_office: './assets/art/rooms/office.png',
  room_office_2: './assets/art/rooms/office_2.png',
  room_minimarket: './assets/art/rooms/minimarket.png',
  room_escalator_floor: './assets/art/rooms/escalator_floor.png',
  room_power_room: './assets/art/rooms/power_room.png',
  room_storage_b1: './assets/art/rooms/storage_b1.png',
  room_elevator_door: './assets/art/rooms/elevator_door.png',
  room_elevator_cab: './assets/art/rooms/elevator_cab.png',
  room_rooftop_garden: './assets/art/rooms/rooftop_garden.png',
  room_solar_roof: './assets/art/rooms/solar_roof.png',
  room_komorebi_sign: './assets/art/rooms/komorebi_sign.png',
  room_scaffolding: './assets/art/rooms/scaffolding.png',
  room_crane_hook: './assets/art/rooms/crane_hook.png',

  scene_day1_empty: './assets/art/day1_empty_scene.jpg',
  scene_side_left: './assets/art/side_left.png',
  scene_side_right: './assets/art/side_right.png',
} as const;

export type ArtAssetKey = keyof typeof ART_ASSET_URLS;

const loadedTextures = new Map<ArtAssetKey, Texture>();
let preloadPromise: Promise<void> | null = null;

export async function preloadAnimeTextures(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  preloadPromise = (async () => {
    const entries = Object.entries(ART_ASSET_URLS) as Array<[ArtAssetKey, string]>;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const tex = await Assets.load<Texture>(url);
          if (tex) {
            loadedTextures.set(key, tex);
          }
        } catch {
          // Graceful fallback if single asset fails in headless unit environments
        }
      }),
    );
  })();
  return preloadPromise;
}

export function getArtTexture(key: ArtAssetKey): Texture | null {
  return loadedTextures.get(key) ?? null;
}
