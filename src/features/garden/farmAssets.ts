/**
 * Çiftlik görselleri ve sprite karelerinin konumları.
 * Görseller: "Tiny Farm RPG" ücretsiz paketi, Maeve Devs (https://maevedevs.itch.io/farm-rpg).
 * Lisans: projede kullanılabilir ve değiştirilebilir; görseller tek başına yeniden dağıtılamaz.
 */
import farmerIdleUrl from '../../assets/farm/farmer-idle.png';
import farmerWalkUrl from '../../assets/farm/farmer-walk.png';
import cropsUrl from '../../assets/farm/spring-crops.png';
import houseUrl from '../../assets/farm/house.png';
import treeUrl from '../../assets/farm/maple-tree.png';
import fenceUrl from '../../assets/farm/fence.png';
import chickUrl from '../../assets/farm/chick.png';
import type { CropKind } from './fieldRules';

const SOURCES = {
  farmerIdle: farmerIdleUrl,
  farmerWalk: farmerWalkUrl,
  crops: cropsUrl,
  house: houseUrl,
  tree: treeUrl,
  fence: fenceUrl,
  chick: chickUrl,
};

export type FarmImages = Record<keyof typeof SOURCES, HTMLImageElement>;

let loading: Promise<FarmImages> | null = null;

/** Görselleri bir kez yükler; sonraki çağrılar aynı sonucu döndürür. */
export function loadFarmImages(): Promise<FarmImages> {
  if (loading) return loading;
  const entries = Object.entries(SOURCES).map(
    ([key, url]) =>
      new Promise<[string, HTMLImageElement]>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve([key, img]);
        img.onerror = () => reject(new Error(`Görsel yüklenemedi: ${key}`));
        img.src = url;
      }),
  );
  loading = Promise.all(entries).then((pairs) => Object.fromEntries(pairs) as FarmImages);
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

// ---- Kare konumları (piksel) ----

/** Çiftçi: 32×32 kareler. Satır 0 = aşağı, 1 = yukarı, 2 = yan (sağa bakar; sola giderken aynalanır). */
export const FARMER_FRAME = 32;
export const FARMER_FEET_Y = 26; // karenin içinde ayakların hizası
export const FARMER_IDLE_FRAMES = 4;
export const FARMER_WALK_FRAMES = 6;

/** Ekinler: 16×32 hücreler. Sütun = büyüme aşaması (0 = tohum), satır = tür. */
export const CROP_CELL_W = 16;
export const CROP_CELL_H = 32;
export const CROP_ROW: Record<CropKind, number> = { cilek: 0, pirasa: 1, patates: 2, sogan: 3 };

/** Sağdaki kapılı ev */
export const HOUSE_RECT = { sx: 148, sy: 3, w: 76, h: 95 };
/** Büyük akçaağaç (5 aşamanın 4.'sü) */
export const TREE_RECT = { sx: 96, sy: 0, w: 32, h: 48 };

/** Çit: 16×16 dokuz parçalı set */
export const FENCE = {
  topLeft: [0, 0], top: [1, 0], topRight: [2, 0],
  left: [0, 1], right: [2, 1],
  bottomLeft: [0, 2], bottom: [1, 2], bottomRight: [2, 2],
} as const;

/** Civciv: 16×16, 4 karelik zıplama; satır 0 sola, satır 1 sağa bakar (satır 2 yumurta) */
export const CHICK_FRAME = 16;
