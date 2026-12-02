import { boot, esc, requireLogin, toast } from '../app.js';
import { t, applyTranslations } from '../i18n.js';
import { SHOP, loadGame, stageOf, moodOf, buyItem, toggleEquip, renamePet, completeTask } from '../game.js';
import { renderPet, renderItemPreview } from '../pet-render.js';

const $ = (id) => document.getElementById(id);
const TYPES = ['color', 'bg', 'hat', 'glasses', 'extra'];
let game; let tab = 'color';

function petName() { return game.petName || t('pet.defaultName'); }

function renderPetArea() {
  const st = stageOf(game.xp);
  const mood = moodOf(game);
  $('pet-svg').innerHTML = renderPet({ stage: st.id, mood, equipped: game.equipped });
  $('pet-svg').querySelector('svg').setAttribute('aria-label', `${petName()} — ${t(`pet.stages.${st.id}`)}`);
  $('bubble').textContent = t(`pet.moods.${mood}`, { name: petName() });
  $('stage-name').textContent = `${petName()} · ${t(`pet.stages.${st.id}`)}`;
  $('xp-text').textContent = st.next ? t('pet.xpTo', { xp: game.xp, need: st.next.xp, next: t(`pet.stages.${st.next.id}`) }) : t('pet.maxStage', { xp: game.xp });
  $('xp-bar').style.width = `${Math.round(st.progress * 100)}%`;
  $('coins').textContent = game.coins;
  if (document.activeElement !== $('pet-name')) $('pet-name').value = game.petName || '';
}

function renderShop() {
  $('shop-tabs').innerHTML = TYPES.map((ty) => `<button type="button" class="chip" role="tab" data-type="${ty}" aria-pressed="${ty === tab}" aria-selected="${ty === tab}" data-i18n="pet.types.${ty}"></button>`).join('');
  applyTranslations($('shop-tabs'));
  $('shop').innerHTML = SHOP.filter((i) => i.type === tab).map((item) => {
    const owned = game.owned.includes(item.id);
    const equipped = game.equipped[item.type] === item.id;
    const afford = game.coins >= item.price;
    let btn;
    if (!owned) btn = `<button class="btn btn-sm ${afford ? 'btn-accent' : 'btn-ghost'}" type="button" data-buy="${item.id}" ${afford ? '' : 'disabled'}><i class="coin"></i> ${item.price}</button>`;
    else if (equipped) btn = `<button class="btn btn-sm btn-primary" type="button" data-equip="${item.id}" ${['color', 'bg'].includes(item.type) ? 'disabled' : ''}>✓ ${esc(t(['color', 'bg'].includes(item.type) ? 'pet.equipped' : 'pet.takeOff'))}</button>`;
    else btn = `<button class="btn btn-sm btn-ghost" type="button" data-equip="${item.id}">${esc(t('pet.wear'))}</button>`;
    return `<div class="shop-item ${equipped ? 'equipped' : ''} ${!owned && !afford ? 'locked' : ''}">
      <div class="preview">${renderItemPreview(item)}</div><b>${esc(t(`pet.items.${item.id}`))}</b>${btn}</div>`;
  }).join('');
}

function render() { renderPetArea(); renderShop(); }

async function main() {
  await boot();
  if (!requireLogin($('root'))) return;
  game = await loadGame();
  render();
  if (await completeTask('petVisit')) game = await loadGame();
  render();

  $('shop-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) { tab = b.dataset.type; renderShop(); } });
  $('shop').addEventListener('click', async (e) => {
    const buy = e.target.closest('[data-buy]'); const eq = e.target.closest('[data-equip]');
    if (buy) {
      const r = await buyItem(buy.dataset.buy);
      if (r.ok) { game = r.game; toast(t('pet.bought'), { icon: '🛍️' }); jump(); } else toast(t('pet.notEnough'), { icon: '🪙' });
      render();
    } else if (eq) { game = await toggleEquip(eq.dataset.equip); render(); jump(); }
  });
  $('save-name').addEventListener('click', async () => { game = await renamePet($('pet-name').value); render(); toast(t('auth.saved'), { icon: '✅' }); });

  const phrases = () => t('pet.phrases');
  const jump = () => {
    $('stage').classList.remove('jump'); void $('stage').offsetWidth; $('stage').classList.add('jump');
  };
  const pet = () => {
    jump();
    const list = phrases();
    if (Array.isArray(list)) $('bubble').textContent = list[Math.floor(Math.random() * list.length)];
  };
  $('stage').addEventListener('click', pet);
  $('stage').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pet(); } });
  document.addEventListener('langchange', render);
}

main();
