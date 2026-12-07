import * as THREE from 'three';
import {
  FARM_ANIMALS,
  FARM_PENS,
  type FarmAnimalDefinition,
  type FarmAnimalSpecies,
  type FarmPenDefinition,
} from '../shared/farm';

type FarmAnimalVisual = {
  root: THREE.Group;
  pen: FarmPenDefinition;
  speed: number;
  targetX: number;
  targetZ: number;
  waitSeconds: number;
  phase: number;
};

export type FarmScene = {
  root: THREE.Group;
  update: (deltaSeconds: number) => void;
};

const sphereGeometry = new THREE.SphereGeometry(1, 8, 6);
const materialCache = new Map<number, THREE.MeshStandardMaterial>();

function getMaterial(color: number): THREE.MeshStandardMaterial {
  let material = materialCache.get(color);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    materialCache.set(color, material);
  }
  return material;
}

function addEllipsoid(
  parent: THREE.Group,
  color: number,
  position: THREE.Vector3,
  scale: THREE.Vector3
): THREE.Mesh {
  const mesh = new THREE.Mesh(sphereGeometry, getMaterial(color));
  mesh.position.copy(position);
  mesh.scale.copy(scale);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function addBox(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  position: THREE.Vector3
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function isBird(species: FarmAnimalSpecies): boolean {
  return (
    species === 'chicken' ||
    species === 'duck' ||
    species === 'turkey' ||
    species === 'goose'
  );
}

function createBirdAnimal(
  root: THREE.Group,
  definition: FarmAnimalDefinition
): void {
  const size = definition.size;
  const beakColor = definition.species === 'duck' ? 0xf0a347 : 0xe59a43;
  const legColor = 0x9a6b45;
  addEllipsoid(
    root,
    definition.coatColor,
    new THREE.Vector3(0, 0.48 * size, 0),
    new THREE.Vector3(0.42 * size, 0.38 * size, 0.58 * size)
  );
  addEllipsoid(
    root,
    definition.coatColor,
    new THREE.Vector3(0, 0.83 * size, 0.3 * size),
    new THREE.Vector3(0.23 * size, 0.24 * size, 0.23 * size)
  );
  for (const side of [-1, 1]) {
    addEllipsoid(
      root,
      definition.coatColor * 0.88,
      new THREE.Vector3(side * 0.3 * size, 0.48 * size, 0),
      new THREE.Vector3(0.13 * size, 0.2 * size, 0.34 * size)
    );
    addEllipsoid(
      root,
      legColor,
      new THREE.Vector3(side * 0.13 * size, 0.12 * size, 0.04 * size),
      new THREE.Vector3(0.055 * size, 0.16 * size, 0.06 * size)
    );
    addEllipsoid(
      root,
      0xffffff,
      new THREE.Vector3(side * 0.1 * size, 0.9 * size, 0.48 * size),
      new THREE.Vector3(0.055 * size, 0.065 * size, 0.045 * size)
    );
    addEllipsoid(
      root,
      0x252525,
      new THREE.Vector3(side * 0.1 * size, 0.9 * size, 0.515 * size),
      new THREE.Vector3(0.025 * size, 0.032 * size, 0.02 * size)
    );
  }
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.095 * size, 0.22 * size, 5),
    getMaterial(beakColor)
  );
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.78 * size, 0.55 * size);
  beak.castShadow = false;
  root.add(beak);

  if (definition.species === 'chicken') {
    addEllipsoid(
      root,
      0xc94437,
      new THREE.Vector3(0, 1.08 * size, 0.3 * size),
      new THREE.Vector3(0.12 * size, 0.11 * size, 0.12 * size)
    );
  }
  if (definition.species === 'turkey') {
    for (let feather = 0; feather < 5; feather += 1) {
      addEllipsoid(
        root,
        feather % 2 === 0 ? 0x9b694c : 0xc79a61,
        new THREE.Vector3(
          (feather - 2) * 0.11 * size,
          0.72 * size,
          -0.55 * size
        ),
        new THREE.Vector3(0.12 * size, 0.2 * size, 0.08 * size)
      );
    }
  }
  if (definition.species === 'goose') {
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09 * size, 0.13 * size, 0.42 * size, 7),
      getMaterial(definition.coatColor)
    );
    neck.position.set(0, 0.72 * size, 0.28 * size);
    neck.rotation.x = 0.35;
    neck.castShadow = false;
    root.add(neck);
  }
}

