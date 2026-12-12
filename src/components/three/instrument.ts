import { Mesh, ShaderMaterial } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Z offsets in Blender units. The bezel moves clear of the printed dial.
const offsets = { Base: -1.76, Bridge: -.93, Bearing: -.12, Dial: .29, Bezel: 1.04, Needle: 1.88 }
const finishes = ['Recess', 'Steel', 'Carbon', 'Grip', 'Face', 'Print', 'Orange', 'Etch', 'Jewel']

// Analytic studio lighting avoids shipping a large environment texture. Metal
// has circular machining marks, while the dial is matte with a hard enamel print.
const vertexShader = `
  varying vec3 point, normalView;
  void main(){
    point = position;
    normalView = normalMatrix*normal;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const fragmentShader = `
  varying vec3 point, normalView;
  uniform float finish, angle, spread, roll;
  float grain(vec2 p) {
    return fract(52.982 * fract(dot(p, vec2(.06711056,.00583715)))) - .5;
  }
  float strip(float value, float center, float width){
    float x = (value-center)/width;
    return exp(-x*x);
  }
  void main() {
    vec3 n = normalize(normalView);
    float r = length(point.xy);
    float t = atan(point.y,point.x) + roll;
    float diffuse = max(0.,dot(n, normalize(vec3(-.5,.7,.62))));
    float edge = pow(max(0., 1. - abs(n.z)), 3.);
    float noise = grain(gl_FragCoord.xy);
    float brush = grain(vec2(floor(r*485.), 2.))*.051;
    float turning = cos(r*590.) * (1.-smoothstep(.004,.014,fwidth(r))) * .031;
    float studio = .42+.17*diffuse + .15*sin(t*2.-1.3)
        + .48*strip(sin(t+.46),0.,.31) + .34*strip(sin(t-.55),0.,.16)
        + .26*strip(sin(t+.97),0.,.14) - .29*strip(sin(t-.86),0.,.21);
    vec3 reflection = reflect(vec3(0,0,-1),n);
    float glint = .52*strip(reflection.x,.36,.155)+.26*strip(reflection.x,-.77,.17)
      + .22*strip(reflection.x,.59,.08)+.22*edge;
    float top = smoothstep(.38,.56, n.y);
    float steel = mix(.26+glint+.28*diffuse,studio+.23*edge,top) + brush + turning + noise*.042;
    if (point.z > .27 && point.z < .39 && r > .58 && r < .8) {
      // The polished bearing balls mirror the dark case and the two light panels.
      steel = .15 + .36*diffuse + .91*strip(reflection.y,.37,.23)
        + .59*strip(reflection.x,-.59,.16) + .22*edge;
    }
    // The lower faces sit in the shadow of the adjacent rings.
    float ao = 1.-(1.-spread)*(.44*(1.-smoothstep(1.18,1.8,r))+.11)*(1.-step(.39,point.z));
    vec3 c = vec3(.042);
    if (finish==1. || finish==2.) {
      float v = finish==1. ? steel : steel*.31+.035;
      if (finish==2. && point.z>.76 && r<1.) v = .24+.042*cos(t*2.);
      c = vec3(v*1.02,v,v*.965)*ao;
    } else if (finish==3.) {
      c = vec3(.054+.095*diffuse+.13*edge+.12*glint+.022*noise);
    } else if (finish==4.) {
      float a = t-angle;
      float distance = abs(sin(a)*r);
      float lengthwise = abs(cos(a)*r);
      float shadow = (1.-smoothstep(.01,.16, distance+.115*lengthwise-.10))*(1.-spread);
      float v = .137 + .042*cos(t+1.7) - .038*smoothstep(1.35,1.72,r);
      v += .014*strip(r,1.21,.17) + .55*turning;
      c = vec3(v * (1.-shadow*.82) + noise*.044);
    } else if (finish==5.) {
      c = vec3(.97,.963,.93)*(.79+.29*diffuse);
    } else if (finish==6.) {
      float light = .8+.17*diffuse+.14*glint;
      c = vec3(1.04,.331,.016)*light*ao + vec3(.14*glint+.025*noise);
      if(point.z < 0.) c *= .72+.42*smoothstep(-.8,.6,cos(t+.74));
    } else if (finish==7.) {
      float ink = r < .98 ? .52 : .74;
      c = vec3(1.,.98,.92) * (ink + .06*cos(t+.4));
    } else if (finish==8.) {
      float highlight = pow(max(0.,dot(reflection,normalize(vec3(-.4,.6,1.)))), 32.);
      c = vec3(1.,.24,.012)*(.37+.74*diffuse) + vec3(.93*highlight + .12*edge);
    }
    gl_FragColor = vec4(c,1.);
  }
`

export async function loadInstrument(buffer: ArrayBuffer) {
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '')
  const spread = { value: 0 }
  const angle = { value: .36 }
  const roll = { value: .39 }
  const library = new Map<string, ShaderMaterial>()
  model.traverse(child => {
    if (!(child instanceof Mesh)) return
    const original = child.material
    const name = original.name
    if (!library.has(name)) {
      library.set(name, new ShaderMaterial({
        name, vertexShader, fragmentShader,
        uniforms: { spread, angle, roll, finish: { value: finishes.indexOf(name) } },
      }))
    }
    child.material = library.get(name)
    original.dispose()
  })
  const layers = Object.entries(offsets).map(([name, offset]) => {
    const part = model.getObjectByName(name)
    if (!part) throw new Error('Incomplete compass model')
    return { part, offset }
  })
  const needle = model.getObjectByName('Needle')!
  const dial = model.getObjectByName('Dial')!

  function pose(expansion: number, x = 0, y = 0, turn = 0) {
    spread.value = expansion
    roll.value = .38 + x*.12 + expansion*.12
    model.rotation.set(-1.02 + y*.21 - expansion*.04, 0, roll.value, 'ZXY')
    needle.rotation.z = .36 + x*.62 + y*.18 + turn + expansion*1.13
    dial.rotation.z = -.52 + turn
    angle.value = needle.rotation.z - dial.rotation.z + roll.value
    for (const { part, offset } of layers) {
      part.position.z = offset * expansion
      if (part !== needle && part !== dial) part.rotation.z = turn + expansion*offset*.45
    }
  }
  pose(0)
  return { model, pose }
}
