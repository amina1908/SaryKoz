/**
 * Game logic: daily tasks, coins, streaks, pet growth and shop.
 * Stores everything through storage.getGame()/saveGame().
 */
import { storage } from './storage.js';
import { t } from './i18n.js';
import { toast } from './app.js';

/** Daily tasks. `auto: true` tasks are completed automatically by actions on the site. */
export const TASKS = [
  { id: 'scan', ico: '🔍', coins: 15, auto: true, link: 'device.html' },
  { id: 'survey', ico: '📝', coins: 10, auto: true, link: 'symptoms.html' },
  { id: 'exercise', ico: '👀', coins: 10, auto: true, link: 'exercises.html' },
  { id: 'rule202020', ico: '⏱️', coins: 5 },
  { id: 'blinkBreak', ico: '😌', coins: 5 },
  { id: 'water', ico: '💧', coins: 5 },
  { id: 'outdoor', ico: '🌳', coins: 5 },
  { id: 'light', ico: '💡', coins: 5 },
  { id: 'sleep', ico: '😴', coins: 5 },
  { id: 'petVisit', ico: '🐣', coins: 5, auto: true, link: 'pet.html' },
];
export const ALL_DONE_BONUS = 20;

/** Pet growth stages by XP. */
export const STAGES = [
  { id: 'egg', xp: 0 },
  { id: 'baby', xp: 20 },
  { id: 'kid', xp: 90 },
  { id: 'teen', xp: 220 },
  { id: 'adult', xp: 450 },
];

/** Shop catalogue. type: color | bg | hat | glasses | extra */
export const SHOP = [
  { id: 'color-purple', type: 'color', price: 0, value: '#8b5cf6' },
  { id: 'color-yellow', type: 'color', price: 30, value: '#fbbf24' },
  { id: 'color-mint', type: 'color', price: 30, value: '#34d399' },
  { id: 'color-pink', type: 'color', price: 40, value: '#f472b6' },
  { id: 'color-sky', type: 'color', price: 40, value: '#60a5fa' },
  { id: 'color-galaxy', type: 'color', price: 120, value: 'galaxy' },
  { id: 'bg-room', type: 'bg', price: 0 },
  { id: 'bg-steppe', type: 'bg', price: 50 },
  { id: 'bg-mountains', type: 'bg', price: 70 },
  { id: 'bg-space', type: 'bg', price: 100 },
  { id: 'hat-cap', type: 'hat', price: 40 },
  { id: 'hat-crown', type: 'hat', price: 150 },
  { id: 'hat-tubeteika', type: 'hat', price: 80 },
  { id: 'hat-party', type: 'hat', price: 35 },
  { id: 'glasses-round', type: 'glasses', price: 45 },
  { id: 'glasses-sun', type: 'glasses', price: 60 },
  { id: 'glasses-star', type: 'glasses', price: 90 },
  { id: 'extra-scarf', type: 'extra', price: 50 },
  { id: 'extra-bow', type: 'extra', price: 35 },
  { id: 'extra-medal', type: 'extra', price: 110 },
];

export function todayKey(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function daysBetween(a, b) {
  return Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
}

/** Loads game state and rolls over daily tasks. Returns null for guests. */
export async function loadGame() {
  if (!storage.currentUser()) return null;
  const g = await storage.getGame();
  const today = todayKey();
  if (g.tasks.date !== today) {
    g.tasks = { date: today, done: [] };
    if (g.lastActiveDate && daysBetween(g.lastActiveDate, today) > 1) g.streak = 0;
    await storage.saveGame(g);
  }
  return g;
}

export function stageOf(xp) {
  let idx = 0;
  STAGES.forEach((s, i) => { if (xp >= s.xp) idx = i; });
  const cur = STAGES[idx];
  const nxt = STAGES[idx + 1];
  return { index: idx, id: cur.id, next: nxt, progress: nxt ? (xp - cur.xp) / (nxt.xp - cur.xp) : 1 };
}

/** happy | ok | sad depending on how recently the user took care of their eyes. */
export function moodOf(g) {
  if (!g.lastActiveDate) return 'sleepy';
  const d = daysBetween(g.lastActiveDate, todayKey());
  if (d <= 0) return 'happy';
  if (d === 1) return 'ok';
  return 'sad';
}

function addCoins(g, amount, reason) {
  g.coins += amount;
  g.log = [{ at: new Date().toISOString(), amount, reason }, ...(g.log || [])].slice(0, 50);
}

/**
 * Completes a daily task (if not completed yet), awards coins + XP.
 * Safe to call many times. Silent for guests. Returns the awarded coins (0 if nothing).
 */
export async function completeTask(id, { silent = false } = {}) {
  const g = await loadGame();
  if (!g) return 0;
  const task = TASKS.find((x) => x.id === id);
  if (!task || g.tasks.done.includes(id)) return 0;
  const today = todayKey();
  const before = stageOf(g.xp).index;

  g.tasks.done.push(id);
  addCoins(g, task.coins, `task:${id}`);
  g.xp += task.coins;

  if (g.lastActiveDate !== today) {
    g.streak = g.lastActiveDate && daysBetween(g.lastActiveDate, today) === 1 ? g.streak + 1 : 1;
    g.lastActiveDate = today;
    g.activeDays = [...new Set([...(g.activeDays || []), today])].slice(-60);
  }
  let total = task.coins;
  if (TASKS.every((x) => g.tasks.done.includes(x.id))) {
    addCoins(g, ALL_DONE_BONUS, 'bonus:all');
    g.xp += ALL_DONE_BONUS;
    total += ALL_DONE_BONUS;
  }
  await storage.saveGame(g);
  if (!silent) {
    toast(t('tasks.earned', { n: total, task: t(`tasks.items.${id}.name`) }), { type: 'coin-toast', icon: '🪙' });
    if (stageOf(g.xp).index > before) {
      setTimeout(() => toast(t('pet.grewUp'), { icon: '🎉', timeout: 4500 }), 700);
    }
  }
  return total;
}

export async function buyItem(itemId) {
  const g = await loadGame();
  const item = SHOP.find((i) => i.id === itemId);
  if (!g || !item) return { ok: false, reason: 'error' };
  if (g.owned.includes(itemId)) return { ok: true, game: g };
  if (g.coins < item.price) return { ok: false, reason: 'coins' };
  g.coins -= item.price;
  g.owned.push(itemId);
  g.log = [{ at: new Date().toISOString(), amount: -item.price, reason: `buy:${itemId}` }, ...(g.log || [])].slice(0, 50);
  g.equipped[item.type] = itemId;
  await storage.saveGame(g);
  return { ok: true, game: g };
}

export async function toggleEquip(itemId) {
  const g = await loadGame();
  const item = SHOP.find((i) => i.id === itemId);
  if (!g || !item || !g.owned.includes(itemId)) return g;
  const optional = ['hat', 'glasses', 'extra'].includes(item.type);
  g.equipped[item.type] = optional && g.equipped[item.type] === itemId ? null : itemId;
  await storage.saveGame(g);
  return g;
}

export async function renamePet(name) {
  const g = await loadGame();
  if (!g) return null;
  g.petName = String(name).trim().slice(0, 20);
  await storage.saveGame(g);
  return g;
}
