// Turning joints so that a hand, a foot or the head gets to a place, on top of the movement that plays.
// Places are in the body's own space, in metres. Bones that are turned go back before the next movement.
import * as T from 'three'
import { ease } from './fold.js'

const { min, max, acos, hypot } = Math
const clamp = (x, a, b) => min(b, max(a, x))
const S = new T.Vector3(), E = new T.Vector3(), W = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), axis = new T.Vector3(), goal = new T.Vector3()
const q = new T.Quaternion(), r = new T.Quaternion(), swing = new T.Quaternion()
export const ARM = { Left: ['LeftArm', 'LeftForeArm', 'LeftHand'], Right: ['RightArm', 'RightForeArm', 'RightHand'] }
export const LEG = { Left: ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], Right: ['RightUpLeg', 'RightLeg', 'RightFoot'] }

/** Where a point that is fixed to a bone is. */
export function spot(body, name, out, x = 0, y = 0, z = 0) {
  out.set(x, y, z)
  for (let n = body.bone[name]; n.isBone; n = n.parent) out.applyQuaternion(n.quaternion).add(n.position)
  return out
}
/** How a bone is turned, with all bones that carry it. */
export function facing(bone, out) {
  out.identity()
  for (let n = bone; n.isBone; n = n.parent) out.premultiply(n.quaternion)
  return out
}
/** Turns a bone by `by`, seen from the body. */
export function turn(body, name, by) {
  const n = body.bone[name]
  body.keep(n)
  facing(n.parent, q)
  n.quaternion.premultiply(q).premultiply(by).premultiply(q.invert()).normalize()
}

/** Bends an arm or a leg until its end is at `to`, or as close as it gets. The elbow or knee stays on its side, or goes towards `pole`.
 *  Instead of its end it can be another point beyond the elbow or knee: `held`, as { name, local }. */
export function reach(body, [upper, lower, end], to, pole, held) {
  const tip = () => (held ? spot(body, held.name, W, held.local.x, held.local.y, held.local.z) : spot(body, end, W))
  goal.copy(to)
  spot(body, upper, S), spot(body, lower, E), tip()
  const m = E.distanceTo(S), n = W.distanceTo(E), d = clamp(goal.distanceTo(S), Math.abs(m - n) * 1.02 + 0.01, max((m + n) * 0.998, min(W.distanceTo(S), (m + n) * 0.99999)))
  a.copy(W).sub(S).normalize(), b.copy(E).sub(S).normalize()
  axis.crossVectors(a, b)
  // A straight limb does not say where it bends: knees go forward, elbows back.
  if (axis.length() < 0.02) axis.set(/Leg/.test(upper) ? -1 : 1, 0, 0).applyQuaternion(body.bone.Hips.quaternion)
  axis.normalize()
  const now = acos(clamp(a.dot(b), -1, 1)), bent = acos(clamp(a.copy(S).sub(E).normalize().dot(b.copy(W).sub(E).normalize()), -1, 1))
  const open = acos(clamp((m * m + d * d - n * n) / (2 * m * d), -1, 1)), bend = acos(clamp((m * m + n * n - d * d) / (2 * m * n), -1, 1))
  turn(body, upper, swing.setFromAxisAngle(axis, open - now))
  turn(body, lower, swing.setFromAxisAngle(axis, bend - bent))
  tip()
  turn(body, upper, swing.setFromUnitVectors(a.copy(W).sub(S).normalize(), b.copy(goal).sub(S).normalize()))
  if (!pole) return
  // Around the line from shoulder to hand, until the elbow points the right way.
  axis.copy(goal).sub(S).normalize()
  spot(body, lower, E).sub(S).projectOnPlane(axis).normalize()
  b.copy(pole).projectOnPlane(axis).normalize()
  turn(body, upper, swing.setFromUnitVectors(E, b))
}

/** Turns the end of a limb to face as `want` says. The forearm takes part of the twist, as real ones do. */
export function face(body, [, lower, end], want, share = 0.6) {
  const bone = body.bone[end]
  body.keep(bone)
  const local = facing(bone.parent, r).invert().multiply(want), along = a.copy(bone.position).normalize()
  const twist = 2 * Math.atan2(b.set(local.x, local.y, local.z).dot(along), local.w), part = Math.atan2(Math.sin(twist), Math.cos(twist)) * share
  bone.quaternion.copy(local)
  if (!share) return
  body.keep(body.bone[lower])
  swing.setFromAxisAngle(along, part)
  body.bone[lower].quaternion.multiply(swing)
  bone.quaternion.premultiply(swing.invert())
}

