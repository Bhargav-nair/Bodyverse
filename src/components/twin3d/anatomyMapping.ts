import type { SystemId } from '../../engine/types';
import catalog from './anatomyCatalog.json';

export type AnatomySex = 'male' | 'female';
export type OpenAnatomySystem = 'skin' | 'skeleton' | 'joints' | 'muscles' | 'organs' | 'vessels' | 'nerves';

export interface CatalogEntry {
  key: string;
  label: string;
  system: OpenAnatomySystem;
  category: string;
  color: string;
  anchor?: [number, number, number];
  anchorFemale?: [number, number, number];
  sex?: AnatomySex;
}

export const ANATOMY_CATALOG = catalog as CatalogEntry[];

export const CATALOG_BY_KEY: Readonly<Record<string, CatalogEntry>> = Object.fromEntries(
  ANATOMY_CATALOG.map((entry) => [entry.key, entry]),
);

const RESPIRATORY_KEYS = new Set([
  'lung_l',
  'lung_r',
  'trachea',
  'bronchi',
  'larynx',
  'diaphragm',
  'intercostals_l',
  'intercostals_r',
]);

const NERVOUS_KEYS = new Set([
  'brain',
  'brainstem',
  'cerebellum',
  'spinal_cord',
  'cranial_nerves',
  'pituitary',
  'eye_l',
  'eye_r',
]);

const CARDIOVASCULAR_KEYS = new Set([
  'heart',
  'coronary_arteries',
  'aorta',
  'pulmonary_vessels',
  'carotid_l',
  'carotid_r',
  'vena_cava_superior',
  'vena_cava_inferior',
]);

const DIGESTIVE_KEYS = new Set([
  'esophagus',
  'stomach',
  'liver',
  'gallbladder',
  'colon',
  'small_intestine',
  'appendix',
  'pancreas',
  'spleen',
  'kidney_l',
  'kidney_r',
  'ureter_l',
  'ureter_r',
  'bladder',
  'pharynx',
  'salivary_glands',
  'tongue',
  'adrenal_l',
  'adrenal_r',
]);

/**
 * Map an Open Anatomy 3D catalog entry to one of Bodyverse's 6 physiological systems
 * (or 'skin' for the outer silhouette shell).
 */
export function mapEntryToBodyverseSystem(entry: CatalogEntry): SystemId | 'skin' {
  if (entry.system === 'skin') return 'skin';
  if (NERVOUS_KEYS.has(entry.key) || entry.system === 'nerves' || entry.category === 'Neurological') {
    return 'nervous';
  }
  if (RESPIRATORY_KEYS.has(entry.key) || entry.category === 'Respiratory') {
    return 'respiratory';
  }
  if (CARDIOVASCULAR_KEYS.has(entry.key) || entry.system === 'vessels' || entry.category === 'Cardiovascular') {
    return 'cardiovascular';
  }
  if (DIGESTIVE_KEYS.has(entry.key) || entry.category === 'Digestive' || entry.category === 'Renal / Urinary') {
    return 'digestive';
  }
  if (entry.system === 'muscles') {
    return 'muscular';
  }
  if (entry.system === 'skeleton' || entry.system === 'joints') {
    return 'skeletal';
  }
  // Fallback for remaining glands/organs
  return 'digestive';
}

/**
 * Raycast pick priority so clicking the chest selects Heart or Lungs instead of Ribs.
 */
export const PICK_PRIORITY: Record<OpenAnatomySystem, number> = {
  joints: 4,
  organs: 3,
  vessels: 2,
  nerves: 2,
  muscles: 1,
  skeleton: 0,
  skin: -1,
};

export const MODEL_ATTRIBUTION =
  '3D Anatomy: BodyParts3D © DBCLS (CC BY 4.0); HuBMAP (CC BY 4.0); MakeHuman (CC0); open-anatomy-3d (CC BY 4.0).';
