import { DataTexture, DoubleSide, Group, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three/webgpu';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { hexColor } from '../core/color';
import { clamp, lerp } from '../core/math';
import type { PlantMesh } from '../core/mesh';
import { toGeometry } from '../library/three/geometry';
import { createProceduralBarkPixels } from '../surfaces/bark';
import { createLeafPixels, LEAF_ALPHA_TEST } from '../surfaces/leaves';
import type { GeneratedTree } from '../trees/generateTree';

const CHANNELS = ['r', 'g', 'b'] as const;
const PICTURE_SIZE = 512;

const display = (c: number): number => Math.round(clamp(c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);

function picture(data: Uint8Array, size: number): DataTexture {
  const texture = new DataTexture(data as Uint8Array<ArrayBuffer>, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** The leaf picture with its colours in it, since other programs lack this library's shader. */
function leafPicture({ species }: GeneratedTree, shade: string, light: string): DataTexture {
  const { levels, size } = createLeafPixels(species.leaf, PICTURE_SIZE);
  const [dark, bright, bark] = [shade, light, species.palette.bark].map(hexColor);
  const source = levels[0];
  const data = new Uint8Array(source.length);
  for (let at = 0; at < source.length; at += 4) {
    const [value, tone, wood] = [source[at] / 127.5, source[at + 1] / 255, source[at + 2] / 255];
    const share = clamp(0.35 + tone * 0.4);
    CHANNELS.forEach((key, channel) => {
      data[at + channel] = display(lerp(lerp(dark[key], bright[key], share) * value, bark[key] * 0.42, wood));
    });
    data[at + 3] = source[at + 3];
  }
  return picture(data, size);
}

function barkPicture({ species }: GeneratedTree): DataTexture {
  const { albedoHeight, resolution } = createProceduralBarkPixels({ profile: species.bark, resolution: PICTURE_SIZE });
  const tint = hexColor(species.palette.bark);
  const data = new Uint8Array(albedoHeight.length);
  for (let at = 0; at < data.length; at += 4) {
    CHANNELS.forEach((key, channel) => {
      data[at + channel] = display((albedoHeight[at + channel] / 255) ** 2 * tint[key] * 3.1);
    });
    data[at + 3] = 255;
  }
  const texture = picture(data, resolution);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

/** A mesh other programs can read; `shaded` turns the baked light share into a grey vertex colour. */
function plainMesh(mesh: PlantMesh, name: string, material: MeshStandardMaterial, shaded: boolean): Mesh {
  const geometry = toGeometry(mesh, name);
  geometry.deleteAttribute('motion');
  if (shaded) {
    const color = geometry.getAttribute('color').clone();
    for (let index = 0; index < color.count; index += 1) {
      const light = color.getX(index);
      color.setXYZ(index, light, light, light);
    }
    geometry.setAttribute('color', color);
  }
  const result = new Mesh(geometry, material);
  result.name = name;
  return result;
}

async function write(group: Group): Promise<Blob> {
  const data = await new GLTFExporter().parseAsync(group, { binary: true });
  return new Blob([data as ArrayBuffer], { type: 'model/gltf-binary' });
}

/** One level of a tree as a GLB with plain PBR materials. */
export async function exportTreeGlb(
  tree: GeneratedTree,
  level: number,
  { shade, light }: { readonly shade: string; readonly light: string } = tree.species.palette
): Promise<Blob> {
  const { wood, foliage } = tree.levels[level];
  const group = new Group();
  group.name = tree.species.id;
  group.add(plainMesh(wood, 'wood', new MeshStandardMaterial({ map: barkPicture(tree), roughness: 0.9, vertexColors: true }), true));
  if (foliage.indices.length > 0) {
    const map = leafPicture(tree, shade, light);
    const material = new MeshStandardMaterial({ map, alphaTest: LEAF_ALPHA_TEST, side: DoubleSide, roughness: 0.8, vertexColors: true });
    group.add(plainMesh(foliage, 'leaves', material, true));
  }
  return write(group);
}

/** An understory plant, whose colours are all in its vertices. */
export async function exportPlantGlb(id: string, mesh: PlantMesh): Promise<Blob> {
  const group = new Group();
  group.name = id;
  group.add(plainMesh(mesh, id, new MeshStandardMaterial({ side: DoubleSide, roughness: 0.85, vertexColors: true }), false));
  return write(group);
}
