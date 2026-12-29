'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { CATEGORIES, Category, Ingredient, Order } from '@/types';

type Tab = 'courses' | 'commandes' | 'menu';

type CategoryLimit = {
  min: number;
  max: number;
};

type CategoryLimitsMap = Partial<Record<Category, CategoryLimit>>;

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function formatTotal(total: number, unit: string, marginPercent: number): string {
  const withMargin = total * (1 + marginPercent / 100);
  if (normalizeName(unit).startsWith('piece')) {
    return `${Math.ceil(withMargin)} ${unit}`;
  }
  const rounded = Math.round(withMargin * 10) / 10;
  return `${rounded} ${unit}`;
}

type AdminDashboardProps = {
  eventKey?: string;
};

export default function AdminDashboard({ eventKey }: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('courses');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [categoryLimits, setCategoryLimits] = useState<CategoryLimitsMap>({});
  const [savingLimitKey, setSavingLimitKey] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);

  const [marginPercent, setMarginPercent] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [servedOrderIds, setServedOrderIds] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPortion, setEditPortion] = useState('');
  const [editUnit, setEditUnit] = useState('');

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('topping');
  const [newPortion, setNewPortion] = useState('50');
  const [newUnit, setNewUnit] = useState('g');

  const homeHref = eventKey ? `/?key=${encodeURIComponent(eventKey)}` : '/';

  const fetchAll = async () => {
    setLoading(true);
    const [ingRes, ordRes, setRes] = await Promise.all([
      supabase.from('ingredients').select('*').order('category').order('name'),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('settings').select('orders_open, category_limits').eq('id', 1).maybeSingle(),
    ]);

    if (ingRes.data) setIngredients(ingRes.data);
    if (ordRes.data) setOrders(ordRes.data);
    if (setRes.data !== null && setRes.data !== undefined) {
      setOrdersOpen(setRes.data.orders_open);
      if (setRes.data.category_limits && typeof setRes.data.category_limits === 'object') {
        setCategoryLimits(setRes.data.category_limits as CategoryLimitsMap);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const getLimitForCategory = (catKey: Category): CategoryLimit => {
    const base = CATEGORIES.find((c) => c.key === catKey)!;
    const custom = categoryLimits[catKey];
    const min = custom && typeof custom.min === 'number' ? Math.max(0, custom.min) : base.min;
    const max = custom && typeof custom.max === 'number' ? Math.max(1, custom.max) : base.max;
    return {
      min: Math.min(min, max),
      max,
    };
  };

  const updateCategoryLimit = async (
    catKey: Category,
    field: 'min' | 'max',
    delta: number
  ) => {
    const current = getLimitForCategory(catKey);
    let nextMin = current.min;
    let nextMax = current.max;

    if (field === 'min') {
      nextMin = Math.max(0, Math.min(current.min + delta, current.max));
    } else {
      nextMax = Math.max(1, current.max + delta);
      if (nextMin > nextMax) {
        nextMin = nextMax;
      }
    }

    if (nextMin === current.min && nextMax === current.max) return;

    const nextLimits: CategoryLimitsMap = {
      ...categoryLimits,
      [catKey]: { min: nextMin, max: nextMax },
    };

    setSavingLimitKey(catKey);
    setCategoryLimits(nextLimits);

    const { error } = await supabase
      .from('settings')
      .update({ category_limits: nextLimits })
      .eq('id', 1);

    if (error) {
      setCategoryLimits(categoryLimits);
    }
    setSavingLimitKey(null);
  };

  const handleLogout = async () => {
    await fetch('/api/admin-auth', { method: 'DELETE' });
    router.refresh();
  };

  const toggleOrdersOpen = async () => {
    const nextValue = !ordersOpen;
    const { error } = await supabase
      .from('settings')
      .update({ orders_open: nextValue })
      .eq('id', 1);

    if (!error) {
      setOrdersOpen(nextValue);
    }
  };

  const deleteOrder = async (id: string) => {
    if (!confirm('Supprimer cette commande ?')) return;
    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (!error) {
      setOrders(orders.filter((o) => o.id !== id));
      setServedOrderIds(servedOrderIds.filter((sId) => sId !== id));
    }
  };

  const toggleServed = (id: string) => {
    setServedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const addIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPortion) return;

    const { data, error } = await supabase
      .from('ingredients')
      .insert({
        name: newName.trim(),
        category: newCategory,
        portion_size: Number(newPortion),
        unit: newUnit.trim() || 'g',
        is_active: true,
      })
      .select()
      .single();

    if (!error && data) {
      setIngredients([...ingredients, data]);
      setNewName('');
    }
  };

  const toggleActive = async (ing: Ingredient) => {
    const { error } = await supabase
      .from('ingredients')
      .update({ is_active: !ing.is_active })
      .eq('id', ing.id);

    if (!error) {
      setIngredients(
        ingredients.map((i) => (i.id === ing.id ? { ...i, is_active: !i.is_active } : i))
      );
    }
  };

  const startEdit = (ing: Ingredient) => {
    setEditingId(ing.id);
    setEditName(ing.name);
    setEditPortion(String(ing.portion_size));
    setEditUnit(ing.unit);
  };

  const saveEdit = async (id: string) => {
    if (!editName.trim() || !editPortion) return;

    const { data, error } = await supabase
      .from('ingredients')
      .update({
        name: editName.trim(),
        portion_size: Number(editPortion),
        unit: editUnit.trim() || 'g',
      })
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      setIngredients(ingredients.map((i) => (i.id === id ? data : i)));
      setEditingId(null);
    }
  };

  const deleteIngredient = async (id: string) => {
    const usedInOrdersCount = orders.filter((order) => order.items.includes(id)).length;
    if (usedInOrdersCount > 0) {
      alert(
        `Impossible de supprimer cet ingrédient : il est présent dans ${usedInOrdersCount} commande(s). Utilise "Masquer" à la place.`
      );
      return;
    }

    if (!confirm('Supprimer définitivement cet ingrédient ?')) return;
    const { error } = await supabase.from('ingredients').delete().eq('id', id);
    if (!error) setIngredients(ingredients.filter((i) => i.id !== id));
  };

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const shoppingList = new Map<string, { ing: Ingredient; count: number; total: number }>();

  orders.forEach((order) => {
    order.items.forEach((itemId) => {
      const ing = ingMap.get(itemId);
      if (!ing) return;
      const existing = shoppingList.get(itemId);
      if (existing) {
        existing.count += 1;
        existing.total += Number(ing.portion_size);
      } else {
        shoppingList.set(itemId, { ing, count: 1, total: Number(ing.portion_size) });
      }
    });
  });

  const shoppingItems = Array.from(shoppingList.values()).sort((a, b) =>
    a.ing.category.localeCompare(b.ing.category) || a.ing.name.localeCompare(b.ing.name)
  );

  const handleCopyShoppingList = async () => {
    const lines = shoppingItems.map(
      ({ ing, count, total }) =>
        `- [ ] ${ing.name} : ${formatTotal(total, ing.unit, marginPercent)} (${count} bowl${count > 1 ? 's' : ''})`
    );
    const header = `Liste de courses Pokebowl (marge +${marginPercent}%)\n`;
    await navigator.clipboard.writeText(header + lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const nameCounts = new Map<string, number>();
  orders.forEach((order) => {
    const key = normalizeName(order.guest_name);
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  const sortedOrders = [...orders].sort((a, b) => {
    const nameDiff = normalizeName(a.guest_name).localeCompare(normalizeName(b.guest_name));
    if (nameDiff !== 0) return nameDiff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (loading) {
    return (
      <div className="min-h-screen bg-caramel flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-xl px-8 py-6 text-muted">
          Chargement de l’admin...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-caramel px-4 py-8">
      <main className="max-w-3xl mx-auto bg-white rounded-3xl shadow-xl p-6 sm:p-8 space-y-6 text-ink">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-cocoa">
              Admin Bowl Order
            </h1>
            <p className="text-sm text-muted">
              {orders.length} commande(s) — {servedOrderIds.length} réalisée(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={homeHref}
              className="rounded-xl border border-peach-dark bg-cream px-3 py-1.5 text-sm text-cocoa hover:bg-peach transition"
            >
              ← Accueil
            </Link>
            <button
              onClick={toggleOrdersOpen}
              className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition border ${
                ordersOpen
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-red-50 border-red-300 text-red-700'
              }`}
            >
              {ordersOpen ? 'Commandes ouvertes' : 'Commandes fermées'}
            </button>
            <button
              onClick={handleLogout}
              className="rounded-xl border border-peach-dark px-3 py-1.5 text-sm text-muted hover:text-cocoa hover:bg-cream transition"
            >
              Déconnexion
            </button>
          </div>
        </div>

        <div className="flex gap-2 border-b border-peach-dark pb-3">
          {(['courses', 'commandes', 'menu'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-display font-semibold capitalize transition ${
                tab === t
                  ? 'bg-caramel text-white shadow-sm'
                  : 'bg-peach/60 text-cocoa hover:bg-peach'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'courses' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-cocoa">
                Liste totale des courses
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex border border-peach-dark rounded-xl overflow-hidden text-sm">
                  {[0, 10, 20].map((pct) => (
                    <button
                      key={pct}
                      onClick={() => setMarginPercent(pct)}
                      className={`px-3 py-1.5 transition ${
                        marginPercent === pct
                          ? 'bg-caramel text-white font-semibold'
                          : 'bg-cream text-cocoa hover:bg-peach'
                      }`}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCopyShoppingList}
                  disabled={shoppingItems.length === 0}
                  className="rounded-xl bg-peach hover:bg-peach-dark text-cocoa px-3 py-1.5 text-sm font-semibold disabled:opacity-50 transition"
                >
                  {copied ? 'Copié !' : 'Copier la liste'}
                </button>
              </div>
            </div>

            {shoppingItems.length === 0 ? (
              <p className="text-muted text-sm py-4">Aucune commande pour l’instant.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-peach-dark">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-peach text-cocoa">
                      <th className="p-3 font-display font-semibold">Ingrédient</th>
                      <th className="p-3 font-display font-semibold">Catégorie</th>
                      <th className="p-3 font-display font-semibold">Nb bowls</th>
                      <th className="p-3 font-display font-semibold">Total (+{marginPercent}%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shoppingItems.map(({ ing, count, total }) => (
                      <tr key={ing.id} className="border-t border-peach-dark/60 bg-cream/40">
                        <td className="p-3 font-medium">{ing.name}</td>
                        <td className="p-3 text-muted capitalize">{ing.category}</td>
                        <td className="p-3">{count}</td>
                        <td className="p-3 font-bold text-cocoa">
                          {formatTotal(total, ing.unit, marginPercent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === 'commandes' && (
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-cocoa">
              Recettes par invité
            </h2>
            {orders.length === 0 ? (
              <p className="text-muted text-sm py-4">Aucune commande pour l’instant.</p>
            ) : (
              sortedOrders.map((order) => {
                const isDuplicate = (nameCounts.get(normalizeName(order.guest_name)) || 0) > 1;
                const isServed = servedOrderIds.includes(order.id);

                return (
                  <div
                    key={order.id}
                    className={`rounded-2xl border-2 p-4 space-y-2 transition ${
                      isDuplicate
                        ? 'border-red-400 bg-red-50'
                        : 'border-peach-dark bg-cream'
                    } ${isServed ? 'opacity-65' : ''}`}
                  >
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <h3
                          className={`font-display font-bold text-base ${
                            isDuplicate ? 'text-red-700' : 'text-cocoa'
                          } ${isServed ? 'line-through' : ''}`}
                        >
                          {order.guest_name}
                          {isDuplicate && (
                            <span className="ml-2 text-xs font-sans font-semibold bg-red-100 text-red-700 border border-red-300 px-2 py-0.5 rounded-lg inline-block">
                              Doublon
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-muted">{formatDate(order.created_at)}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => toggleServed(order.id)}
                          className={`rounded-xl px-3 py-1 text-xs font-semibold transition border ${
                            isServed
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                              : 'bg-white border-peach-dark text-cocoa hover:bg-peach'
                          }`}
                        >
                          {isServed ? 'Réalisée ✓' : 'Marquer réalisée'}
                        </button>

                        <button
                          onClick={() => deleteOrder(order.id)}
                          className="rounded-xl border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 transition"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>

                    <ul className="text-sm space-y-1">
                      {CATEGORIES.map((cat) => {
                        const chosen = order.items
                          .map((id) => ingMap.get(id))
                          .filter((i): i is Ingredient => !!i && i.category === cat.key)
                          .map((i) => i.name);

                        if (chosen.length === 0) return null;
                        return (
                          <li key={cat.key}>
                            <strong className="text-cocoa">{cat.label} :</strong>{' '}
                            {chosen.join(', ')}
                          </li>
                        );
                      })}
                    </ul>

                    {order.notes && (
                      <p className="text-sm italic text-muted">Note : {order.notes}</p>
                    )}
                  </div>
                );
              })
            )}
          </section>
        )}

        {tab === 'menu' && (
          <section className="space-y-6">
            <div className="rounded-2xl bg-cream border border-peach-dark p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-cocoa">
                  Limites par catégorie (min / max)
                </h2>
                {savingLimitKey && (
                  <span className="text-xs text-muted">Enregistrement...</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CATEGORIES.map((cat) => {
                  const limit = getLimitForCategory(cat.key);

                  return (
                    <div
                      key={cat.key}
                      className="rounded-2xl bg-white border border-peach-dark p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-block bg-peach text-cocoa font-display font-semibold text-sm px-3 py-0.5 rounded-lg">
                          {cat.label}
                        </span>
                        <span className="text-xs text-muted">
                          {limit.min} à {limit.max}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <span className="block text-[11px] font-medium text-muted text-center uppercase tracking-wide">
                            Min
                          </span>
                          <div className="flex items-center justify-between rounded-xl bg-cream border border-peach-dark p-1">
                            <button
                              type="button"
                              onClick={() => updateCategoryLimit(cat.key, 'min', -1)}
                              disabled={limit.min <= 0}
                              aria-label={`Diminuer le minimum pour ${cat.label}`}
                              className="h-9 w-9 rounded-lg bg-white border border-peach-dark text-cocoa font-bold text-lg flex items-center justify-center active:scale-95 disabled:opacity-35 transition"
                            >
                              −
                            </button>
                            <span className="font-display font-bold text-base text-ink w-7 text-center">
                              {limit.min}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCategoryLimit(cat.key, 'min', 1)}
                              disabled={limit.min >= limit.max}
                              aria-label={`Augmenter le minimum pour ${cat.label}`}
                              className="h-9 w-9 rounded-lg bg-caramel text-white font-bold text-lg flex items-center justify-center active:scale-95 disabled:opacity-35 transition"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="block text-[11px] font-medium text-muted text-center uppercase tracking-wide">
                            Max
                          </span>
                          <div className="flex items-center justify-between rounded-xl bg-cream border border-peach-dark p-1">
                            <button
                              type="button"
                              onClick={() => updateCategoryLimit(cat.key, 'max', -1)}
                              disabled={limit.max <= 1}
                              aria-label={`Diminuer le maximum pour ${cat.label}`}
                              className="h-9 w-9 rounded-lg bg-white border border-peach-dark text-cocoa font-bold text-lg flex items-center justify-center active:scale-95 disabled:opacity-35 transition"
                            >
                              −
                            </button>
                            <span className="font-display font-bold text-base text-ink w-7 text-center">
                              {limit.max}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCategoryLimit(cat.key, 'max', 1)}
                              aria-label={`Augmenter le maximum pour ${cat.label}`}
                              className="h-9 w-9 rounded-lg bg-caramel text-white font-bold text-lg flex items-center justify-center active:scale-95 transition"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={addIngredient}
              className="rounded-2xl bg-cream border border-peach-dark p-4 space-y-3"
            >
              <h2 className="font-display font-bold text-cocoa">Ajouter un ingrédient</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Nom (ex: Concombre)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="rounded-xl border border-peach-dark bg-white px-3 py-2 text-base sm:text-sm flex-1 min-w-[160px] focus:border-caramel focus:outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as Category)}
                  className="rounded-xl border border-peach-dark bg-white px-3 py-2 text-base sm:text-sm focus:border-caramel focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.1"
                  placeholder="Portion"
                  value={newPortion}
                  onChange={(e) => setNewPortion(e.target.value)}
                  className="rounded-xl border border-peach-dark bg-white px-3 py-2 text-base sm:text-sm w-24 focus:border-caramel focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Unité"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="rounded-xl border border-peach-dark bg-white px-3 py-2 text-base sm:text-sm w-20 focus:border-caramel focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-caramel hover:bg-caramel-dark text-white px-4 py-2 text-sm font-display font-semibold transition"
                >
                  Ajouter
                </button>
              </div>
            </form>

            <div className="space-y-4">
              {CATEGORIES.map((cat) => {
                const items = ingredients.filter((i) => i.category === cat.key);
                return (
                  <div key={cat.key} className="space-y-2">
                    <span className="inline-block bg-peach text-cocoa font-display font-semibold text-sm px-3 py-0.5 rounded-lg">
                      {cat.label}
                    </span>
                    <ul className="space-y-1.5">
                      {items.map((ing) => (
                        <li
                          key={ing.id}
                          className="flex flex-wrap justify-between items-center gap-2 rounded-xl border border-peach-dark bg-cream/60 px-3 py-2 text-sm"
                        >
                          {editingId === ing.id ? (
                            <div className="flex flex-wrap items-center gap-2 w-full">
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="rounded-lg border border-peach-dark bg-white px-2.5 py-1 flex-1 min-w-[140px] focus:border-caramel focus:outline-none"
                              />
                              <input
                                type="number"
                                step="0.1"
                                value={editPortion}
                                onChange={(e) => setEditPortion(e.target.value)}
                                className="rounded-lg border border-peach-dark bg-white px-2.5 py-1 w-20 focus:border-caramel focus:outline-none"
                              />
                              <input
                                type="text"
                                value={editUnit}
                                onChange={(e) => setEditUnit(e.target.value)}
                                className="rounded-lg border border-peach-dark bg-white px-2.5 py-1 w-16 focus:border-caramel focus:outline-none"
                              />
                              <button
                                onClick={() => saveEdit(ing.id)}
                                className="rounded-lg bg-caramel text-white px-3 py-1 text-xs font-semibold"
                              >
                                Enregistrer
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-peach-dark bg-white px-3 py-1 text-xs text-cocoa"
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <>
                              <span
                                className={
                                  !ing.is_active ? 'line-through text-muted' : 'font-medium'
                                }
                              >
                                {ing.name} ({ing.portion_size} {ing.unit})
                              </span>
                              <div className="flex gap-1.5">
                                <button
                                  onClick={() => startEdit(ing)}
                                  className="rounded-lg bg-peach hover:bg-peach-dark text-cocoa px-2.5 py-1 text-xs font-medium transition"
                                >
                                  Modifier
                                </button>
                                <button
                                  onClick={() => toggleActive(ing)}
                                  className="rounded-lg border border-peach-dark bg-white hover:bg-cream text-cocoa px-2.5 py-1 text-xs transition"
                                >
                                  {ing.is_active ? 'Masquer' : 'Activer'}
                                </button>
                                <button
                                  onClick={() => deleteIngredient(ing.id)}
                                  className="rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 px-2.5 py-1 text-xs transition"
                                >
                                  Supprimer
                                </button>
                              </div>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}