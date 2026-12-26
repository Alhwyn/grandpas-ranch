// What the people and robots on the ranch sound like: their work, their voices, their feet, and the hum of the machines.
// Everything comes from where it happens: quieter with distance, and from the side it is on.
const FAR = 16; // metres beyond which nothing is heard
const WORK = {
  planter: ['helper-plant', 0.9], waterer: ['helper-water', 1], picker: ['helper-pick', 0.95], unload: ['helper-unload', 0.9],
  tin: ['tin-work', 0.65], pod: ['pod-work', 0.7], step: ['steps-dirt', 0.4],
};
const SAY = { hup: 0.55, hum: 0.5, laugh: 0.5, happy: 0.5, hello: 0.5, thanks: 0.5 };
const RATES = { hup: 5, voice: 5, beep: 5.5, step: 0.07 }; // seconds between two of a kind

export class Busy {
  #recent = []; // times of the last few work sounds
  #next = { voice: 0, beep: 0, step: 0 };
  #time = 0;
  #greeted = null;

  constructor(sound) { this.sound = sound; }

  #from({ x, z }, fall) {
    const { ear } = this;
    if (!ear) return null;
    const dx = x - ear.x;
    const dz = z - ear.z;
    const far = Math.hypot(dx, dz);
    if (far >= FAR) return null;
    // To the right of where you look, from -1 to 1.
    const side = far < 0.5 ? 0 : (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / far;
    return { near: (1 - far / FAR) ** fall, pan: side * 0.7 * Math.min(1, far / 3) };
  }
  // Everyone keeps to a pitch of their own.
  #pitch(who) { return who.pitch ??= who.young ? 1.24 : 0.88 + Math.random() * 0.28; }

  work(kind, who, soft = 1) {
    const [name, volume] = WORK[kind];
    const from = this.#from(who.position, 1.5);
    if (!from) return;
    if (kind === 'step') {
      if (this.#time < this.#next.step) return;
      this.#next.step = this.#time + RATES.step;
    } else {
      this.#recent = this.#recent.filter((t) => t > this.#time - 1);
      if (this.#recent.length >= 4) return;
      this.#recent.push(this.#time);
    }
    this.sound.play(name, { volume: volume * soft * from.near, pan: from.pan, rate: this.#pitch(who) });
  }

  // A voice without words. `sure` ones may come before the last has had its few seconds of quiet.
  say(what, who, sure) {
    if (this.hushed || this.#time < this.#next.voice - (sure ? RATES.voice - 1 : 0)) return;
    const from = this.#from(who.position, 0.75);
    if (!from) return;
    this.#next.voice = this.#time + RATES.voice;
    this.sound.play(`${what === 'hello' || what === 'thanks' ? 'neighbor' : 'helper'}-${what}`, { volume: SAY[what] * from.near, pan: from.pan, rate: this.#pitch(who) });
  }

  beep(robot, hello) {
    if (this.#time < this.#next.beep && !hello) return;
    const from = this.#from(robot.position, 0.75);
    if (!from) return;
    this.#next.beep = this.#time + RATES.beep;
    this.sound.play(robot.sleek ? 'pod-beep' : hello ? 'tin-hello' : 'tin-beep', { volume: 0.42 * from.near, pan: from.pan, rate: this.#pitch(robot) });
  }

  // One loop for each kind of machine, on whichever is closest.
  #follow(name, volume, all) {
    let near = 0;
    let pan = 0;
    for (const one of all) { const from = this.#from(one, 1.5); if (from && from.near > near) ({ near, pan } = from); }
    this.sound.follow(name, volume * near, pan);
  }

  update(dt, ear, workers, robots, drone) {
    this.#time += dt;
    this.ear = ear;
    this.#follow('tin-roll', 0.5, robots.filter((r) => !r.sleek && r.moving).map((r) => r.position));
    this.#follow('pod-hover', 0.45, robots.filter((r) => r.sleek).map((r) => r.position));
    this.#follow('drone-fly', 0.6, drone ? [drone] : []);
    if (this.#time < this.#next.voice) return;
    // A helper you walk up to laughs; one on the way somewhere may hum.
    const close = workers.find((w) => Math.hypot(w.position.x - ear.x, w.position.z - ear.z) < 3.2);
    if (close && close !== this.#greeted) { this.#greeted = close; this.say('laugh', close); return; }
    if (Math.random() < dt * 0.09) { const walking = workers.filter((w) => w.swing > 0.5); if (walking.length) this.say('hum', walking[Math.floor(Math.random() * walking.length)]); }
  }

  quiet() { for (const name of ['tin-roll', 'pod-hover', 'drone-fly']) this.sound.follow(name, 0, 0); }
}