function createQuadrupedAnimal(
  root: THREE.Group,
  definition: FarmAnimalDefinition
): void {
  const size = definition.size;
  const species = definition.species;
  const headColor =
    species === 'sheep' || species === 'llama' || species === 'alpaca'
      ? 0x75624f
      : definition.coatColor;
  addEllipsoid(
    root,
    definition.coatColor,
    new THREE.Vector3(0, 0.66 * size, 0),
    new THREE.Vector3(0.5 * size, 0.38 * size, 0.76 * size)
  );
  if (species === 'sheep' || species === 'llama' || species === 'alpaca') {
    const woolPositions = [
      { x: -0.32, z: -0.12 },
      { x: 0.32, z: -0.12 },
      { x: -0.25, z: 0.32 },
      { x: 0.25, z: 0.32 },
    ];
    for (const { x, z } of woolPositions) {
      addEllipsoid(
        root,
        species === 'sheep' ? 0xf6f0e2 : definition.coatColor,
        new THREE.Vector3(x * size, 0.8 * size, z * size),
        new THREE.Vector3(0.29 * size, 0.29 * size, 0.3 * size)
      );
    }
  }
  if (species === 'llama' || species === 'alpaca') {
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17 * size, 0.27 * size, 0.8 * size, 7),
      getMaterial(definition.coatColor)
    );
    neck.position.set(0, 1.05 * size, 0.42 * size);
    neck.rotation.x = -0.18;
    neck.castShadow = false;
    root.add(neck);
  }
  addEllipsoid(
    root,
    headColor,
    new THREE.Vector3(
      0,
      species === 'llama' || species === 'alpaca' ? 1.42 * size : 0.8 * size,
      0.68 * size
    ),
    new THREE.Vector3(0.27 * size, 0.28 * size, 0.3 * size)
  );

  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      addEllipsoid(
        root,
        species === 'sheep' ? 0x5d554b : definition.coatColor,
        new THREE.Vector3(side * 0.31 * size, 0.25 * size, front * 0.48 * size),
        new THREE.Vector3(0.095 * size, 0.27 * size, 0.1 * size)
      );
    }
    addEllipsoid(
      root,
      0xffffff,
      new THREE.Vector3(side * 0.13 * size, 0.86 * size, 0.91 * size),
      new THREE.Vector3(0.065 * size, 0.07 * size, 0.045 * size)
    );
    addEllipsoid(
      root,
      0x242424,
      new THREE.Vector3(side * 0.13 * size, 0.86 * size, 0.95 * size),
      new THREE.Vector3(0.03 * size, 0.035 * size, 0.02 * size)
    );
  }

  if (species === 'cow') {
    for (const side of [-1, 1]) {
      addEllipsoid(
        root,
        0x35312d,
        new THREE.Vector3(side * 0.43 * size, 0.72 * size, -0.12 * size),
        new THREE.Vector3(0.07 * size, 0.18 * size, 0.3 * size)
      );
    }
  } else if (species === 'pig') {
    addEllipsoid(
      root,
      0xc77e7b,
      new THREE.Vector3(0, 0.72 * size, 0.95 * size),
      new THREE.Vector3(0.2 * size, 0.15 * size, 0.13 * size)
    );
    for (const side of [-1, 1]) {
      const ear = addEllipsoid(
        root,
        definition.coatColor,
        new THREE.Vector3(side * 0.22 * size, 1.02 * size, 0.63 * size),
        new THREE.Vector3(0.1 * size, 0.18 * size, 0.08 * size)
      );
      ear.rotation.z = side * 0.35;
    }
  } else if (species === 'goat') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.07 * size, 0.3 * size, 5),
        getMaterial(0x65503a)
      );
      horn.position.set(side * 0.14 * size, 1.08 * size, 0.65 * size);
      horn.rotation.z = side * 0.28;
      horn.castShadow = false;
      root.add(horn);
    }
  } else if (species === 'horse' || species === 'donkey') {
    addEllipsoid(
      root,
      0x382a23,
      new THREE.Vector3(0, 1.05 * size, 0.48 * size),
      new THREE.Vector3(0.16 * size, 0.36 * size, 0.17 * size)
    );
    if (species === 'donkey') {
      for (const side of [-1, 1]) {
        const ear = addEllipsoid(
          root,
          0x655a4d,
          new THREE.Vector3(side * 0.13 * size, 1.18 * size, 0.72 * size),
          new THREE.Vector3(0.08 * size, 0.28 * size, 0.09 * size)
        );
        ear.rotation.z = side * 0.16;
      }
    }
  } else if (species === 'rabbit') {
    for (const side of [-1, 1]) {
      const ear = addEllipsoid(
        root,
        definition.coatColor,
        new THREE.Vector3(side * 0.13 * size, 1.17 * size, 0.71 * size),
        new THREE.Vector3(0.09 * size, 0.32 * size, 0.08 * size)
      );
      ear.rotation.z = side * 0.18;
    }
  } else if (species === 'cat' || species === 'dog') {
    for (const side of [-1, 1]) {
      const ear = addEllipsoid(
        root,
        definition.coatColor,
        new THREE.Vector3(side * 0.16 * size, 1.03 * size, 0.69 * size),
        new THREE.Vector3(0.11 * size, 0.17 * size, 0.08 * size)
      );
      ear.rotation.z = side * 0.22;
    }
  }

  const tail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035 * size, 0.07 * size, 0.45 * size, 5),
    getMaterial(definition.coatColor)
  );
  tail.position.set(0, 0.74 * size, -0.83 * size);
  tail.rotation.x = -Math.PI / 3;
  tail.castShadow = false;
  root.add(tail);
}

