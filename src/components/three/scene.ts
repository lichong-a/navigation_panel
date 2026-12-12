import {
  BufferAttribute, BufferGeometry, MathUtils, Mesh, OrthographicCamera,
  Points, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from 'three'
import { loadInstrument } from './instrument'

// Wheel bursts can arrive in a single frame. Cap spindle travel and ease the
// last few millimetres without slowing down pointer tracking or direct dragging.
function wind(current: number, target: number, seconds: number) {
  const distance = target - current
  if (Math.abs(distance) < .001) return target
  const step = distance * (1 - Math.exp(-seconds * 5))
  return current + MathUtils.clamp(step, -seconds * .76, seconds * .76)
}

// A sampled surface behind the mechanism, projected in the vertex shader.
// Only the full-screen view needs this geometry or a continuous animation loop.
function waveField() {
  const columns = 412
  const rows = 140
  const positions = new Float32Array(columns * rows * 3)
  for (let i = 0; i < columns * rows; i++) {
    positions[i * 3] = (i % columns) / columns * 2 - 1
    positions[i * 3 + 1] = Math.floor(i / columns) / rows
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  const uniforms = {
    time: { value: 0 }, mouse: { value: new Vector2() }, density: { value: 1 },
    opacity: { value: 0 },
  }
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time, density;
      uniform vec2 mouse;
      varying float brightness;
      void main(){
        float z = position.y;
        float x = position.x*(1.06 + z*.7) - mouse.x*z*.16;
        float crest = sin(x*4. + 5.*z - time)*.33 + sin(x*5.-3.*z + time*.8)*.17;
        float y = .34 - z*.82 + crest + mouse.y*(z-.8)*.48;
        float stray = fract(sin(dot(position.xy,vec2(48.5,65.1)))*458.82);
        y += (stray-.5)*(.04+.08*z);
        gl_Position = vec4(x, y, .999, 1.);
        gl_PointSize = density*(1.1+z*1.15);
        brightness = (.35+.65*stray) * sin(z*3.14) * (.19+.95*smoothstep(.14,.88,abs(x)));
      }
    `,
    fragmentShader: `
      uniform float opacity;
      varying float brightness;
      void main(){
        gl_FragColor = vec4(.99,.96,.9,opacity*brightness*(1.-smoothstep(.2,.5,length(gl_PointCoord-.5))));
      }
    `,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return { points, uniforms }
}

export async function startScene(host: HTMLElement, plate: HTMLElement, dialog: HTMLDialogElement | null,
  signal: AbortSignal) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) {
    delete host.dataset.loading
    return
  }
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const camera = new OrthographicCamera(0, 1, 1, 0, .1, 6000)
  camera.position.z = 3000
  const scene = new Scene()
  let frame = 0
  let lastTime = 0
  let full = false
  let visible = true
  let disposed = false
  let width = 0
  let height = 0
  let openedAt = 0
  let exit: { start: number; progress: number; turn: number; veil: number } | undefined
  let field: ReturnType<typeof waveField> | undefined
  const observer = new ResizeObserver(resize)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  const state = new MutationObserver(() => {
    if (!!dialog?.open !== full) resize()
  })

  function finishClose() {
    if (!dialog) return
    dialog.close()
    delete dialog.dataset.closing
    dialog.style.removeProperty('--veil')
    exit = undefined
  }

  function releaseMeshes() {
    scene.traverse(child => {
      if (child instanceof Mesh || child instanceof Points) {
        child.geometry.dispose()
        child.material.dispose()
      }
    })
  }

  function dispose() {
    disposed = true
    delete host.dataset.loading
    delete host.dataset.active
    if (dialog?.dataset.closing) finishClose()
    cancelAnimationFrame(frame)
    observer.disconnect()
    intersection.disconnect()
    state.disconnect()
    canvas.remove()
    releaseMeshes()
    renderer.dispose()
  }

  const lifetime = new AbortController()
  const events = { signal: lifetime.signal }
  signal.addEventListener('abort', () => lifetime.abort(), { once: true })
  lifetime.signal.addEventListener('abort', dispose, { once: true })
  canvas.addEventListener('webglcontextlost', () => lifetime.abort(), events)
  const response = await fetch('/instrument/compass.glb', { signal: lifetime.signal, priority: 'low' })
  if (!response.ok) throw new Error('Compass unavailable')
  const { model, pose } = await loadInstrument(await response.arrayBuffer())
  scene.add(model)
  // A route or motion preference may change while Meshopt is decoding.
  if (disposed) {
    releaseMeshes()
    return
  }

  const pointer = new Vector2()
  const smoothed = new Vector2()
  let angle = 0
  let targetAngle = 0
  let lift = 0
  let targetLift = 0
  let separation = 1
  let targetSeparation = 1
  let winding = false
  let dragged = false
  let dragging: { id: number; x: number; y: number } | undefined

  function schedule() {
    if (!frame && !disposed && !document.hidden && (visible || full)) frame = requestAnimationFrame(draw)
  }

  function resize() {
    if (disposed) return
    const expanded = !!dialog?.open
    if (full !== expanded) {
      full = expanded
      // A slow download may finish while the user is viewing the exploded poster.
      openedAt = performance.now() - (host.dataset.active ? 0 : 950)
      dragging = undefined
      winding = false
      angle = targetAngle = 0
      separation = targetSeparation = 1
      if (full) targetLift = lift
      if (full && !field) {
        field = waveField()
        scene.add(field.points)
      }
      if (field) field.points.visible = full
    }
    const target = full && dialog ? dialog : plate
    if (canvas.parentElement !== target) target.append(canvas)
    width = target.clientWidth
    height = target.clientHeight
    if (!width || !height) return
    const density = Math.min(Math.max(window.devicePixelRatio, full ? 1 : 1.75), 2, Math.sqrt(3200000 / (width * height)))
    renderer.setDrawingBufferSize(width, height, density)
    if (field) field.uniforms.density.value = density
    camera.right = width
    camera.top = height
    camera.updateProjectionMatrix()
    schedule()
  }

  function draw(now: number) {
    frame = 0
    if (disposed || document.hidden || (!full && !visible) || !width || !height) return
    const elapsed = MathUtils.clamp((now - lastTime) / 1000, 0, .05)
    lastTime = now
    const damping = 1 - Math.exp(-elapsed * 10)
    smoothed.lerp(pointer, damping)
    angle = MathUtils.lerp(angle, targetAngle, damping)
    lift = winding && !full ? wind(lift, targetLift, elapsed) : MathUtils.lerp(lift, targetLift, damping)
    separation = winding && full ? wind(separation, targetSeparation, elapsed)
      : MathUtils.lerp(separation, targetSeparation, damping)
    const { x, y } = smoothed
    const scroll = MathUtils.smoothstep(window.scrollY / plate.clientHeight, 0, 1)
    const homeTurn = scroll * 1.9
    let progress = 0
    let turn = homeTurn
    let returning = 0
    if (full && dialog) {
      progress = MathUtils.smootherstep(now - openedAt, 0, 950)
      let veil = MathUtils.smoothstep(now - openedAt, 0, 720)
      turn = angle + progress * Math.PI * 2 + (1 - separation) * Math.PI + (1 - progress) * homeTurn
      if (dialog.dataset.closing && !exit) {
        // Start from the actual pose, even mid-entry or after several rotations.
        exit = { start: now, progress, turn, veil }
        targetLift = 0
        targetSeparation = separation
        dragging = undefined
      }
      if (exit) {
        returning = MathUtils.smootherstep(now - exit.start, 0, 540)
        progress = exit.progress * (1 - returning)
        veil = exit.veil * (1 - returning)
        const delta = exit.turn - homeTurn
        turn = homeTurn + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - returning)
      }
      if (returning === 1) {
        // Reparent and draw the inline canvas in this same frame.
        finishClose()
        resize()
      } else if (field) {
        field.uniforms.time.value = now * .00055
        field.uniforms.mouse.value.copy(smoothed)
        field.uniforms.opacity.value = veil
        if (veil < 1 || dialog.style.getPropertyValue('--veil') !== '1') {
          dialog.style.setProperty('--veil', String(veil))
        }
      }
    }

    const homeSpread = Math.max(lift, scroll * .28)
    const spread = MathUtils.lerp(homeSpread, separation, progress)
    // Allow the outer rings to travel along the spindle without clipping the plate.
    const framing = MathUtils.lerp(5, 7.2, MathUtils.smoothstep(homeSpread, .23, 1))
    let size = width / framing * (1 - .1 * scroll)
    let cx = width / 2
    let cy = height / 2
    if (full) {
      // At a tilt the rim and base move out in opposite directions.
      const openSize = Math.min(width / 6.45, Math.max(1, height - 106) / 7.1)
      const closedSize = Math.min(width, Math.max(1, height - 106)) / 4.7
      size = MathUtils.lerp(closedSize, openSize, separation)
      if (progress < 1) {
        const rect = plate.getBoundingClientRect()
        cx = MathUtils.lerp(rect.left + rect.width / 2, cx, progress)
        cy = MathUtils.lerp(height - rect.top - rect.height / 2, cy, progress)
        size = MathUtils.lerp(rect.width / framing * (1 - .1 * scroll), size, progress)
        size *= 1 + .32 * Math.sin(progress * Math.PI) * (1 - returning)
      }
    } else {
      plate.style.setProperty('--shift', (x * 5).toFixed(2) + '%')
    }
    model.position.set(cx, cy, 0)
    model.scale.setScalar(size)
    pose(spread, x, y, turn)
    renderer.render(scene, camera)
    if (!host.dataset.active) {
      host.dataset.active = 'true'
      delete host.dataset.loading
    }
    if (full || smoothed.distanceToSquared(pointer) > .000002 || Math.abs(lift - targetLift) > .001) schedule()
  }

  function adjustSeparation(delta: number) {
    targetSeparation = MathUtils.clamp(targetSeparation - delta, 0, 1)
  }

  function wheelDelta(event: WheelEvent) {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return 0
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1
    return event.deltaY * unit / MathUtils.clamp(height * 1.8, 800, 1320)
  }

  function move(event: PointerEvent) {
    if (dragging && event.pointerId === dragging.id) {
      const dx = event.clientX - dragging.x
      const dy = event.clientY - dragging.y
      if (!dragged && Math.hypot(dx, dy) < 6) return
      dragged = true
      winding = false
      targetAngle += dx * .013
      adjustSeparation(dy / (height * .4))
      dragging.x = event.clientX
      dragging.y = event.clientY
    } else if (event.pointerType === 'mouse' && (full || !document.querySelector('dialog[open]'))) {
      pointer.set(event.clientX / window.innerWidth * 2 - 1, event.clientY / window.innerHeight * 2 - 1)
    }
    schedule()
  }

  if (dialog) {
    state.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    plate.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || dialog.open) return
      winding = false
      targetLift = .23
      schedule()
    }, events)
    plate.addEventListener('pointerleave', () => {
      if (dialog.open) return
      winding = false
      targetLift = 0
      schedule()
    }, events)
    plate.addEventListener('wheel', event => {
      const delta = wheelDelta(event)
      if (!delta || dialog.open) return
      const next = MathUtils.clamp(targetLift - delta, 0, 1)
      if (next === targetLift && Math.abs(lift - next) < .003) return
      event.preventDefault()
      winding = true
      targetLift = next
      schedule()
    }, { ...events, passive: false })
    dialog.addEventListener('pointerdown', event => {
      if (exit || event.button !== 0 || !event.isPrimary || !(event.target instanceof HTMLButtonElement)) return
      event.target.setPointerCapture(event.pointerId)
      dragged = false
      dragging = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }, events)
    // Suppress the click synthesized after a drag, but retain keyboard activation.
    dialog.addEventListener('click', event => {
      if (dragged && event.detail > 0) event.preventDefault()
    }, events)
    dialog.addEventListener('lostpointercapture', () => { dragging = undefined }, events)
    dialog.addEventListener('wheel', event => {
      const delta = wheelDelta(event)
      if (exit || !delta) return
      winding = true
      adjustSeparation(delta)
    }, { ...events, passive: true })
    dialog.addEventListener('keydown', event => {
      if (exit) return
      switch (event.key) {
        case 'ArrowLeft': targetAngle -= .32; break
        case 'ArrowRight': targetAngle += .32; break
        case 'ArrowUp': adjustSeparation(-.2); break
        case 'ArrowDown': adjustSeparation(.2); break
        default: return
      }
      winding = false
      event.preventDefault()
    }, events)
  }
  window.addEventListener('pointermove', move, events)
  document.addEventListener('pointerleave', () => { pointer.set(0, 0); schedule() }, events)
  document.addEventListener('visibilitychange', schedule, events)
  window.addEventListener('scroll', schedule, { ...events, passive: true })
  window.addEventListener('resize', resize, events)
  observer.observe(plate)
  intersection.observe(plate)
  resize()
}
