'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { CATEGORIES, Category, Ingredient } from '@/types';

const COOKIE_NAME = 'bowl_guest_name';

function getCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

function setCookie(name: string, value: string, days = 30) {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function formatName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) =>
      word
        .split('-')
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
        .join('-')
    )
    .join(' ');
}

export default function HomePage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const [step, setStep] = useState(0);
  const [editingFromRecap, setEditingFromRecap] = useState(false);

  useEffect(() => {
    const savedName = getCookie(COOKIE_NAME);
    if (savedName) {
      setGuestName(savedName);
    }

    async function loadData() {
      const [ingRes, setRes] = await Promise.all([
        supabase.from('ingredients').select('*').eq('is_active', true).order('name'),
        supabase.from('settings').select('orders_open').eq('id', 1).maybeSingle(),
      ]);

      if (!ingRes.error && ingRes.data) {
        setIngredients(ingRes.data);
      }
      if (!setRes.error && setRes.data !== null) {
        setOrdersOpen(setRes.data.orders_open);
      }
      setLoading(false);
    }

    loadData();
  }, []);

  const availableCategories = useMemo(() => {
    return CATEGORIES.filter((cat) =>
      ingredients.some((ing) => ing.category === cat.key)
    );
  }, [ingredients]);

  const recapStep = availableCategories.length + 1;
  const hasAnyValidCategory = availableCategories.length > 0;

  const countInCategory = (cat: Category) =>
    ingredients.filter((i) => i.category === cat && selectedIds.includes(i.id)).length;

  const toggleIngredient = (ing: Ingredient, max: number) => {
    setErrorMsg('');
    const isSelected = selectedIds.includes(ing.id);

    if (isSelected) {
      setSelectedIds(selectedIds.filter((id) => id !== ing.id));
      return;
    }

    if (max === 1) {
      const sameCategoryIds = ingredients
        .filter((i) => i.category === ing.category)
        .map((i) => i.id);
      const filtered = selectedIds.filter((id) => !sameCategoryIds.includes(id));
      setSelectedIds([...filtered, ing.id]);
      return;
    }

    const currentCount = countInCategory(ing.category);
    if (currentCount >= max) return;
    setSelectedIds([...selectedIds, ing.id]);
  };

  const handleStartOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!ordersOpen) {
      setErrorMsg('Les commandes sont closes pour le moment.');
      return;
    }

    if (!hasAnyValidCategory) {
      setErrorMsg("Aucun ingrédient n'est disponible pour le moment.");
      return;
    }

    const formatted = formatName(guestName);
    if (!formatted) {
      setErrorMsg('Merci d’indiquer ton prénom.');
      return;
    }

    setGuestName(formatted);
    setCookie(COOKIE_NAME, formatted);
    setSubmittedSuccess(false);
    setEditingFromRecap(false);
    setStep(1);
  };

  const handleNextFromCategory = () => {
    setErrorMsg('');
    const currentCategory = availableCategories[step - 1];
    if (!currentCategory) return;

    const count = countInCategory(currentCategory.key);
    if (count < currentCategory.min) {
      setErrorMsg(
        `Choisis au moins ${currentCategory.min} option(s) dans "${currentCategory.label}".`
      );
      return;
    }

    if (editingFromRecap) {
      setEditingFromRecap(false);
      setStep(recapStep);
      return;
    }

    setStep(step + 1);
  };

  const handlePrev = () => {
    setErrorMsg('');
    if (editingFromRecap) {
      setEditingFromRecap(false);
      setStep(recapStep);
      return;
    }
    setStep((prev) => Math.max(0, prev - 1));
  };

  const jumpToCategoryFromRecap = (categoryIndex: number) => {
    setErrorMsg('');
    setEditingFromRecap(true);
    setStep(categoryIndex + 1);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const formatted = formatName(guestName);
    if (!formatted) {
      setErrorMsg('Merci d’indiquer ton prénom.');
      setStep(0);
      return;
    }

    setSubmitting(true);

    const [freshSettings, freshIngredients] = await Promise.all([
      supabase.from('settings').select('orders_open').eq('id', 1).maybeSingle(),
      supabase.from('ingredients').select('*').eq('is_active', true).order('name'),
    ]);

    if (freshSettings.data && !freshSettings.data.orders_open) {
      setOrdersOpen(false);
      setSubmitting(false);
      setStep(0);
      setErrorMsg('Les commandes viennent d’être fermées.');
      return;
    }

    const activeIds = new Set((freshIngredients.data || ingredients).map((i) => i.id));
    const removedIds = selectedIds.filter((id) => !activeIds.has(id));
    if (removedIds.length > 0 && freshIngredients.data) {
      setIngredients(freshIngredients.data);
      setSelectedIds(selectedIds.filter((id) => activeIds.has(id)));
      setSubmitting(false);
      setErrorMsg(
        'Un ingrédient sélectionné n’est plus disponible. Il a été retiré de ton choix, merci de vérifier.'
      );
      return;
    }

    for (let i = 0; i < availableCategories.length; i++) {
      const cat = availableCategories[i];
      const count = countInCategory(cat.key);
      if (count < cat.min) {
        setSubmitting(false);
        setErrorMsg(`Choisis au moins ${cat.min} option(s) dans "${cat.label}".`);
        setEditingFromRecap(true);
        setStep(i + 1);
        return;
      }
    }

    const { error } = await supabase.from('orders').insert({
      guest_name: formatted,
      items: selectedIds,
      notes: notes.trim(),
    });
    setSubmitting(false);

    if (error) {
      setErrorMsg('Erreur lors de l’envoi : ' + error.message);
      return;
    }

    setCookie(COOKIE_NAME, formatted);
    setGuestName(formatted);
    setNotes('');
    setSelectedIds([]);
    setEditingFromRecap(false);
    setSubmittedSuccess(true);
    setStep(0);
  };

  if (loading) {
    return <main className="max-w-xl mx-auto p-8">Chargement du menu...</main>;
  }

  if (step === 0) {
    return (
      <main className="max-w-xl mx-auto p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Compose ton Pokebowl</h1>
          <Link
            href="/admin"
            className="text-sm border px-3 py-1 rounded text-gray-500 hover:text-white"
          >
            Admin
          </Link>
        </div>

        {submittedSuccess && (
          <div className="border border-green-500 bg-green-950/20 text-green-400 p-4 rounded space-y-1">
            <p className="font-semibold">Commande enregistrée ! Merci {guestName}.</p>
            <p className="text-sm">Tu peux repasser une autre commande si besoin.</p>
          </div>
        )}

        {!ordersOpen && (
          <div className="border border-red-500 bg-red-950/20 text-red-400 p-4 rounded">
            Les commandes sont closes pour le moment.
          </div>
        )}

        {ordersOpen && !hasAnyValidCategory && (
          <div className="border border-yellow-500 bg-yellow-950/20 text-yellow-400 p-4 rounded">
            Aucune catégorie n’a d’ingrédient disponible pour le moment. La commande est désactivée.
          </div>
        )}

        <form onSubmit={handleStartOrder} className="space-y-4">
          <div>
            <label className="block font-medium mb-1">Ton prénom *</label>
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Ex: Lucas"
              disabled={!ordersOpen}
              className="border px-3 py-2 w-full rounded disabled:opacity-50"
            />
          </div>

          {errorMsg && <p className="text-sm text-red-500">{errorMsg}</p>}

          <button
            type="submit"
            disabled={!ordersOpen || !hasAnyValidCategory}
            className="border px-4 py-2 rounded font-semibold bg-black text-white disabled:opacity-50"
          >
            Passer commande
          </button>
        </form>
      </main>
    );
  }

  if (step >= 1 && step <= availableCategories.length) {
    const currentCategory = availableCategories[step - 1];
    const items = ingredients.filter((i) => i.category === currentCategory.key);
    const count = countInCategory(currentCategory.key);

    return (
      <main className="max-w-xl mx-auto p-8 space-y-6">
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>
            Étape {step} / {availableCategories.length}
          </span>
          <span>Commande de {formatName(guestName)}</span>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">{currentCategory.label}</h1>
            <span className="text-sm font-medium">
              {count} / {currentCategory.max}
              {currentCategory.min > 0 ? ` (min ${currentCategory.min})` : ''}
            </span>
          </div>
          {currentCategory.max === 1 ? (
            <p className="text-sm text-gray-500">Choisis 1 option.</p>
          ) : (
            <p className="text-sm text-gray-500">
              Tu peux sélectionner jusqu’à {currentCategory.max} options.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {items.map((ing) => {
            const selected = selectedIds.includes(ing.id);
            const disabled = !selected && currentCategory.max > 1 && count >= currentCategory.max;

            return (
              <button
                type="button"
                key={ing.id}
                onClick={() => toggleIngredient(ing, currentCategory.max)}
                disabled={disabled}
                className={`border px-4 py-2 rounded transition ${
                  selected ? 'bg-black text-white' : 'bg-white text-black'
                } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                {ing.name}
              </button>
            );
          })}
        </div>

        {errorMsg && <p className="text-sm text-red-500">{errorMsg}</p>}

        <div className="flex justify-between pt-4 border-t">
          <button
            type="button"
            onClick={handlePrev}
            className="border px-4 py-2 rounded"
          >
            {editingFromRecap ? 'Annuler' : 'Précédent'}
          </button>

          <button
            type="button"
            onClick={handleNextFromCategory}
            className="border px-4 py-2 rounded font-semibold bg-black text-white"
          >
            {editingFromRecap
              ? 'Revenir au récap'
              : step === availableCategories.length
                ? 'Voir le récap'
                : 'Suivant'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Récapitulatif</h1>
        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setEditingFromRecap(false);
            setStep(0);
          }}
          className="text-sm underline"
        >
          Modifier le prénom ({formatName(guestName)})
        </button>
      </div>

      <div className="space-y-3">
        {availableCategories.map((cat, index) => {
          const chosen = ingredients
            .filter((i) => i.category === cat.key && selectedIds.includes(i.id))
            .map((i) => i.name);

          return (
            <div
              key={cat.key}
              className="border p-4 rounded flex justify-between items-start gap-4"
            >
              <div>
                <h2 className="font-semibold">{cat.label}</h2>
                <p className="text-sm text-gray-500">
                  {chosen.length > 0 ? chosen.join(', ') : 'Aucune sélection'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => jumpToCategoryFromRecap(index)}
                className="border px-3 py-1 text-sm rounded shrink-0"
              >
                Modifier
              </button>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleSubmitOrder} className="space-y-4">
        <div>
          <label className="block font-medium mb-1">Allergies / notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optionnel"
            className="border px-3 py-2 w-full rounded"
          />
        </div>

        {errorMsg && <p className="text-sm text-red-500">{errorMsg}</p>}

        <div className="flex justify-between pt-4 border-t">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setEditingFromRecap(false);
              setStep(availableCategories.length);
            }}
            className="border px-4 py-2 rounded"
          >
            Précédent
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="border px-4 py-2 rounded font-semibold bg-black text-white disabled:opacity-50"
          >
            {submitting ? 'Envoi...' : 'Valider mon bowl'}
          </button>
        </div>
      </form>
    </main>
  );
}