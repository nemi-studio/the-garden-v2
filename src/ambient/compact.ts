import { BufferAttribute, BufferGeometry, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4,
  PerspectiveCamera, Sphere, Vector3 } from 'three/webgpu'

/** A stable subset of existing records, never a new scatter or a shorter random stream.
 * Includes a conservative bow/wind margin. No front-facing leaf is randomly thinned. */
export function compactLockedMesh(source: InstancedMesh, camera?: PerspectiveCamera): InstancedMesh {
  const frustum = camera ? new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem) : null
  const matrix = new Matrix4(), centre = new Vector3(), sphere = new Sphere()
  source.geometry.computeBoundingSphere()
  const bounds = source.geometry.boundingSphere!
  const size = source.geometry.getAttribute('aMarkSize')
  const keep: number[] = []
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix)
    const scale = matrix.getMaxScaleOnAxis()
    if (scale === 0) continue
    centre.copy(bounds.center).applyMatrix4(matrix)
    const bow = size ? Math.hypot(size.getZ(i), size.getW(i)) : 0
    sphere.set(centre, bounds.radius * scale + bow + 2)
    if (!frustum || frustum.intersectsSphere(sphere)) keep.push(i)
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(source.geometry.index)
  for (const [name, attribute] of Object.entries(source.geometry.attributes)) {
    if (!(attribute instanceof InstancedBufferAttribute)) { geometry.setAttribute(name, attribute); continue }
    if (attribute.meshPerAttribute !== 1) throw new Error(`Unsupported instance divisor: ${name}`)
    const values = new Float32Array(keep.length * attribute.itemSize)
    for (let k = 0; k < keep.length; k++) for (let n = 0; n < attribute.itemSize; n++)
      values[k * attribute.itemSize + n] = (attribute as BufferAttribute).array[keep[k] * attribute.itemSize + n]
    geometry.setAttribute(name, new InstancedBufferAttribute(values, attribute.itemSize, attribute.normalized))
  }
  const result = new InstancedMesh(geometry, source.material, keep.length)
  for (let k = 0; k < keep.length; k++) { source.getMatrixAt(keep[k], matrix); result.setMatrixAt(k, matrix) }
  result.name = source.name
  result.renderOrder = source.renderOrder
  result.layers.mask = source.layers.mask
  result.frustumCulled = false
  result.castShadow = source.castShadow
  result.receiveShadow = source.receiveShadow
  result.visible = source.visible && keep.length > 0
  result.userData.ambient = { before: source.count, after: keep.length }
  return result
}
