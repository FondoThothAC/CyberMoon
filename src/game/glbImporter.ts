// Importador local de modelos .GLB / .GLTF en tiempo real con auto-escala, centrado al suelo y soporte de animaciones
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GlbSlotId } from './types';

export interface LoadedGlbAsset {
  slot: GlbSlotId;
  fileName: string;
  wrapper: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  hasAnimations: boolean;
  baseScale: number;
}

const TARGET_DIMENSION_BY_SLOT: Record<GlbSlotId, { axis: 'y' | 'maxXZ'; targetMeters: number }> = {
  hero: { axis: 'y', targetMeters: 1.86 },
  hover707: { axis: 'maxXZ', targetMeters: 4.7 },
  starship707: { axis: 'maxXZ', targetMeters: 5.8 },
};

const sharedLoader = new GLTFLoader();

export async function parseGlbFile(file: File, slot: GlbSlotId): Promise<LoadedGlbAsset> {
  const buffer = await file.arrayBuffer();

  return new Promise((resolve, reject) => {
    sharedLoader.parse(
      buffer,
      '',
      (gltf) => {
        const sceneRoot = gltf.scene || gltf.scenes?.[0];
        if (!sceneRoot) {
          reject(new Error('El archivo GLB no contiene geometría 3D visible.'));
          return;
        }

        // Configurar sombras y suavizar reflexiones PBR para evitar sobreexposición
        sceneRoot.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            if ('envMapIntensity' in m) {
              (m as THREE.MeshStandardMaterial).envMapIntensity = Math.min(
                1.05,
                (m as THREE.MeshStandardMaterial).envMapIntensity ?? 0.9,
              );
            }
          }
        });

        // Calcular Bounding Box para escalar automáticamente al tamaño del juego y apoyar los pies/base en Y=0
        sceneRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(sceneRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const spec = TARGET_DIMENSION_BY_SLOT[slot];
        const rawExtent =
          spec.axis === 'y'
            ? Math.max(0.05, size.y)
            : Math.max(0.05, Math.max(size.x, size.z));
        const baseScale = spec.targetMeters / rawExtent;

        const wrapper = new THREE.Group();
        wrapper.name = `glb_wrapper_${slot}`;

        const pivot = new THREE.Group();
        pivot.scale.setScalar(baseScale);

        // Centrar en X/Z y apoyar la parte más baja en Y=0 (o flotar ligeramente si es hover/ship)
        const hoverOffsetY = slot === 'hover707' ? 0.28 : slot === 'starship707' ? 0.35 : 0;
        sceneRoot.position.set(-center.x, -box.min.y, -center.z);
        pivot.position.y = hoverOffsetY;
        pivot.add(sceneRoot);
        wrapper.add(pivot);

        let mixer: THREE.AnimationMixer | null = null;
        const hasAnimations = Boolean(gltf.animations && gltf.animations.length > 0);
        if (hasAnimations) {
          mixer = new THREE.AnimationMixer(sceneRoot);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
        }

        resolve({
          slot,
          fileName: file.name,
          wrapper,
          modelRoot: sceneRoot,
          mixer,
          hasAnimations,
          baseScale,
        });
      },
      (err) => {
        const msg = err instanceof Error ? err.message : 'Archivo GLB/GLTF inválido o corrupto.';
        reject(new Error(msg));
      },
    );
  });
}

export function disposeGlbAsset(asset: LoadedGlbAsset | null | undefined): void {
  if (!asset) return;
  if (asset.mixer) {
    asset.mixer.stopAllAction();
  }
  asset.wrapper.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.normalMap?.dispose();
      std.roughnessMap?.dispose();
      std.metalnessMap?.dispose();
      std.emissiveMap?.dispose();
      mat.dispose();
    }
  });
  asset.wrapper.removeFromParent();
}
