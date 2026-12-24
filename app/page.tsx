'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CATEGORIES, Category, Ingredient } from '@/types';

export default function HomePage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function loadIngredients() {
      const { data, error } = await supabase
        .from('ingredients')
        .select('*')
        .eq('is_active', true)
        .order('name');


      if (!error && data) setIngredients(data);
      setLoading(false);
    }
    loadIngredients();
  }, []);

  const toggleIngredient = (ing: Ingredient, max: number) => {
    const isSelected = selectedIds.includes(ing.id);

    if (isSelected) {
      setSelectedIds(selectedIds.filter((id) => id !== ing.id));
      return;
    }

    // Si max === 1, on remplace directement le choix précédent de cette catégorie
    if (max === 1) {
      const sameCategoryIds = ingredients
        .filter((i) => i.category === ing.category)
        .map((i) => i.id);
      const filtered = selectedIds.filter((id) => !sameCategoryIds.includes(id));
      setSelectedIds([...filtered, ing.id]);
      return;
    }

    const currentCount = ingredients.filter(
      (i) => i.category === ing.category && selectedIds.includes(i.id)
    ).length;

    if (currentCount >= max) return;
    setSelectedIds([...selectedIds, ing.id]);
  };

  const countInCategory = (cat: Category) =>
    ingredients.filter((i) => i.category === cat && selectedIds.includes(i.id)).length;

  const formatName = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!guestName.trim()) {
      setMessage('Merci d’indiquer ton prénom.');
      return;
    }

    for (const cat of CATEGORIES) {
      const count = countInCategory(cat.key);
      if (count < cat.min) {
        setMessage(`Choisis au moins ${cat.min} option(s) dans "${cat.label}".`);
        return;
      }
    }

    setSubmitting(true);
    const { error } = await supabase.from('orders').insert({
      guest_name: formatName(guestName),
      items: selectedIds,
      notes: notes.trim(),
    });
    setSubmitting(false);

    if (error) {
      setMessage('Erreur lors de l’envoi : ' + error.message);
    } else {
      setMessage('Commande enregistrée ! Merci.');
      setGuestName('');
      setNotes('');
      setSelectedIds([]);
    }
  };

  if (loading) return <main className="p-8">Chargement du menu...</main>;

  return (
    <main className="max-w-xl mx-auto p-8 space-y-6">
      <h1 className="text-2xl font-bold">Compose ton Pokebowl</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block font-medium mb-1">Ton prénom *</label>
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Ex: Lucas"
            className="border px-3 py-2 w-full rounded"
          />
        </div>

        {CATEGORIES.map((cat) => {
          const items = ingredients.filter((i) => i.category === cat.key);
          const count = countInCategory(cat.key);

          return (
            <section key={cat.key} className="space-y-2 border-t pt-4">
              <div className="flex justify-between">
                <h2 className="font-semibold">{cat.label}</h2>
                <span className="text-sm text-gray-500">
                  {count} / {cat.max} {cat.min > 0 ? `(min ${cat.min})` : ''}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {items.map((ing) => {
                  const selected = selectedIds.includes(ing.id);
                  return (
                    <button
                      type="button"
                      key={ing.id}
                      onClick={() => toggleIngredient(ing, cat.max)}
                      className={`border px-3 py-1 rounded ${
                        selected ? 'bg-black text-white' : 'bg-white text-black'
                      }`}
                    >
                      {ing.name}
                    </button>
                  );
                })}
                {items.length === 0 && (
                  <p className="text-sm text-gray-400">Aucun ingrédient disponible.</p>
                )}
              </div>
            </section>
          );
        })}

        <div>
          <label className="block font-medium mb-1">Allergies / notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optionnel"
            className="border px-3 py-2 w-full rounded"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="border px-4 py-2 rounded font-semibold bg-black text-white disabled:opacity-50"
        >
          {submitting ? 'Envoi...' : 'Valider mon bowl'}
        </button>

        {message && <p className="font-medium">{message}</p>}
      </form>
    </main>
  );
}