function createAnimal(definition: FarmAnimalDefinition): THREE.Group {
  const root = new THREE.Group();
  if (isBird(definition.species)) {
    createBirdAnimal(root, definition);
  } else {
    createQuadrupedAnimal(root, definition);
  }
  return root;
}

function createFence(
  root: THREE.Group,
  pen: FarmPenDefinition,
  material: THREE.Material
): void {
  const halfWidth = pen.width / 2;
  const halfDepth = pen.depth / 2;
  const postMaterial = new THREE.MeshStandardMaterial({
    color: 0x76513a,
    roughness: 0.96,
  });
  const posts = Math.ceil(pen.width / 2.8);

  for (let index = 0; index <= posts; index += 1) {
    const progress = index / posts;
    const x = pen.x - halfWidth + progress * pen.width;
    for (const z of [pen.z - halfDepth, pen.z + halfDepth]) {
      addBox(
        root,
        new THREE.BoxGeometry(0.12, 1.05, 0.12),
        postMaterial,
        new THREE.Vector3(x, 0.53, z)
      );
    }
  }
  const sidePosts = Math.ceil(pen.depth / 2.8);
  for (let index = 0; index <= sidePosts; index += 1) {
    const progress = index / sidePosts;
    const z = pen.z - halfDepth + progress * pen.depth;
    for (const x of [pen.x - halfWidth, pen.x + halfWidth]) {
      addBox(
        root,
        new THREE.BoxGeometry(0.12, 1.05, 0.12),
        postMaterial,
        new THREE.Vector3(x, 0.53, z)
      );
    }
  }

  for (const y of [0.4, 0.82]) {
    addBox(
      root,
      new THREE.BoxGeometry(pen.width, 0.1, 0.1),
      material,
      new THREE.Vector3(pen.x, y, pen.z - halfDepth)
    );
    addBox(
      root,
      new THREE.BoxGeometry(pen.width, 0.1, 0.1),
      material,
      new THREE.Vector3(pen.x, y, pen.z + halfDepth)
    );
    addBox(
      root,
      new THREE.BoxGeometry(0.1, 0.1, pen.depth),
      material,
      new THREE.Vector3(pen.x - halfWidth, y, pen.z)
    );
    addBox(
      root,
      new THREE.BoxGeometry(0.1, 0.1, pen.depth),
      material,
      new THREE.Vector3(pen.x + halfWidth, y, pen.z)
    );
  }
}

