import * as THREE from "three";
import {
  CONE_EPS,
  CRATE_PUSH,
  GOAL_R,
  LAMP_ROT_SPEED,
  LIGHT_DAMAGE_PER_S,
  PLAYER_R,
  MOVE_SPEED,
  STALKER_CONTACT_DPS,
  STALKER_HUNT_BELOW,
  STALKER_IDLE_DRIFT,
  STALKER_R,
  STALKER_SPEED,
} from "./constants";

export type ShadowHud = {
  healthPct: number;
  exposurePct: number;
  runSec: number;
  medalLabel: "NONE" | "GOLD";
  lampBroken: boolean;
  stalkerHunting: boolean;
};

export class ShadowGame {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  readonly playerPos = new THREE.Vector3(0, PLAYER_R, 8);
  private readonly raycaster = new THREE.Raycaster();

  private phase: "menu" | "playing" | "won" = "menu";
  private health = 100;
  private exposureAccum = 0;
  private runTime = 0;
  private damageTakenTotal = 0;
  private readonly keys = new Set<string>();
  private yaw = 0;

  private readonly lampPivot = new THREE.Group();
  private readonly spot: THREE.SpotLight;
  private readonly spotTarget: THREE.Object3D;
  private lampBroken = false;

  private readonly playerMesh: THREE.Mesh;
  private crate!: THREE.Mesh;
  private readonly occluders: THREE.Mesh[] = [];
  private crateVel = new THREE.Vector3();

  private readonly goalPos = new THREE.Vector3(0, 0, -16);

  private readonly stalkerPos = new THREE.Vector3(-7.5, STALKER_R, -3);
  private readonly stalkerHome = new THREE.Vector3(-7.5, STALKER_R, -3);
  private readonly stalkerMesh: THREE.Mesh;

  private lastStalkerHunt = false;

