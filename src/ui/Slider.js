/**
 * Reusable horizontal slider for brush size or settings.
 */
export class UISlider extends Phaser.GameObjects.Container {
  constructor(scene, x, y, width, min, max, initial, onChange) {
    super(scene, x, y);
    this.sliderWidth = width;
    this.min = min;
    this.max = max;
    this.value = initial;
    this.onChange = onChange;

    this.track = scene.add.rectangle(0, 0, width, 6, 0x374151).setOrigin(0.5);
    this.track.setStrokeStyle(1, 0x4b5563);
    this.add(this.track);

    this.fill = scene.add.rectangle(-width / 2, 0, 1, 6, 0x3b82f6).setOrigin(0, 0.5);
    this.add(this.fill);

    this.knob = scene.add.circle(0, 0, 9, 0xf3f4f6);
    this.knob.setStrokeStyle(2, 0x2563eb);
    this.add(this.knob);

    this.setSize(width + 20, 28);
    this.setInteractive({ useHandCursor: true, draggable: true });

    const updateFromPointer = (pointer) => {
      const localX = pointer.x - this.x - (this.parentContainer ? this.parentContainer.x : 0);
      const t = Phaser.Math.Clamp((localX + width / 2) / width, 0, 1);
      const nextVal = Math.round(this.min + t * (this.max - this.min));
      if (nextVal !== this.value) {
        this.setValue(nextVal);
        if (this.onChange) this.onChange(this.value);
      }
    };

    this.on('pointerdown', (pointer) => {
      pointer.event?.stopPropagation?.();
      updateFromPointer(pointer);
    });
    this.on('pointermove', (pointer) => {
      if (pointer.isDown) {
        pointer.event?.stopPropagation?.();
        updateFromPointer(pointer);
      }
    });

    this.setValue(initial);
  }

  setValue(val) {
    this.value = Phaser.Math.Clamp(val, this.min, this.max);
    const t = (this.value - this.min) / (this.max - this.min);
    const px = -this.sliderWidth / 2 + t * this.sliderWidth;
    this.knob.x = px;
    this.fill.width = Math.max(1, t * this.sliderWidth);
  }
}