function createBarn(root: THREE.Group): void {
  const red = new THREE.MeshStandardMaterial({
    color: 0xa84c3d,
    roughness: 0.92,
  });
  const roof = new THREE.MeshStandardMaterial({
    color: 0x45484b,
    roughness: 0.95,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0xf0e3c9,
    roughness: 0.88,
  });
  const barn = new THREE.Group();
  barn.position.set(9, 0, 0);
  addBox(
    barn,
    new THREE.BoxGeometry(8, 4.3, 6),
    red,
    new THREE.Vector3(0, 2.15, 0)
  );
  for (const side of [-1, 1]) {
    const roofPanel = addBox(
      barn,
      new THREE.BoxGeometry(4.7, 0.24, 6.5),
      roof,
      new THREE.Vector3(side * 1.65, 4.5, 0)
    );
    roofPanel.rotation.z = side * 0.5;
  }
  addBox(
    barn,
    new THREE.BoxGeometry(2.2, 2.8, 0.16),
    trim,
    new THREE.Vector3(0, 1.45, 3.08)
  );
  addBox(
    barn,
    new THREE.BoxGeometry(1, 2.65, 0.12),
    red,
    new THREE.Vector3(-0.55, 1.42, 3.18)
  );
  addBox(
    barn,
    new THREE.BoxGeometry(1, 2.65, 0.12),
    red,
    new THREE.Vector3(0.55, 1.42, 3.18)
  );
  for (const x of [-2.4, 2.4]) {
    addBox(
      barn,
      new THREE.BoxGeometry(0.48, 0.58, 0.12),
      trim,
      new THREE.Vector3(x, 2.75, 3.08)
    );
  }
  root.add(barn);
}

function createFarmSign(root: THREE.Group): void {
  const postMaterial = new THREE.MeshStandardMaterial({
    color: 0x76513a,
    roughness: 0.95,
  });
  const signMaterial = new THREE.MeshStandardMaterial({
    color: 0xd7bd84,
    roughness: 0.9,
  });
  const sign = new THREE.Group();
  sign.position.set(3, 0, 5);
  for (const x of [-0.8, 0.8]) {
    addBox(
      sign,
      new THREE.BoxGeometry(0.13, 1.8, 0.13),
      postMaterial,
      new THREE.Vector3(x, 0.9, 0)
    );
  }
  addBox(
    sign,
    new THREE.BoxGeometry(2.6, 0.78, 0.14),
    signMaterial,
    new THREE.Vector3(0, 1.7, 0)
  );

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create the farm sign.');
  context.fillStyle = '#d7bd84';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#3d3023';
  context.font = 'bold 42px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('HEARTHLIGHT FARM', 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.62),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  label.position.set(0, 1.7, 0.09);
  sign.add(label);
  root.add(sign);
}

function createCrops(root: THREE.Group): void {
  const soil = new THREE.MeshStandardMaterial({
    color: 0x73523a,
    roughness: 1,
  });
  const leaves = new THREE.MeshStandardMaterial({
    color: 0x5b9444,
    roughness: 0.9,
  });
  const cropPatch = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), soil);
  cropPatch.rotation.x = -Math.PI / 2;
  cropPatch.position.set(48, -0.05, 4);
  cropPatch.receiveShadow = false;
  root.add(cropPatch);

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const crop = addEllipsoid(
        root,
        0x82a84b,
        new THREE.Vector3(46 + column * 1.35, 0.28, 2 + row * 1.8),
        new THREE.Vector3(0.11, 0.32, 0.11)
      );
      crop.material = leaves;
      addEllipsoid(
        root,
        0x4f813d,
        new THREE.Vector3(45.8 + column * 1.35, 0.2, 2 + row * 1.8),
        new THREE.Vector3(0.22, 0.08, 0.1)
      );
    }
  }
}