  private readonly tmpV = new THREE.Vector3();
  private readonly tmpP = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x050810, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 220);

    this.scene.fog = new THREE.Fog(0x080c18, 35, 110);
    this.scene.add(new THREE.AmbientLight(0x4468aa, 0.12));

    /* Spotlight rig — beam axis passes toward origin on the floor */
    this.lampPivot.position.set(0, 14, 5);
    this.spot = new THREE.SpotLight(0xfff5e8, 140, 0, 0.52, 0.42, 1.8);
    this.spot.position.set(0, 0, 0);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(2048, 2048);
    this.spot.shadow.camera.near = 2;
    this.spot.shadow.camera.far = 80;
    this.lampPivot.add(this.spot);

    this.spotTarget = new THREE.Object3D();
    this.spotTarget.position.set(0, -14, -5);
    this.lampPivot.add(this.spotTarget);
    this.spot.target = this.spotTarget;

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.22, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x2a3248, metalness: 0.4, roughness: 0.55 }),
    );
    pole.position.set(0, -7, 0);
    this.lampPivot.add(pole);

    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.9, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x1c2438,
        side: THREE.DoubleSide,
        metalness: 0.5,
        roughness: 0.45,
      }),
    );
    hood.rotation.x = Math.PI * 0.5;
    hood.position.set(0, -0.2, 0);
    this.lampPivot.add(hood);

    this.scene.add(this.lampPivot);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(56, 56),
      new THREE.MeshStandardMaterial({ color: 0x141a28, roughness: 0.92 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.1, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x5c4034, roughness: 0.65 }),
    );
    this.crate.position.set(4, 0.55, 2);
    this.crate.castShadow = true;
    this.crate.receiveShadow = true;
    this.scene.add(this.crate);
    this.occluders.push(this.crate);

    const goalRing = new THREE.Mesh(
      new THREE.RingGeometry(GOAL_R * 0.85, GOAL_R, 40),
      new THREE.MeshBasicMaterial({
        color: 0x66ffbb,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    goalRing.rotation.x = -Math.PI / 2;
    goalRing.position.copy(this.goalPos).add(new THREE.Vector3(0, 0.04, 0));
    this.scene.add(goalRing);

    this.playerMesh = new THREE.Mesh(
      new THREE.SphereGeometry(PLAYER_R, 22, 14),
      new THREE.MeshStandardMaterial({ color: 0x88aacc, roughness: 0.45 }),
    );
    this.playerMesh.castShadow = true;
    this.scene.add(this.playerMesh);

    const glow = new THREE.PointLight(0x66ffcc, 0.8, 14, 2);
    glow.position.copy(this.goalPos).add(new THREE.Vector3(0, 1.2, 0));
    this.scene.add(glow);

    this.stalkerMesh = new THREE.Mesh(
      new THREE.SphereGeometry(STALKER_R, 20, 14),
      new THREE.MeshStandardMaterial({
        color: 0x2a0818,
        emissive: 0x661028,
        emissiveIntensity: 0.35,
        roughness: 0.42,
        metalness: 0.2,
      }),
    );
    this.stalkerMesh.castShadow = true;
    this.scene.add(this.stalkerMesh);

    this.playerMesh.position.copy(this.playerPos);
    this.camera.position.set(0, 18, 24);
    this.camera.lookAt(0, 0, -4);

    window.addEventListener("keydown", (e) => this.keys.add(e.code));
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));

    document.addEventListener("mousemove", (e) => {
      if (this.phase !== "playing" || document.pointerLockElement !== this.renderer.domElement) return;
      this.yaw -= e.movementX * 0.0022;
    });

    this.resize(window.innerWidth, window.innerHeight);
  }

  startRun(): void {
    this.phase = "playing";
    this.health = 100;
    this.exposureAccum = 0;
    this.damageTakenTotal = 0;
    this.runTime = 0;
    this.lampBroken = false;
    this.spot.intensity = 140;
    this.playerPos.set(0, PLAYER_R, 8);
    this.yaw = 0;
    this.crate.position.set(4, 0.55, 2);
    this.crateVel.set(0, 0, 0);
    this.lampPivot.rotation.y = 0;
    this.stalkerPos.copy(this.stalkerHome);
    void this.renderer.domElement.requestPointerLock();
  }

  private getExposure01(): number {
    if (this.lampBroken) return 0;

    const lightPos = this.tmpP;
    this.spot.getWorldPosition(lightPos);
    const toPlayer = this.tmpV.copy(this.playerPos).sub(lightPos);
    const dist = toPlayer.length();
    if (dist < 0.08) return 1;
    toPlayer.multiplyScalar(1 / dist);

    const tgt = new THREE.Vector3();
    this.spot.target.getWorldPosition(tgt);
    const axis = tgt.sub(lightPos).normalize();

    const cosHalf = Math.cos(this.spot.angle / 2);
    if (toPlayer.dot(axis) < cosHalf - CONE_EPS) return 0;

    this.raycaster.set(lightPos, toPlayer);
    this.raycaster.far = dist + 0.15;
    const hits = this.raycaster.intersectObjects(this.occluders, false);
    if (hits.length > 0 && hits[0]!.distance < dist - 0.06) return 0;

    return 1;
  }

  private integrate(dt: number): void {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let wish = new THREE.Vector3();
    if (this.keys.has("KeyW")) wish.add(forward);
    if (this.keys.has("KeyS")) wish.sub(forward);
    if (this.keys.has("KeyD")) wish.add(right);
    if (this.keys.has("KeyA")) wish.sub(right);
    if (wish.lengthSq() > 1e-8) wish.normalize().multiplyScalar(MOVE_SPEED);

    this.playerPos.x += wish.x * dt;
    this.playerPos.z += wish.z * dt;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -24, 24);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -24, 24);

    if (this.keys.has("KeyQ")) this.lampPivot.rotation.y += LAMP_ROT_SPEED * dt;
    if (this.keys.has("KeyE")) this.lampPivot.rotation.y -= LAMP_ROT_SPEED * dt;

    /* Crate push */
    const dx = this.playerPos.x - this.crate.position.x;
    const dz = this.playerPos.z - this.crate.position.z;
    const d = Math.hypot(dx, dz);
    const touch = PLAYER_R + 0.58;
    if (d > 1e-5 && d < touch) {
      const nx = dx / d;
      const nz = dz / d;
      const pen = touch - d;
      this.playerPos.x += nx * pen * 0.4;
      this.playerPos.z += nz * pen * 0.4;
      this.crateVel.x += nx * CRATE_PUSH * dt;
      this.crateVel.z += nz * CRATE_PUSH * dt;
    }
    this.crateVel.multiplyScalar(Math.exp(-5 * dt));
    this.crate.position.x += this.crateVel.x * dt;
    this.crate.position.z += this.crateVel.z * dt;
    this.crate.position.x = THREE.MathUtils.clamp(this.crate.position.x, -18, 18);
    this.crate.position.z = THREE.MathUtils.clamp(this.crate.position.z, -18, 18);

    const exp = this.getExposure01();
    this.exposureAccum = this.exposureAccum * 0.92 + exp * 0.08;

    /* Umbral stalker: hunts in shadow — beam “blinds” it */
    const hunt = exp < STALKER_HUNT_BELOW;
    if (hunt) {
      const px = this.playerPos.x - this.stalkerPos.x;
      const pz = this.playerPos.z - this.stalkerPos.z;
      const pd = Math.max(0.08, Math.hypot(px, pz));
      const sp = STALKER_SPEED * dt;
      this.stalkerPos.x += (px / pd) * sp;
      this.stalkerPos.z += (pz / pd) * sp;
      const mat = this.stalkerMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.85;
      mat.emissive.setHex(0xaa2044);
    } else {
      /* Lit — drift slowly toward home anchor (patrol idle) */
      const hx = this.stalkerHome.x - this.stalkerPos.x;
      const hz = this.stalkerHome.z - this.stalkerPos.z;
      const hd = Math.max(0.05, Math.hypot(hx, hz));
      const sp = STALKER_IDLE_DRIFT * dt;
      this.stalkerPos.x += (hx / hd) * sp;
      this.stalkerPos.z += (hz / hd) * sp;
      const mat = this.stalkerMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.22;
      mat.emissive.setHex(0x331018);
    }
    this.stalkerPos.x = THREE.MathUtils.clamp(this.stalkerPos.x, -22, 22);
    this.stalkerPos.z = THREE.MathUtils.clamp(this.stalkerPos.z, -22, 22);
    this.stalkerMesh.position.copy(this.stalkerPos);
    this.lastStalkerHunt = hunt;

    const stalkTouch = Math.hypot(this.playerPos.x - this.stalkerPos.x, this.playerPos.z - this.stalkerPos.z);
    if (stalkTouch < PLAYER_R + STALKER_R - 0.06) {
      const bite = STALKER_CONTACT_DPS * dt;
      this.health -= bite;
      this.damageTakenTotal += bite;
    }

    if (exp > 0.5) {
      const dmg = LIGHT_DAMAGE_PER_S * exp * dt;
      this.health -= dmg;
      this.damageTakenTotal += dmg;
    }

    if (this.health <= 0 && this.phase === "playing") {
      this.health = 100;
      this.playerPos.set(0, PLAYER_R, 8);
      this.damageTakenTotal += 50;
    }

    if (this.health < 0) this.health = 0;

    if (this.phase === "playing") this.runTime += dt;

    this.playerMesh.position.copy(this.playerPos);

    const gz = this.goalPos.z;
    const gx = this.goalPos.x;
    if (
      this.phase === "playing" &&
      Math.hypot(this.playerPos.x - gx, this.playerPos.z - gz) < GOAL_R &&
      this.health > 0
    ) {
      this.phase = "won";
    }
  }

  /** Call once per frame from main when F pressed (edge) */
  toggleBulb(): void {
    if (this.phase !== "playing") return;
    this.lampBroken = !this.lampBroken;
    this.spot.intensity = this.lampBroken ? 0 : 140;
  }

  tick(dt: number): void {
    if (this.phase !== "playing") return;
    this.integrate(dt);
  }

  getHud(): ShadowHud {
    const exposurePct = Math.min(100, this.exposureAccum * 100);
    const medalLabel: "NONE" | "GOLD" =
      this.phase === "won" && this.damageTakenTotal < 4 ? "GOLD" : "NONE";
    return {
      healthPct: this.health,
      exposurePct,
      runSec: this.runTime,
      medalLabel,
      lampBroken: this.lampBroken,
      stalkerHunting: this.phase === "playing" && this.lastStalkerHunt,
    };
  }

  getPhase(): "menu" | "playing" | "won" {
    return this.phase;
  }

  setPhaseMenu(): void {
    this.phase = "menu";
  }

  alignCamera(): void {
    const dist = 11;
    const h = 5.2;
    const ox = Math.sin(this.yaw) * dist;
    const oz = Math.cos(this.yaw) * dist;
    this.camera.position.set(this.playerPos.x + ox, this.playerPos.y + h, this.playerPos.z + oz);
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + 0.35, this.playerPos.z);
  }

  resize(w: number, h: number): void {
    const W = Math.max(1, w);
    const H = Math.max(1, h);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
  }

  render(): void {
    this.scene.updateMatrixWorld(true);
    if (this.phase === "playing" || this.phase === "won") {
      this.alignCamera();
    }
    this.renderer.render(this.scene, this.camera);
  }
}
