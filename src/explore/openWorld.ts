import { startExpedition } from './expedition';
import { sites } from './valley';
import './world.css';
import {
  classNames,
  kits,
  type AttackSlot,
  type ValleyHero,
} from './attackKits';

export function openWorld(
  root: HTMLElement,
  initialHero: ValleyHero = 'ember_mage',
) {
  document.title = 'The Ochre Valley · Ember Dunes';
  root.innerHTML = `<main class="valley" data-atlas="false">
    <div class="vista"></div>
    <header class="valley-head"><div class="place"><small>Ember Dunes</small><h1>Saffron Souk</h1></div>
      <div class="atlas-tools"><button class="atlas-button" type="button" aria-expanded="false">World map</button><a href="./">Camp</a></div></header>
    <nav class="pins" aria-label="Travel to a landmark" hidden></nav>
    <div class="walk-tools"><div class="steering"><button class="stick" type="button" aria-label="Drag to move"><i></i></button>
      <span class="keyboard-tip">WASD to move · Drag to look · Click to attack · Scroll to zoom</span></div>
      <div class="actions"><label><span>Hero</span><select aria-label="Choose hero">${Object.entries(
        classNames,
      )
        .map(([id, name]) => `<option value="${id}">${name}</option>`)
        .join('')}</select></label>
        <div class="action-buttons"><button class="primary" type="button"><span></span><kbd>J</kbd></button><button class="secondary" type="button"><span></span><kbd>K</kbd></button><button class="dash" type="button">Dash <kbd>Shift</kbd></button><button class="flourish" type="button"><span></span><kbd>Space</kbd></button></div></div></div>
    <output class="combat-feedback" aria-live="polite"></output>
    <p class="map-hint" hidden>Select a landmark to travel there</p>
  </main>`;
  const find = <E extends HTMLElement>(selector: string) =>
    root.querySelector<E>(selector)!;
  const main = find('main'),
    host = find('.vista'),
    heading = find('h1'),
    pins = find('.pins');
  const mapButton = find<HTMLButtonElement>('.atlas-button'),
    hint = find('.map-hint'),
    stick = find<HTMLButtonElement>('.stick');
  const moves = ['.primary', '.secondary', '.flourish'].map((s) =>
    find<HTMLButtonElement>(s),
  );
  const feedback = find('output');
  let messageTimer = 0;
  function showFeedback(message: string) {
    feedback.textContent = message;
    window.clearTimeout(messageTimer);
    messageTimer = window.setTimeout(() => {
      feedback.textContent = '';
    }, 1800);
  }
  let currentPlace = sites[0].name as string;
  let atlas = false;
  const app = startExpedition(
    host,
    (site) => {
      currentPlace = site.name;
      heading.textContent = site.name;
    },
    showFeedback,
  );
  function setLabels(hero: ValleyHero) {
    moves.forEach((b, i) => {
      b.querySelector('span')!.textContent = kits[hero][i].name;
    });
    main.dataset.hero = hero;
  }
  app.setHero(initialHero);
  find<HTMLSelectElement>('select').value = initialHero;
  setLabels(initialHero);
  function bindAction(button: HTMLButtonElement, perform: () => void) {
    button.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      perform();
    };
    button.onclick = (e) => {
      if (!e.detail) perform();
    };
  }
  moves.forEach((b, i) => {
    bindAction(b, () => app.attack(i as AttackSlot));
  });
  const pinNodes = sites.map((site, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'site-pin';
    button.style.setProperty('--pin', site.tint);
    button.setAttribute('aria-label', 'Travel to ' + site.name);
    const icon = document.createElement('b');
    icon.textContent = String(index + 1);
    const label = document.createElement('span');
    label.textContent = site.name;
    button.append(icon, label);
    button.onclick = () => {
      app.arrive(site);
      toggleMap(false);
    };
    pins.append(button);
    return button;
  });
  function positionPins() {
    sites.forEach((s, i) => {
      const point = app.projectSite(s);
      pinNodes[i].style.left = point.left + '%';
      pinNodes[i].style.top = point.top + '%';
    });
  }
  function toggleMap(value: boolean) {
    atlas = value;
    main.dataset.atlas = String(value);
    app.setAtlas(value);
    pins.hidden = !value;
    hint.hidden = !value;
    mapButton.textContent = value ? 'Return to hero' : 'World map';
    mapButton.setAttribute('aria-expanded', String(value));
    heading.textContent = value ? 'The Ochre Valley' : currentPlace;
    if (value) positionPins();
  }
  new ResizeObserver(() => {
    if (atlas) requestAnimationFrame(positionPins);
  }).observe(host);
  mapButton.onclick = () => toggleMap(!atlas);
  find<HTMLSelectElement>('select').onchange = (e) => {
    const value = (e.target as HTMLSelectElement).value as ValleyHero;
    app.setHero(value);
    setLabels(value);
    (e.target as HTMLSelectElement).blur();
    feedback.textContent = '';
  };
  bindAction(find<HTMLButtonElement>('.dash'), app.dash);
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLSelectElement || e.repeat) return;
    if (e.code === 'KeyM' || (atlas && e.code === 'Escape')) {
      e.preventDefault();
      toggleMap(!atlas);
    }
  });
  let pointer: number | null = null;
  function steer(e: PointerEvent) {
    const box = stick.getBoundingClientRect(),
      r = box.width * 0.35;
    const x = (e.clientX - box.left - box.width / 2) / r,
      y = (e.clientY - box.top - box.height / 2) / r;
    const scale = Math.max(1, Math.hypot(x, y));
    app.thumb.set(x / scale, y / scale);
    stick.style.setProperty('--dx', app.thumb.x * r + 'px');
    stick.style.setProperty('--dy', app.thumb.y * r + 'px');
  }
  function release() {
    pointer = null;
    app.thumb.set(0, 0);
    stick.style.setProperty('--dx', '0px');
    stick.style.setProperty('--dy', '0px');
  }
  stick.onpointerdown = (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    stick.setPointerCapture(pointer);
    steer(e);
  };
  stick.onpointermove = (e) => {
    if (e.pointerId === pointer) steer(e);
  };
  stick.onlostpointercapture = release;
  window.addEventListener('blur', release);
}