// ---- Hugging the knees ----
const knee = new T.Vector3(), foot = new T.Vector3(), head = new T.Vector3(), front = new T.Vector3(), place = new T.Vector3(), out = new T.Vector3(), want = new T.Quaternion(), was = new Map()
const basis = new T.Matrix4(), from = new T.Matrix4(), line = new T.Line3(), near = new T.Vector3()
/** The head comes to rest on the knees and the hands meet around the ankles, whatever the build. `much` is how far, from 0 to 1. */
export function nestle(body, much) {
  if (much <= 0) return
  const { bone } = body, size = body.tall / 1.7
  was.clear()
  for (const n of ['Spine', 'Spine1', 'Spine2', ...ARM.Left, ...ARM.Right]) was.set(bone[n], bone[n].quaternion.clone())
  // How much room is left between the head and the legs.
  const room = () => {
    spot(body, 'Head', head, 0, 0.085 * size, 0.015 * size)
    let least = 9
    for (const s of ['Left', 'Right']) for (const [from, to] of [[LEG[s][0], LEG[s][1]], [LEG[s][1], LEG[s][2]]]) {
      line.set(spot(body, from, knee), spot(body, to, foot))
      least = min(least, line.closestPointToPoint(head, true, near).distanceTo(head))
    }
    return least - 0.128 * size
  }
  const curl = (by) => {
    for (const n of ['Spine', 'Spine1', 'Spine2']) bone[n].quaternion.copy(was.get(bone[n])), turn(body, n, swing.setFromAxisAngle(axis.set(1, 0, 0), by / 3))
  }
  // From sitting up, forward until it first touches.
  let lo = -1.1, hi = 1
  for (let by = lo; by < hi; by += 0.08) {
    curl(by)
    if (room() < 0) hi = by
    else lo = by
  }
  for (let k = 0; k < 5; k++) {
    const by = (lo + hi) / 2
    curl(by)
    if (room() > 0) lo = by
    else hi = by
  }
  curl(lo)
  // The hands: around the shins, as low as the arms are long enough for.
  for (const [s, f] of [['Right', -1], ['Left', 1]]) {
    const [upper, lower, hand] = ARM[s], J = (n) => body.joints[body.kit.boneAt[n]], long = J(upper).distanceTo(J(lower)) + J(lower).distanceTo(J(hand))
    const over = s === 'Left' ? 1 : 0
    spot(body, upper, S)
    for (let k = 0.2; k < 0.75; k += 0.03) {
      for (const [v, n] of [[knee, 1], [foot, 2]]) spot(body, LEG.Left[n], v).add(spot(body, LEG.Right[n], a)).multiplyScalar(0.5)
      out.copy(knee).sub(foot).normalize()
      front.set(0, -out.z, out.y).normalize()
      place.copy(foot).lerp(knee, k + (over ? 0.03 : 0)).addScaledVector(front, (0.062 + over * 0.024) * size)
      place.x += f * 0.075 * size
      if (place.distanceTo(S) < long * 0.96) break
    }
    reach(body, ARM[s], place, new T.Vector3(f, -0.7, -0.5))
    // Fingers across the shins and a little down, palm towards them, thumb up.
    const points = J(s + 'HandMiddle1').clone().sub(J(hand)).normalize(), thumb = J(s + 'HandIndex1').clone().sub(J(s + 'HandPinky1')).projectOnPlane(points).normalize()
    from.makeBasis(points, thumb, points.clone().cross(thumb))
    points.set(-f, 0, 0).addScaledVector(out, -0.35).addScaledVector(front, -0.12).normalize()
    thumb.copy(out).projectOnPlane(points).normalize()
    basis.makeBasis(points, thumb, points.clone().cross(thumb)).multiply(from.transpose())
    face(body, ARM[s], want.setFromRotationMatrix(basis))
  }
  if (much < 1) for (const [n, before] of was) n.quaternion.slerp(before, 1 - much)
}
export const settled = (weight) => ease(0.5, 1, weight)
