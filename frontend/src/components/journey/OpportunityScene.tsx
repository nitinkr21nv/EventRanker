import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

interface OpportunitySceneProps {
  /** Normalized scroll progress [0..1] written continuously by ScrollTrigger */
  progressRef: MutableRefObject<number>;
  /** Called if WebGL fails to initialize so UI can switch to static fallback */
  onUnavailable?: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Single coordinated Three.js WebGL scene for EventRanker's Opportunity Journey.
 * Optimized for integrated graphics (Intel UHD / 16 GB RAM):
 *  - Procedural geometry only (zero external model/HDR downloads)
 *  - Adaptive DPR cap (1.25 mobile, 1.75 desktop)
 *  - Limited subtle particles (<= 60 desktop, <= 24 mobile)
 *  - Auto-pauses RAF when tab is hidden
 *  - Complete GPU cleanup on unmount
 */
export default function OpportunityScene({
  progressRef,
  onUnavailable,
}: OpportunitySceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: "default",
      });
    } catch {
      onUnavailable?.();
      return;
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onUnavailable?.();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural studio environment map (no external HDR download)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 48 : 38,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.1,
      50
    );
    camera.position.set(0, 0.15, isMobile ? 7.6 : 6.4);

    // Balanced studio lighting (emerald + warm ivory key + lime rim)
    const ambient = new THREE.AmbientLight(0xf5f1e8, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
    keyLight.position.set(4.5, 5.5, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc3dd4b, 1.35);
    rimLight.position.set(-4.5, 2.0, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x1f9f70, 1.8, 16);
    fillLight.position.set(0, -2.5, 3.0);
    scene.add(fillLight);

    // ------------------------------------------------------------------------
    // OPPORTUNITY COMPASS GROUP (hero centerpiece & morphing anchor)
    // ------------------------------------------------------------------------
    const compassGroup = new THREE.Group();
    scene.add(compassGroup);

    // Outer faceted emerald crystal
    const crystalGeo = new THREE.OctahedronGeometry(1.08, 0);
    crystalGeo.scale(0.86, 1.24, 0.86);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f7c54,
      emissive: 0x072c1e,
      emissiveIntensity: 0.45,
      metalness: 0.18,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      flatShading: true,
      reflectivity: 0.9,
    });
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
    compassGroup.add(crystalMesh);

    // Inner bright emerald heart
    const innerGeo = new THREE.OctahedronGeometry(0.56, 0);
    innerGeo.scale(0.82, 1.18, 0.82);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xc3dd4b,
      emissive: 0x6c8a1f,
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.25,
      flatShading: true,
      transparent: true,
      opacity: 0.48,
    });
    const innerCore = new THREE.Mesh(innerGeo, innerMat);
    compassGroup.add(innerCore);

    // Subtle crisp wireframe facet edges
    const edgesGeo = new THREE.EdgesGeometry(crystalGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0xe6f2b3,
      transparent: true,
      opacity: 0.34,
    });
    const crystalEdges = new THREE.LineSegments(edgesGeo, edgesMat);
    compassGroup.add(crystalEdges);

    // Precision gimbal ring 1 (outer metallic emerald/ivory)
    const ring1Geo = new THREE.TorusGeometry(1.62, 0.022, 12, 64);
    const ring1Mat = new THREE.MeshStandardMaterial({
      color: 0xd9d2c2,
      metalness: 0.82,
      roughness: 0.24,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.42;
    compassGroup.add(ring1);

    // Precision gimbal ring 2 (inner lime-tinted brass)
    const ring2Geo = new THREE.TorusGeometry(1.36, 0.016, 10, 56);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0xc3dd4b,
      metalness: 0.72,
      roughness: 0.28,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI * 0.28;
    compassGroup.add(ring2);

    // Cardinal needle markers (north lime diamond + south ivory diamond)
    const needleGeo = new THREE.OctahedronGeometry(0.11, 0);
    const northMat = new THREE.MeshStandardMaterial({
      color: 0xc3dd4b,
      emissive: 0x99b82a,
      emissiveIntensity: 0.55,
      metalness: 0.4,
      roughness: 0.2,
    });
    const northNode = new THREE.Mesh(needleGeo, northMat);
    northNode.position.set(0, 1.62, 0);
    compassGroup.add(northNode);

    const southNode = new THREE.Mesh(needleGeo, ring1Mat);
    southNode.position.set(0, -1.62, 0);
    compassGroup.add(southNode);

    // Soft studio reflection shadow beneath the compass (canvas texture, zero network)
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext("2d");
    if (sCtx) {
      const grad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 118);
      grad.addColorStop(0, "rgba(16, 108, 72, 0.34)");
      grad.addColorStop(0.45, "rgba(16, 40, 32, 0.14)");
      grad.addColorStop(1, "rgba(16, 40, 32, 0)");
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.92;
    scene.add(shadowPlane);

    // ------------------------------------------------------------------------
    // VERIFY SCANNER RING (sweeps across compass during Verify stage)
    // ------------------------------------------------------------------------
    const scanRingGeo = new THREE.TorusGeometry(1.88, 0.024, 10, 72);
    const scanRingMat = new THREE.MeshBasicMaterial({
      color: 0xc3dd4b,
      transparent: true,
      opacity: 0,
    });
    const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scene.add(scanRing);

    // ------------------------------------------------------------------------
    // 5 OPPORTUNITY SOURCE NODES (Discover -> Verify -> Recommend)
    // ------------------------------------------------------------------------
    const sourceGroup = new THREE.Group();
    scene.add(sourceGroup);

    const nodePositions = [
      new THREE.Vector3(-2.6, 1.05, -0.5), // Devpost
      new THREE.Vector3(-2.1, -0.85, 0.4), // Unstop
      new THREE.Vector3(2.4, 1.15, -0.4), // Devfolio
      new THREE.Vector3(2.65, -0.65, 0.25), // Hack2skill
      new THREE.Vector3(0.0, 2.05, -0.9), // Colleges
    ];

    const rankedPositions = [
      new THREE.Vector3(-2.1, 0.55, 0.6), // Rank 1
      new THREE.Vector3(-1.05, 0.85, 0.9), // Rank 2
      new THREE.Vector3(0.0, 0.98, 1.05), // Rank 3
      new THREE.Vector3(1.05, 0.78, 0.8), // Rank 4
      new THREE.Vector3(2.05, 0.42, 0.5), // Rank 5
    ];

    const nodeGeo = new THREE.OctahedronGeometry(0.18, 0);
    const sourceMeshes: THREE.Mesh[] = [];
    const sourceLines: THREE.Line[] = [];

    nodePositions.forEach((pos, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: idx === 4 || idx === 0 ? 0xc3dd4b : 0x20a473,
        emissive: idx === 4 || idx === 0 ? 0x627a1d : 0x0b3f2c,
        emissiveIntensity: 0.4,
        metalness: 0.35,
        roughness: 0.25,
        transparent: true,
        opacity: 0,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(nodeGeo, mat);
      mesh.position.copy(pos);
      sourceGroup.add(mesh);
      sourceMeshes.push(mesh);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        pos.clone(),
        new THREE.Vector3(0, 0, 0),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: idx === 4 ? 0xc3dd4b : 0x4ca382,
        transparent: true,
        opacity: 0,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      sourceGroup.add(line);
      sourceLines.push(line);
    });

    // ------------------------------------------------------------------------
    // RESTRAINED AMBIENT PARTICLES (low count for Intel UHD efficiency)
    // ------------------------------------------------------------------------
    const particleCount = isMobile ? 22 : 52;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 10;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1.2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xc3dd4b,
      size: 0.035,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // ------------------------------------------------------------------------
    // POINTER & VISIBILITY TRACKING
    // ------------------------------------------------------------------------
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (isMobile) return;
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let isPaused = document.hidden;
    const onVisibility = () => {
      isPaused = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);

    // ------------------------------------------------------------------------
    // ANIMATION LOOP (smooth damping, 100% reversible scroll choreography)
    // ------------------------------------------------------------------------
    let rafId = 0;
    let smoothedProgress = progressRef.current;
    const startTime = performance.now();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (isPaused) return;

      const t = (performance.now() - startTime) * 0.001;
      const targetP = Math.max(0, Math.min(1, progressRef.current));
      smoothedProgress = lerp(smoothedProgress, targetP, 0.085);
      pointer.x = lerp(pointer.x, pointer.targetX, 0.06);
      pointer.y = lerp(pointer.y, pointer.targetY, 0.06);

      const p = smoothedProgress;

      // Chapter blend weights
      const discoverW = smoothstep(0.10, 0.24, p) * (1 - smoothstep(0.32, 0.44, p));
      const verifyW = smoothstep(0.28, 0.42, p) * (1 - smoothstep(0.50, 0.62, p));
      const recommendW = smoothstep(0.48, 0.60, p) * (1 - smoothstep(0.68, 0.80, p));
      const showcaseW = smoothstep(0.64, 0.78, p) * (1 - smoothstep(0.84, 0.94, p));
      const closingW = smoothstep(0.84, 0.98, p);

      // Studio shadow visible in Hero ivory & softly in Closing
      shadowMat.opacity = Math.max(0, (1 - smoothstep(0.08, 0.22, p)) * 0.75 + closingW * 0.22);

      // Ambient particles gently appear in deep-forest middle chapters
      particleMat.opacity = smoothstep(0.12, 0.26, p) * (1 - closingW * 0.35) * 0.48;
      particles.rotation.y = t * 0.025 + p * 0.4;

      // Compass positioning & scale choreography
      const heroOffsetX = isMobile ? 0 : 1.15;
      const targetX =
        heroOffsetX * (1 - smoothstep(0.06, 0.22, p)) +
        showcaseW * (isMobile ? 0 : 2.35) +
        closingW * 0;
      const targetScale =
        lerp(isMobile ? 0.66 : 0.94, isMobile ? 0.62 : 0.84, discoverW) *
        (1 - showcaseW * 0.28) +
        closingW * (isMobile ? 0.08 : 0.14);

      const heroOffsetY = isMobile ? -1.15 : -0.1;
      const targetY =
        heroOffsetY * (1 - smoothstep(0.06, 0.22, p)) +
        Math.sin(t * 0.9) * 0.08 +
        verifyW * 0.08 +
        recommendW * -0.58 +
        closingW * 0.12;

      compassGroup.position.set(targetX, targetY, -showcaseW * 1.1);
      compassGroup.scale.setScalar(targetScale);

      // Smooth rotation synced to scroll + pointer interaction
      compassGroup.rotation.y = p * Math.PI * 3.2 + pointer.x * 0.35 + t * 0.18;
      compassGroup.rotation.x = pointer.y * 0.22 + discoverW * 0.28 + verifyW * 0.12;

      ring1.rotation.z = t * 0.22 + p * Math.PI * 2.0;
      ring2.rotation.x = -t * 0.28 + p * Math.PI * 1.6;
      innerCore.rotation.y = -t * 0.42;

      // Camera slight cinematic dolly
      camera.position.z = lerp(
        isMobile ? 7.6 : 6.4,
        isMobile ? 8.2 : 6.9,
        discoverW + recommendW * 0.5
      ) - closingW * 0.3;
      camera.position.x = pointer.x * 0.18;
      camera.position.y = 0.12 + pointer.y * 0.14;
      camera.lookAt(0, 0, 0);

      // Verify scanner ring sweep
      scanRingMat.opacity = verifyW * 0.85;
      scanRing.position.y = Math.sin(t * 2.1) * 1.35;
      scanRing.position.x = targetX;
      scanRing.scale.setScalar(lerp(0.85, 1.08, Math.abs(Math.sin(t * 2.1))));

      // 5 source beacons morph between Discover (orbital convergence) and Recommend (ranked arc)
      const nodesVisible = Math.max(discoverW, verifyW * 0.72, recommendW);
      sourceMeshes.forEach((mesh, idx) => {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = nodesVisible;
        const base = nodePositions[idx];
        const ranked = rankedPositions[idx];

        const floatY = Math.sin(t * 1.4 + idx * 1.1) * 0.08;
        const x = lerp(base.x, ranked.x, recommendW);
        const y = lerp(base.y, ranked.y, recommendW) + floatY;
        const z = lerp(base.z, ranked.z, recommendW);

        // In Verify, orbit gently closer to the compass
        const orbitBlend = verifyW * 0.28;
        mesh.position.set(
          lerp(x, x * 0.78, orbitBlend),
          lerp(y, y * 0.82, orbitBlend),
          z
        );
        mesh.rotation.y = t * 0.6 + idx;
        mesh.scale.setScalar(
          recommendW > 0.2 ? lerp(1.0, 1.35 - idx * 0.12, recommendW) : 1.0
        );

        const line = sourceLines[idx];
        const lineMat = line.material as THREE.LineBasicMaterial;
        lineMat.opacity = (discoverW * 0.62 + verifyW * 0.25) * (1 - recommendW);
        const posAttr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
        posAttr.setXYZ(0, mesh.position.x, mesh.position.y, mesh.position.z);
        posAttr.setXYZ(1, targetX, targetY, 0);
        posAttr.needsUpdate = true;
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);

      // Dispose GPU geometries, materials, textures
      crystalGeo.dispose();
      crystalMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      needleGeo.dispose();
      northMat.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      scanRingGeo.dispose();
      scanRingMat.dispose();
      nodeGeo.dispose();
      sourceMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      sourceLines.forEach((l) => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
      particleGeo.dispose();
      particleMat.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [progressRef, onUnavailable]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none"
      style={{ willChange: "transform" }}
    />
  );
}
