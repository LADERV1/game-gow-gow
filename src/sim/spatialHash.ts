export interface SpatialEntity {
  id: number;
  x: number;
  z: number;
  radius: number;
}

export class SpatialHash<T extends SpatialEntity> {
  private readonly cellSize: number;
  private readonly invCell: number;
  private readonly buckets = new Map<number, T[]>();

  constructor(cellSize = 3.5) {
    this.cellSize = cellSize;
    this.invCell = 1 / cellSize;
  }

  private hash(cx: number, cz: number): number {
    return ((cx + 4096) << 13) ^ (cz + 4096);
  }

  clear(): void {
    for (const list of this.buckets.values()) {
      list.length = 0;
    }
  }

  insert(entity: T): void {
    const cx = Math.floor(entity.x * this.invCell);
    const cz = Math.floor(entity.z * this.invCell);
    const key = this.hash(cx, cz);
    let list = this.buckets.get(key);
    if (!list) {
      list = [];
      this.buckets.set(key, list);
    }
    list.push(entity);
  }

  queryRadius(x: number, z: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const r = radius + this.cellSize * 0.5;
    const minX = Math.floor((x - r) * this.invCell);
    const maxX = Math.floor((x + r) * this.invCell);
    const minZ = Math.floor((z - r) * this.invCell);
    const maxZ = Math.floor((z + r) * this.invCell);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const list = this.buckets.get(this.hash(cx, cz));
        if (!list || list.length === 0) continue;
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const dx = item.x - x;
          const dz = item.z - z;
          const lim = radius + item.radius;
          if (dx * dx + dz * dz <= lim * lim) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  findNearest(x: number, z: number, maxRadius: number, filter?: (e: T) => boolean): T | null {
    const minX = Math.floor((x - maxRadius) * this.invCell);
    const maxX = Math.floor((x + maxRadius) * this.invCell);
    const minZ = Math.floor((z - maxRadius) * this.invCell);
    const maxZ = Math.floor((z + maxRadius) * this.invCell);

    let best: T | null = null;
    let bestD2 = maxRadius * maxRadius;

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const list = this.buckets.get(this.hash(cx, cz));
        if (!list || list.length === 0) continue;
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (filter && !filter(item)) continue;
          const dx = item.x - x;
          const dz = item.z - z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = item;
          }
        }
      }
    }
    return best;
  }
}
