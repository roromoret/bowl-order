'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CATEGORIES, Category, Ingredient, Order } from '@/types';

type Tab = 'courses' | 'commandes' | 'menu';

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>('courses');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Édition d'un ingrédient existant
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPortion, setEditPortion] = useState('');
  const [editUnit, setEditUnit] = useState('');

  // Formulaire nouvel ingrédient
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('topping');
  const [newPortion, setNewPortion] = useState('50');
  const [newUnit, setNewUnit] = useState('g');

  const fetchAll = async () => {
    setLoading(true);
    const [ingRes, ordRes] = await Promise.all([
      supabase.from('ingredients').select('*').order('category').order('name'),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
    ]);

    if (ingRes.data) setIngredients(ingRes.data);
    if (ordRes.data) setOrders(ordRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // --- Actions Commandes ---
  const deleteOrder = async (id: string) => {
    if (!confirm('Supprimer cette commande ?')) return;
    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (!error) setOrders(orders.filter((o) => o.id !== id));
  };

  // --- Actions Ingrédients ---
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
    if (!confirm('Supprimer définitivement cet ingrédient ?')) return;
    const { error } = await supabase.from('ingredients').delete().eq('id', id);
    if (!error) setIngredients(ingredients.filter((i) => i.id !== id));
  };

  // --- Calcul Liste de courses ---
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

  // Normalisation pour repérer les doublons même sur les anciennes commandes de test
  const normalizeName = (name: string) => name.trim().toLowerCase();

  // Compte combien de fois chaque prénom apparaît
  const nameCounts = new Map<string, number>();
  orders.forEach((order) => {
    const key = normalizeName(order.guest_name);
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  // Tri : par prénom (A → Z), puis par date décroissante (la plus récente en premier)
  const sortedOrders = [...orders].sort((a, b) => {
    const nameDiff = normalizeName(a.guest_name).localeCompare(normalizeName(b.guest_name));
    if (nameDiff !== 0) return nameDiff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // Formatage propre de la date (ex: 24/12/2026 14:43)
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (loading) return <main className="p-8">Chargement de l’admin...</main>;

  return (
    <main className="max-w-3xl mx-auto p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Bowl Order</h1>
        <span className="text-sm">{orders.length} commande(s)</span>
      </div>

      {/* Navigation onglets */}
      <div className="flex gap-2 border-b pb-2">
        {(['courses', 'commandes', 'menu'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1 border rounded capitalize ${
              tab === t ? 'bg-black text-white' : ''
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ONGLET 1 : LISTE DE COURSES */}
      {tab === 'courses' && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Liste totale des courses</h2>
          {shoppingList.size === 0 ? (
            <p className="text-gray-500">Aucune commande pour l’instant.</p>
          ) : (
            <table className="w-full border-collapse border text-left">
              <thead>
                <tr className="border-b bg-gray-100 text-black">
                  <th className="p-2 border">Ingrédient</th>
                  <th className="p-2 border">Catégorie</th>
                  <th className="p-2 border">Nb bowls</th>
                  <th className="p-2 border">Total</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(shoppingList.values()).map(({ ing, count, total }) => (
                  <tr key={ing.id} className="border-b">
                    <td className="p-2 border">{ing.name}</td>
                    <td className="p-2 border">{ing.category}</td>
                    <td className="p-2 border">{count}</td>
                    <td className="p-2 border font-semibold">
                      {total} {ing.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* ONGLET 2 : COMMANDES / RECETTES */}
      {tab === 'commandes' && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Recettes par invité</h2>
          {orders.length === 0 ? (
            <p className="text-gray-500">Aucune commande pour l’instant.</p>
          ) : (
            sortedOrders.map((order) => {
              const isDuplicate = (nameCounts.get(normalizeName(order.guest_name)) || 0) > 1;

              return (
                <div
                  key={order.id}
                  className={`border p-4 rounded space-y-2 ${
                    isDuplicate ? 'border-red-500 bg-red-950/20' : ''
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h3 className={`font-bold ${isDuplicate ? 'text-red-400' : ''}`}>
                        {order.guest_name}
                        {isDuplicate && (
                          <span className="ml-2 text-xs font-normal border border-red-500 px-1.5 py-0.5 rounded">
                            Doublon
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-gray-500">{formatDate(order.created_at)}</p>
                    </div>

                    <button
                      onClick={() => deleteOrder(order.id)}
                      className="border px-2 py-1 text-sm text-red-600 rounded"
                    >
                      Supprimer
                    </button>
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
                          <strong>{cat.label} :</strong> {chosen.join(', ')}
                        </li>
                      );
                    })}
                  </ul>

                  {order.notes && (
                    <p className="text-sm italic text-gray-600">Note : {order.notes}</p>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {/* ONGLET 3 : GESTION DU MENU */}
      {tab === 'menu' && (
        <section className="space-y-6">
          <form onSubmit={addIngredient} className="border p-4 rounded space-y-3">
            <h2 className="font-semibold">Ajouter un ingrédient</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Nom (ex: Concombre)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="border px-2 py-1 rounded flex-1"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Category)}
                className="border px-2 py-1 rounded"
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
                className="border px-2 py-1 rounded w-24"
              />
              <input
                type="text"
                placeholder="Unité"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="border px-2 py-1 rounded w-20"
              />
              <button type="submit" className="border px-3 py-1 rounded bg-black text-white">
                Ajouter
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {CATEGORIES.map((cat) => {
              const items = ingredients.filter((i) => i.category === cat.key);
              return (
                <div key={cat.key}>
                  <h3 className="font-semibold mb-1">{cat.label}</h3>
                  <ul className="space-y-1">
                    {items.map((ing) => (
                      <li
                        key={ing.id}
                        className="flex flex-wrap justify-between items-center gap-2 border px-3 py-2 rounded"
                      >
                        {editingId === ing.id ? (
                          <div className="flex flex-wrap items-center gap-2 w-full">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="border px-2 py-1 rounded flex-1 min-w-[140px]"
                            />
                            <input
                              type="number"
                              step="0.1"
                              value={editPortion}
                              onChange={(e) => setEditPortion(e.target.value)}
                              className="border px-2 py-1 rounded w-20"
                            />
                            <input
                              type="text"
                              value={editUnit}
                              onChange={(e) => setEditUnit(e.target.value)}
                              className="border px-2 py-1 rounded w-16"
                            />
                            <button
                              onClick={() => saveEdit(ing.id)}
                              className="border px-2 py-1 text-xs rounded bg-black text-white"
                            >
                              Enregistrer
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="border px-2 py-1 text-xs rounded"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className={!ing.is_active ? 'line-through text-gray-400' : ''}>
                              {ing.name} ({ing.portion_size} {ing.unit})
                            </span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => startEdit(ing)}
                                className="border px-2 py-1 text-xs rounded"
                              >
                                Modifier
                              </button>
                              <button
                                onClick={() => toggleActive(ing)}
                                className="border px-2 py-1 text-xs rounded"
                              >
                                {ing.is_active ? 'Masquer' : 'Activer'}
                              </button>
                              <button
                                onClick={() => deleteIngredient(ing.id)}
                                className="border px-2 py-1 text-xs text-red-600 rounded"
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
  );
}