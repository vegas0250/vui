import { defineElement } from '../../utils/define';
import { registerContract } from '../../contract/registry';
import { emitChange, emitInput } from '../../utils/events';
import { VuiElement } from '../../utils/element';
import { reflectBooleans, reflectStrings } from '../../utils/reflect';
import { fieldStyles } from '../../utils/styles';

function readNumber(element: HTMLElement, name: string, fallback: number): number {
  if (!element.hasAttribute(name)) return fallback;
  const raw = Number(element.getAttribute(name));
  return Number.isFinite(raw) ? raw : fallback;
}

export class VSlider extends VuiElement {
  declare label: string;
  declare hint: string;
  declare name: string;
  declare min: string;
  declare max: string;
  declare step: string;
  declare disabled: boolean;
  declare invalid: boolean;

  static formAssociated = true;

  static get observedAttributes(): string[] {
    return ['label', 'hint', 'name', 'min', 'max', 'step', 'value', 'value-end', 'disabled', 'invalid'];
  }

  private internals: ElementInternals | null = null;

  constructor() {
    super();
    try {
      this.internals = this.attachInternals();
    } catch {
      this.internals = null;
    }
  }

  get value(): string {
    return this.getAttribute('value') ?? String(readNumber(this, 'min', 0));
  }

  set value(next: string) {
    this.setAttribute('value', next);
  }

  get valueEnd(): string {
    return this.getAttribute('value-end') ?? '';
  }

  set valueEnd(next: string | null) {
    if (next == null || next === '') this.removeAttribute('value-end');
    else this.setAttribute('value-end', next);
  }

  protected template(): string {
    return `
      <div class="field">
        <label class="label" part="label"></label>
        <div class="control" part="control">
          <input part="input" type="range" />
          <input part="end" type="range" hidden />
        </div>
        <div class="hint" part="hint"></div>
      </div>
    `;
  }

  protected componentStyles(): string {
    return `
      ${fieldStyles}
      :host {
        display: flex;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        container-type: inline-size;
        container-name: vui-field;
      }
      /* Own track and thumb: native accent-color flips the track to white on dark themes. */
      input[type="range"] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        min-width: 0;
        margin: 0;
        block-size: var(--vui-size-control-sm, 24px);
        background: transparent;
        cursor: pointer;
        --_track: color-mix(in srgb, var(--vui-color-text) 16%, transparent);
        --_fill: calc(8px + (100% - 16px) * var(--_ratio, 0));
      }
      input[type="range"]:disabled { cursor: not-allowed; opacity: var(--vui-opacity-disabled, 0.5); }
      input[type="range"]::-webkit-slider-runnable-track {
        block-size: 6px;
        border-radius: var(--vui-radius-full, 999px);
        background: linear-gradient(to right, var(--vui-color-primary) var(--_fill), var(--_track) var(--_fill));
      }
      input[type="range"]:dir(rtl)::-webkit-slider-runnable-track {
        background: linear-gradient(to left, var(--vui-color-primary) var(--_fill), var(--_track) var(--_fill));
      }
      input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        box-sizing: border-box;
        inline-size: 16px;
        block-size: 16px;
        margin-block-start: -5px;
        border-radius: 50%;
        background: var(--vui-color-on-primary);
        border: 2px solid var(--vui-color-primary);
        box-shadow: var(--vui-shadow-sm);
        transition: transform var(--vui-duration, 100ms) var(--vui-easing, ease);
      }
      input[type="range"]:not(:disabled):hover::-webkit-slider-thumb,
      input[type="range"]:not(:disabled):active::-webkit-slider-thumb { transform: scale(1.12); }
      input[type="range"]::-moz-range-track {
        block-size: 6px;
        border-radius: var(--vui-radius-full, 999px);
        background: var(--_track);
      }
      input[type="range"]::-moz-range-progress {
        block-size: 6px;
        border-radius: var(--vui-radius-full, 999px);
        background: var(--vui-color-primary);
      }
      input[type="range"]::-moz-range-thumb {
        box-sizing: border-box;
        inline-size: 16px;
        block-size: 16px;
        border-radius: 50%;
        background: var(--vui-color-on-primary);
        border: 2px solid var(--vui-color-primary);
        box-shadow: var(--vui-shadow-sm);
      }
      @media (prefers-reduced-motion: reduce) { input[type="range"]::-webkit-slider-thumb { transition: none; } }
      input[hidden] { display: none; }
      .label:empty, .hint:empty { display: none; }
      :host([invalid]) input { outline: var(--vui-border-width) solid var(--vui-color-danger); }
      input:focus-visible { outline: var(--vui-focus-ring); outline-offset: var(--vui-focus-offset); }
    `;
  }

