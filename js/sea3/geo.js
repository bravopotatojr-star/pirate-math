// 꼭짓점 색을 가진 모형을 조각조각 모아 하나의 BufferGeometry로 만든다.
import * as THREE from '../../vendor/three/build/three.module.js';

export const lin = c => [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2), c[3] || 0];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();

export class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; }
  get n() { return this.p.length / 3; }
  vert(x, y, z, col) { this.p.push(x, y, z); this.c.push(col[0], col[1], col[2], col[3] || 0); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quadI(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // 따로 떨어진 네모 (모서리가 각지게)
  quad(p0, p1, p2, p3, col) { const a = this.vert(p0[0], p0[1], p0[2], col), b = this.vert(p1[0], p1[1], p1[2], col), c = this.vert(p2[0], p2[1], p2[2], col), d = this.vert(p3[0], p3[1], p3[2], col); this.quadI(a, b, c, d); }
  tri3(p0, p1, p2, col) { const a = this.vert(p0[0], p0[1], p0[2], col), b = this.vert(p1[0], p1[1], p1[2], col), c = this.vert(p2[0], p2[1], p2[2], col); this.tri(a, b, c); }
  // three 기본 도형을 행렬로 옮겨 넣는다
  add(g, m, col) {
    const pos = g.attributes.position, base = this.n;
    for (let k = 0; k < pos.count; k++) { _v.fromBufferAttribute(pos, k); if (m) _v.applyMatrix4(m); this.vert(_v.x, _v.y, _v.z, col); }
    if (g.index) { const ix = g.index.array; for (let k = 0; k < ix.length; k++) this.i.push(base + ix[k]); } else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    g.dispose();
  }
  box(cx, cy, cz, w, h, d, col, ry) { _m.makeRotationY(ry || 0); _m.setPosition(cx, cy + h / 2, cz); this.add(new THREE.BoxGeometry(w, h, d), _m, col); }
  // 두 점을 잇는 둥근 막대 (r0: 시작 굵기, r1: 끝 굵기)
  cyl(a, b, r0, r1, col, seg) {
    _a.fromArray(a); _b.fromArray(b); const len = _a.distanceTo(_b); if (len < 1e-6) return;
    _v.copy(_b).sub(_a).normalize(); _q.setFromUnitVectors(_up, _v);
    _m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
    this.add(new THREE.CylinderGeometry(r1 == null ? r0 : r1, r0, len, seg || 7, 1), _m, col);
  }
  ball(c, r, col, sy) { _m.makeScale(r, r * (sy || 1), r); _m.setPosition(c[0], c[1], c[2]); this.add(new THREE.IcosahedronGeometry(1, 1), _m, col); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i); g.computeVertexNormals();
    return g;
  }
}

// 선 묶음 (밧줄)
export class Lines {
  constructor() { this.p = []; this.c = []; }
  seg(a, b, col) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]); for (let k = 0; k < 2; k++) this.c.push(col[0], col[1], col[2], 0); }
  build() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nor = new Float32Array(n * 3); for (let k = 0; k < n; k++) nor[k * 3 + 1] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return g;
  }
}
