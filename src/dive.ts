const down = Math.PI / 2;
const turn = Math.PI * 2;

export class VerticalDive {
  angle: number;
  power = 0;
  private capacity = 1;
  constructor(angle: number) {
    this.angle = angle;
  }
  get locked() {
    return this.power > 0;
  }
  get fraction() {
    return this.power / this.capacity;
  }

  update(dt: number, rate: number, descending: boolean, duration: number) {
    if (this.locked) {
      if (!descending) this.release();
      else this.consume(dt);
      return false;
    }
    const advance = dt * rate;
    const distance = (((down - this.angle) % turn) + turn) % turn;
    if (descending && distance > 0 && distance <= advance) {
      this.angle = down;
      this.capacity = this.power = duration;
      return true;
    }
    this.angle = (this.angle + advance) % turn;
    return false;
  }

  consume(amount: number) {
    this.power = Math.max(0, this.power - amount);
    if (!this.locked) this.angle = down + 0.001;
  }

  release() {
    if (this.locked) this.consume(this.power);
  }
}
