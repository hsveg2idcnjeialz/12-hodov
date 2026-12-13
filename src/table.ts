import {
  DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, PCFSoftShadowMap, PlaneGeometry, Scene, SphereGeometry, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BoardState } from './engine.ts';
import { reducedMotion } from './motion.ts';

const inks = { blue: 0x2384ee, green: 0x55bf64, red: 0xff5441, yellow: 0xffbf22 };
const angle = .31;
const depth = Math.cos(angle);

export function createTable(board: HTMLElement) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  canvas.className = 'table';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 4000);
  camera.position.z = 2000;
  const sun = new DirectionalLight(0xfff1de, 2.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = .65;
  sun.shadow.bias = -.00012;
  scene.add(sun, sun.target, new HemisphereLight(0xfffaff, 0xc3d1db, 1.94));
  const world = new Group();
  world.rotation.x = angle;
  scene.add(world);
  const materials = new Map<number, MeshStandardMaterial>();
  function material(color: number) {
    if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: .48 }));
    return materials.get(color)!;
  }
  const floor = new Mesh(new PlaneGeometry(1, 1), material(0xb6decd));
  floor.receiveShadow = true;
  world.add(floor);
  const field = new Group();
  const landscape = new Group();
  world.add(field, landscape);

  const sphere = new SphereGeometry(1, 20, 14);
  function pebble(parent: Group, color: number, x: number, y: number, z: number, radius: number, height: number) {
    const mesh = new Mesh(sphere, material(color));
    mesh.scale.set(radius, radius, height);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function box(parent: Group, color: number, w: number, h: number, d: number, radius: number, z: number) {
    const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material(color));
    mesh.position.z = z;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // Local coordinates are in tabletop units. The camera looks down from the near edge.
  function grove(x: number, y: number, scale: number) {
    const group = new Group();
    group.position.set(x, y, 0);
    group.scale.setScalar(scale);
    landscape.add(group);
    for (const [px, py, size, color] of [[0, 0, 1, 0x238262], [67, -32, .62, 0x5ca449], [-51, 22, .76, 0x126b60]]) {
      pebble(group, 0x945031, px, py, 23 * size, 12 * size, 31 * size);
      pebble(group, color, px, py, 67 * size, 44 * size, 55 * size);
      pebble(group, color, px - 14 * size, py, 103 * size, 29 * size, 39 * size);
    }
    for (const [px, py] of [[-12, -84], [21, -103], [94, -78]]) {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        pebble(group, 0xfffbee, px + 8 * Math.cos(a), py + 8 * Math.sin(a), 5, 6, 4);
      }
      pebble(group, 0xffb71b, px, py, 8, 6, 5);
    }
  }

  function mushrooms(x: number, y: number, scale: number) {
    const patch = new Group();
    patch.position.set(x, y, 0);
    patch.scale.setScalar(scale);
    landscape.add(patch);
    for (const [px, py, radius] of [[0, 0, 35], [53, -32, 19], [-38, -45, 16]]) {
      pebble(patch, 0xffedb5, px, py, radius * .55, radius * .43, radius * .67);
      pebble(patch, 0xf2442e, px, py, radius, radius, radius * .65);
      for (const [dx, dy] of [[-.35, .37], [.43, .14], [-.14, -.5]]) {
        const z = radius * (1 + .65 * Math.sqrt(1 - dx ** 2 - dy ** 2));
        pebble(patch, 0xfff6df, px + dx * radius, py + dy * radius, z, radius * .154, radius * .074);
      }
    }
  }

  const tileGeometry = new RoundedBoxGeometry(.94, .94, .46, 3, .128);
  const wellGeometry = new RoundedBoxGeometry(.96, .96, .19, 2, .085);
  const studGeometry = new RoundedBoxGeometry(.43, .43, .11, 3, .055);
  const tiles: Group[] = [];
  let size = 0;
  let state: BoardState = [];
  let animation = 0;
  const frame = board.parentElement!;
  const sheet = document.querySelector<HTMLElement>('.sheet')!;

  function layout() {
    if (!size) return;
    const rect = frame.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = Math.max(innerHeight, sheet.offsetHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height);
    camera.right = width;
    camera.top = height;
    camera.updateProjectionMatrix();
    const span = Math.max(width, height) * .74;
    sun.target.position.set(width / 2, height / 2, 0);
    sun.position.set(width / 2 - 355, height / 2 + 260, 1210);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, far: 3200 });
    sun.shadow.camera.updateProjectionMatrix();
    floor.position.set(width / 2, height / depth / 2, 0);
    floor.scale.set(width + 4, height / depth + 4, 1);
    landscape.clear();
    const margin = (width - sheet.offsetWidth) / 2;
    const scale = Math.min(1.45, Math.max(.45, margin / 145));
    if (margin > 85) {
      grove(margin * .35, height * .8 / depth, scale);
      grove(width - margin * .42, height * .35 / depth, scale);
      mushrooms(margin * .49, height * .19 / depth, scale);
      mushrooms(width - margin * .5, height * .86 / depth, scale * .72);
    } else {
      grove(4, height / depth - 15, .41);
      mushrooms(width - 18, height / depth - 27, .49);
    }
    const first = board.children[0].getBoundingClientRect();
    const second = board.children[1].getBoundingClientRect();
    const pitch = second.left - first.left;
    field.scale.set(pitch, pitch / depth, pitch);
    field.position.set(rect.left + rect.width / 2, (height - rect.top - scrollY - rect.height / 2 + .49 * pitch * Math.sin(angle)) / depth, 0);
    renderer.render(scene, camera);
  }

  function build() {
    for (const obj of field.children) {
      if (obj instanceof Mesh && obj.geometry !== wellGeometry) obj.geometry.dispose();
    }
    field.clear();
    tiles.length = 0;
    const rim = size + (innerWidth <= 710 ? .74 : .96);
    box(field, 0xc5854f, rim, rim, .44, .21, .22);
    box(field, 0xffda99, rim, rim, .34, .16, .42);
    box(field, 0xad7746, size + .16, size + .16, .18, .08, .516);
    for (let i = 0; i < size * size; i++) {
      const x = i % size - (size - 1) / 2;
      const y = (size - 1) / 2 - Math.floor(i / size);
      const well = new Mesh(wellGeometry, material(0xffdeae));
      well.position.set(x, y, .55);
      well.receiveShadow = true;
      field.add(well);
      const tile = new Group();
      tile.position.set(x, y, .8);
      const block = new Mesh(tileGeometry, material(inks.blue));
      const stud = new Mesh(studGeometry, block.material);
      stud.position.z = .24;
      block.castShadow = stud.castShadow = block.receiveShadow = true;
      tile.add(block, stud);
      field.add(tile);
      tiles.push(tile);
    }
  }

  function update(next: BoardState, placed?: BoardState) {
    cancelAnimationFrame(animation);
    const previous = state;
    state = next;
    const resized = size !== state.length;
    size = state.length;
    if (resized) build();
    const moving: { tile: Group; clearing: boolean }[] = [];
    tiles.forEach((tile, i) => {
      const r = Math.floor(i / size);
      const c = i % size;
      const ink = state[r][c];
      const shown = reducedMotion() ? ink : placed?.[r][c] ?? ink;
      tile.visible = !!shown;
      tile.scale.setScalar(1);
      tile.rotation.set(0, 0, 0);
      tile.position.z = .8;
      if (!shown) return;
      for (const mesh of tile.children) (mesh as Mesh).material = material(inks[shown]);
      if (placed && !reducedMotion() && (!ink || !previous[r][c])) moving.push({ tile, clearing: !ink });
    });
    if (resized) layout();
    const start = performance.now();
    function draw(now: number) {
      const t = Math.min(1, Math.max(0, now - start) / 310);
      for (const { tile, clearing } of moving) {
        if (clearing) {
          tile.position.z = .8 + 1.25 * Math.sin(t * Math.PI);
          tile.rotation.x = t * 1.7;
          tile.rotation.z = t * .6;
          tile.scale.setScalar(1 - t ** 2);
          tile.visible = t < 1;
        } else {
          tile.position.z = .8 + .95 * (1 - t) ** 2 * Math.abs(Math.cos(t * 5));
        }
      }
      const clearing = moving.some((item) => item.clearing);
      for (const prop of landscape.children) {
        prop.rotation.y = clearing ? .105 * Math.sin(t * Math.PI * 2) * (1 - t) : 0;
      }
      renderer.render(scene, camera);
      if (moving.length && t < 1) animation = requestAnimationFrame(draw);
    }
    draw(start);
  }
  const observer = new ResizeObserver(layout);
  observer.observe(sheet);
  observer.observe(frame);
  window.addEventListener('resize', layout);
  canvas.addEventListener('webglcontextlost', () => document.body.classList.remove('spatial'));
  canvas.addEventListener('webglcontextrestored', () => {
    layout();
    document.body.classList.add('spatial');
  });
  document.body.prepend(canvas);
  document.body.classList.add('spatial');
  return update;
}