function randomBetween(
  random: () => number,
  minimum: number,
  maximum: number
): number {
  return minimum + random() * (maximum - minimum);
}

export function createFarm(x: number, z: number): FarmScene {
  const root = new THREE.Group();
  root.position.set(x, -12.35, z);
  const grass = new THREE.MeshStandardMaterial({
    color: 0x7d9958,
    roughness: 1,
  });
  const soil = new THREE.MeshStandardMaterial({
    color: 0x8c704a,
    roughness: 1,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x8c6745,
    roughness: 0.95,
  });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(48, 30), grass);
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(29, -0.1, 6);
  root.add(patch);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 25), soil);
  path.rotation.x = -Math.PI / 2;
  path.position.set(15, -0.075, 6);
  root.add(path);
  createBarn(root);
  createFarmSign(root);
  createCrops(root);

  const penById = new Map(FARM_PENS.map((pen) => [pen.id, pen]));
  for (const pen of FARM_PENS) createFence(root, pen, wood);

  const animalCounts = new Map(FARM_PENS.map((pen) => [pen.id, 0]));
  const animals: FarmAnimalVisual[] = [];
  let randomState = 4871;
  const random = (): number => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 0x100000000;
  };

  for (const definition of FARM_ANIMALS) {
    const pen = penById.get(definition.penId);
    if (!pen) throw new Error(`Missing farm pen ${definition.penId}.`);
    const columns = Math.max(2, Math.floor(pen.width / 3));
    for (let index = 0; index < definition.count; index += 1) {
      const positionInPen = animalCounts.get(pen.id) ?? 0;
      animalCounts.set(pen.id, positionInPen + 1);
      const column = positionInPen % columns;
      const row = Math.floor(positionInPen / columns);
      const rootAnimal = createAnimal(definition);
      rootAnimal.position.set(
        pen.x - ((columns - 1) * 2.2) / 2 + column * 2.2,
        0,
        pen.z - 2.4 + row * 2.2
      );
      root.add(rootAnimal);
      animals.push({
        root: rootAnimal,
        pen,
        speed: 0.32 + random() * 0.2,
        targetX: randomBetween(
          random,
          pen.x - pen.width * 0.32,
          pen.x + pen.width * 0.32
        ),
        targetZ: randomBetween(
          random,
          pen.z - pen.depth * 0.28,
          pen.z + pen.depth * 0.28
        ),
        waitSeconds: random() * 3,
        phase: random() * Math.PI * 2,
      });
    }
  }

  return {
    root,
    update(deltaSeconds: number): void {
      for (const animal of animals) {
        animal.waitSeconds -= deltaSeconds;
        const deltaX = animal.targetX - animal.root.position.x;
        const deltaZ = animal.targetZ - animal.root.position.z;
        const distance = Math.hypot(deltaX, deltaZ);
        if (animal.waitSeconds <= 0 && distance < 0.3) {
          animal.targetX = randomBetween(
            random,
            animal.pen.x - animal.pen.width * 0.32,
            animal.pen.x + animal.pen.width * 0.32
          );
          animal.targetZ = randomBetween(
            random,
            animal.pen.z - animal.pen.depth * 0.28,
            animal.pen.z + animal.pen.depth * 0.28
          );
          animal.waitSeconds = 1 + random() * 3;
          continue;
        }
        if (animal.waitSeconds > 0 || distance < 0.001) continue;

        const step = Math.min(distance, animal.speed * deltaSeconds);
        animal.root.position.x += (deltaX / distance) * step;
        animal.root.position.z += (deltaZ / distance) * step;
        animal.root.rotation.y = Math.atan2(deltaX, deltaZ);
        animal.root.position.y =
          Math.abs(Math.sin(performance.now() / 180 + animal.phase)) * 0.025;
      }
    },
  };
}