  protected afterRender(): void {
    const start = this.qs<HTMLInputElement>('[part="input"]');
    const end = this.qs<HTMLInputElement>('[part="end"]');
    start.id = `vui-slider-${Math.random().toString(36).slice(2, 9)}`;
    const publish = (commit: boolean): void => {
      if (this.hasAttribute('value-end')) {
        let low = Number(start.value);
        let high = Number(end.value);
        if (low > high) {
          if (this.shadow.activeElement === end) low = high;
          else high = low;
          start.value = String(low);
          end.value = String(high);
        }
        this.setAttribute('value-end', String(high));
      }
      this.setAttribute('value', start.value);
      this.paint();
      this.writeForm();
      if (commit) emitChange(this);
      else emitInput(this);
    };
    start.addEventListener('input', () => publish(false));
    end.addEventListener('input', () => publish(false));
    start.addEventListener('change', () => publish(true));
    end.addEventListener('change', () => publish(true));
  }

  protected sync(): void {
    const start = this.qs<HTMLInputElement>('[part="input"]');
    const end = this.qs<HTMLInputElement>('[part="end"]');
    const label = this.qs<HTMLLabelElement>('label');
    const hint = this.qs<HTMLElement>('.hint');
    const min = readNumber(this, 'min', 0);
    const max = readNumber(this, 'max', 100);
    const step = this.getAttribute('step') ?? '1';
    const low = Math.min(max, Math.max(min, Number(this.value) || min));
    for (const input of [start, end]) {
      input.min = String(min);
      input.max = String(max);
      input.step = step;
      input.disabled = this.isDisabled();
      input.setAttribute('aria-invalid', this.hasAttribute('invalid') ? 'true' : 'false');
    }
    if (start.value !== String(low)) start.value = String(low);
    const ranged = this.hasAttribute('value-end');
    end.hidden = !ranged;
    if (ranged) {
      const high = Math.max(low, Math.min(max, Number(this.valueEnd) || max));
      if (end.value !== String(high)) end.value = String(high);
      end.setAttribute('aria-label', `${this.getAttribute('label') ?? 'Value'} end`);
    }
    const text = this.getAttribute('label') ?? '';
    label.textContent = text;
    label.htmlFor = start.id;
    hint.textContent = this.getAttribute('hint') ?? '';
    if (!hint.id) hint.id = `${start.id}-hint`;
    if (hint.textContent) start.setAttribute('aria-describedby', hint.id);
    else start.removeAttribute('aria-describedby');
    this.paint();
    this.writeForm();
  }

  /** Filled part of each track, as a 0..1 ratio read by the track gradient. */
  private paint(): void {
    for (const input of this.shadow.querySelectorAll<HTMLInputElement>('input')) {
      const min = Number(input.min) || 0;
      const span = (Number(input.max) || 100) - min;
      input.style.setProperty('--_ratio', String(span > 0 ? (Number(input.value) - min) / span : 0));
    }
  }

  private writeForm(): void {
    const end = this.hasAttribute('value-end') ? this.valueEnd : '';
    this.internals?.setFormValue(end ? `${this.value},${end}` : this.value);
  }
}

reflectStrings(VSlider, ['label', 'hint', 'name', 'min', 'max', 'step']);
reflectBooleans(VSlider, ['disabled', 'invalid']);
defineElement('vui-slider', VSlider);

registerContract({
  element: 'vui-slider',
  className: 'VSlider',
  attributes: [
    { name: 'label', kind: 'string', reflected: true },
    { name: 'hint', kind: 'string', reflected: true },
    { name: 'name', kind: 'string', reflected: true },
    { name: 'min', kind: 'string', reflected: true },
    { name: 'max', kind: 'string', reflected: true },
    { name: 'step', kind: 'string', reflected: true },
    { name: 'value', kind: 'string', reflected: true },
    { name: 'value-end', kind: 'string', property: 'valueEnd', reflected: true },
    { name: 'disabled', kind: 'boolean', reflected: true },
    { name: 'invalid', kind: 'boolean', reflected: true },
  ],
  events: ['input', 'change'],
  slots: [],
  parts: ['label', 'control', 'input', 'end', 'hint'],
  methods: [],
  keyboard: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'],
  states: ['disabled', 'invalid'],
  responsive: 'container',
  focus: 'native',
});
