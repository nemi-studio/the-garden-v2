/**
 * THE SKY AS VOLUME, not a backdrop.
 *
 * A unit shell that RIDES THE CAMERA, shaded by `Atmosphere.skyColor` — the same
 * function the ground haze dissolves into. Because the shell rides the camera and is
 * drawn without depth, its radius is an angular convenience, not a distance: nothing in
 * the scene can ever be "outside the sky", and the far clip plane only has to clear the
 * ground.
 *
 * The starfield is not here. Stars are the ONE SUBSTANCE (world/substance.ts) dusted
 * onto the sky — the same implementation that dusts the ground. That is the point.
 */

import {
  BackSide,
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  type PerspectiveCamera,
} from 'three/webgpu'
import { cameraPosition, positionWorld } from 'three/tsl'
import type { Atmosphere } from './atmosphere'
import { SKY_RADIUS } from './config'

export class Sky {
  readonly mesh: Mesh

  constructor(atmosphere: Atmosphere) {
    const geometry = new SphereGeometry(SKY_RADIUS, 72, 48)
    const material = new MeshBasicNodeMaterial()
    material.side = BackSide
    material.depthWrite = false
    material.depthTest = false
    // NOT fogged: the sky IS the fog's terminal colour. Fogging it would apply the
    // transform twice and put a seam exactly where the charter forbids one.
    material.fog = false

    const dir = positionWorld.sub(cameraPosition).normalize()
    material.colorNode = atmosphere.skyColor(dir)

    this.mesh = new Mesh(geometry, material)
    this.mesh.name = 'sky'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -1000
  }

  update(camera: PerspectiveCamera): void {
    this.mesh.position.copy(camera.position)
  }
}
