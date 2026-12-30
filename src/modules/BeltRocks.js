import * as THREE from 'three';

// Displacement depends only on position, so the duplicated vertices of each face stay joined.
function rockGeometry(detail, seed) {
    const geometry = detail < 0 ? new THREE.TetrahedronGeometry(1) : new THREE.IcosahedronGeometry(1, detail);
    const position = geometry.attributes.position;
    const vertex = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i);
        const lumps = 0.3 * Math.sin(3.1 * vertex.x + seed) * Math.sin(2.7 * vertex.y + seed * 1.7)
            + 0.2 * Math.sin(4.3 * vertex.z + 2 * vertex.x + seed * 2.3);
        vertex.multiplyScalar(1 + lumps);
        position.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

/**
 * Attaches irregular 3D rocks to a belt point cloud. The points stay the source of
 * truth for picking and scaling, and keep distant rocks visible as tiny cores.
 * detail -1 uses a tetrahedron shard for the smallest debris.
 */
export function addBeltRocks(points, { detail, variants = 1, radius = 0.4, fill = 0.12 }) {
    const { position, color, size } = points.geometry.attributes;
    const material = new THREE.MeshLambertMaterial({ flatShading: true, transparent: true });
    material.emissive.setScalar(fill);
    // Faint view-facing fill keeps facets readable on the night side.
    material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= diffuseColor.rgb * (0.2 + 0.8 * pow(abs(dot(normal, normalize(vViewPosition))), 2.0));'
        );
    };
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const meshes = Array.from({ length: variants }, (_, variant) => {
        const count = Math.ceil((position.count - variant) / variants);
        const mesh = new THREE.InstancedMesh(rockGeometry(detail, Math.random() * 100), material, count);
        for (let i = 0; i < count; i++) {
            const index = variant + i * variants;
            const scale = size.getX(index) * radius;
            dummy.position.fromBufferAttribute(position, index);
            dummy.rotation.set(Math.random() * 2 * Math.PI, Math.random() * 2 * Math.PI, Math.random() * 2 * Math.PI);
            dummy.scale.set(scale * (0.7 + Math.random() * 0.6), scale * (0.7 + Math.random() * 0.6), scale * (0.7 + Math.random() * 0.6));
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            mesh.setColorAt(i, tint.fromBufferAttribute(color, index));
        }
        mesh.computeBoundingSphere();
        mesh.raycast = () => {}; // picking stays on the points
        points.add(mesh);
        return mesh;
    });
    // Shrink the point cores so they sit inside their rocks.
    points.geometry.setAttribute('particleSize', new THREE.BufferAttribute(size.array.map(value => value * 0.3), 1));

    points.userData.syncRocks = () => {
        const matrix = new THREE.Matrix4();
        const center = new THREE.Vector3();
        meshes.forEach((mesh, variant) => {
            for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, matrix);
                matrix.setPosition(center.fromBufferAttribute(position, variant + i * variants));
                mesh.setMatrixAt(i, matrix);
            }
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
        });
    };
}
