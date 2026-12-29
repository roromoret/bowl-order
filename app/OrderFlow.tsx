'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import GarlandDecoration from '@/components/GarlandDecoration';
import { CATEGORIES, Category, Ingredient } from '@/types';

const COOKIE_NAME = 'bowl_guest_name';

type CategoryLimit = {
  min: number;
  max: number;
};

type CategoryLimitsMap = Partial<Record<Category, CategoryLimit>>;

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

function DotDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <span key={i} className="h-2.5 w-2.5 rounded-full bg-caramel" />
      ))}
    </div>
  );
}

type OrderFlowProps = {
  eventKey?: string;
};

export default function OrderFlow({ eventKey }: OrderFlowProps) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [categoryLimits, setCategoryLimits] = useState<CategoryLimitsMap>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const [step, setStep] = useState(0);
  const [editingFromRecap, setEditingFromRecap] = useState(false);

  const adminHref = eventKey ? `/admin?key=${encodeURIComponent(eventKey)}` : '/admin';

  useEffect(() => {
    if (eventKey) {
      setCookie('event_key', eventKey, 7);
    }

    const savedName = getCookie(COOKIE_NAME);
    if (savedName) {
      setGuestName(savedName);
    }

    async function loadData() {
      const [ingRes, setRes] = await Promise.all([
        supabase.from('ingredients').select('*').eq('is_active', true).order('name'),
        supabase.from('settings').select('orders_open, category_limits').eq('id', 1).maybeSingle(),
      ]);

      if (!ingRes.error && ingRes.data) {
        setIngredients(ingRes.data);
      }
      if (!setRes.error && setRes.data !== null) {
        setOrdersOpen(setRes.data.orders_open);
        if (setRes.data.category_limits && typeof setRes.data.category_limits === 'object') {
          setCategoryLimits(setRes.data.category_limits as CategoryLimitsMap);
        }
      }
      setLoading(false);
    }

    loadData();
  }, [eventKey]);

  const effectiveCategories = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const custom = categoryLimits[cat.key];
      const min = custom && typeof custom.min === 'number' ? Math.max(0, custom.min) : cat.min;
      const max = custom && typeof custom.max === 'number' ? Math.max(1, custom.max) : cat.max;
      return {
        ...cat,
        min: Math.min(min, max),
        max,
      };
    });
  }, [categoryLimits]);

  const availableCategories = useMemo(() => {
    return effectiveCategories.filter((cat) =>
      ingredients.some((ing) => ing.category === cat.key)
    );
  }, [effectiveCategories, ingredients]);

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
      supabase.from('settings').select('orders_open, category_limits').eq('id', 1).maybeSingle(),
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

  const Header = () => (
    <header className="text-center text-white pt-8 pb-6 px-4 space-y-1">
      <p className="font-script text-2xl sm:text-3xl tracking-wide opacity-95">
        13 février 2027
      </p>
      <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight">
        Pokebowls
      </h1>
      <p className="font-script text-xl sm:text-2xl opacity-95">
        L’anniversaire d’Elia
      </p>
    </header>
  );

  if (loading) {
    return (
      <div className="relative min-h-screen bg-caramel flex flex-col items-center px-4 pb-10 overflow-x-hidden">
        <GarlandDecoration />
        <div className="relative z-10 w-full flex flex-col items-center">
          <Header />
          <main className="w-full max-w-lg bg-white rounded-3xl shadow-xl p-8 text-center text-muted">
            Chargement du menu...
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-caramel flex flex-col items-center px-4 pb-10 overflow-x-hidden">
      <GarlandDecoration />
      <div className="relative z-10 w-full flex flex-col items-center">
        <Header />

        <main className="w-full max-w-lg bg-white rounded-3xl shadow-xl p-6 sm:p-8 space-y-6 text-ink">
          {step === 0 && (
            <>
              <div className="text-center space-y-2">
                <span className="inline-block bg-peach text-cocoa font-display font-bold text-lg px-4 py-1 rounded-xl">
                  À la carte
                </span>
                <p className="text-sm text-muted">
                  Compose ton bowl sur-mesure en quelques clics.
                </p>
              </div>

              {submittedSuccess && (
                <div className="bg-peach border border-caramel/30 text-cocoa p-4 rounded-2xl text-center space-y-1">
                  <p className="font-display font-bold text-base">
                    Commande enregistrée ! Merci {guestName}.
                  </p>
                  <p className="text-sm">Tu peux repasser une autre commande si besoin.</p>
                </div>
              )}

              {!ordersOpen && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl text-center text-sm font-medium">
                  Les commandes sont closes pour le moment.
                </div>
              )}

              {ordersOpen && !hasAnyValidCategory && (
                <div className="bg-peach border border-caramel/30 text-cocoa p-4 rounded-2xl text-center text-sm">
                  Aucune catégorie n’a d’ingrédient disponible pour le moment.
                </div>
              )}

              <DotDivider />

              <form onSubmit={handleStartOrder} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block font-display font-semibold text-cocoa text-center">
                    Ton prénom
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Ex: Lucas"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="words"
                    disabled={!ordersOpen}
                    className="w-full rounded-2xl border-2 border-peach-dark bg-cream px-4 py-3 text-center text-base text-ink placeholder:text-muted/60 focus:border-caramel focus:outline-none disabled:opacity-50"
                  />
                </div>

                {errorMsg && (
                  <p className="text-sm text-red-600 text-center font-medium">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={!ordersOpen || !hasAnyValidCategory}
                  className="w-full rounded-2xl bg-caramel hover:bg-caramel-dark text-white font-display font-bold text-lg py-3.5 transition shadow-md disabled:opacity-50"
                >
                  Passer commande
                </button>
              </form>

              <div className="rounded-2xl bg-cream border border-peach-dark px-4 py-3.5 text-center space-y-1">
                <p className="font-display font-semibold text-cocoa text-sm">
                  Envie de changer ta commande ?
                </p>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  Refais simplement une commande avec <strong className="text-ink">exactement le même prénom</strong> (les majuscules ne sont pas prises en compte), et on gardera la plus récente.
                </p>
              </div>

              <div className="pt-1 text-center">
                <Link
                  href={adminHref}
                  className="inline-block text-xs text-muted hover:text-cocoa underline underline-offset-4"
                >
                  Accès admin
                </Link>
              </div>
            </>
          )}

          {step >= 1 && step <= availableCategories.length && (() => {
            const currentCategory = availableCategories[step - 1];
            const items = ingredients.filter((i) => i.category === currentCategory.key);
            const count = countInCategory(currentCategory.key);
            const progress = (step / availableCategories.length) * 100;

            return (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Étape {step} / {availableCategories.length}
                    </span>
                    <span className="font-medium text-cocoa">{formatName(guestName)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-peach overflow-hidden">
                    <div
                      className="h-full bg-caramel rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="text-center space-y-2">
                  <span className="inline-block bg-peach text-cocoa font-display font-bold text-xl px-5 py-1 rounded-xl">
                    {currentCategory.label}
                  </span>
                  <p className="text-sm text-muted">
                    {currentCategory.max === 1
                      ? 'Choisis 1 option'
                      : `Jusqu’à ${currentCategory.max} options`}
                    {currentCategory.min > 0 ? ` (min ${currentCategory.min})` : ''}
                    {' · '}
                    <span className="font-semibold text-cocoa">
                      {count} / {currentCategory.max}
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {items.map((ing) => {
                    const selected = selectedIds.includes(ing.id);
                    const disabled =
                      !selected && currentCategory.max > 1 && count >= currentCategory.max;

                    return (
                      <button
                        type="button"
                        key={ing.id}
                        onClick={() => toggleIngredient(ing, currentCategory.max)}
                        disabled={disabled}
                        className={`rounded-2xl border-2 px-3 py-3 text-sm font-medium transition text-center ${
                          selected
                            ? 'bg-caramel border-caramel text-white shadow-sm'
                            : 'bg-cream border-peach-dark text-ink hover:border-caramel/60'
                        } ${disabled ? 'opacity-40 cursor-not-allowed' : 'active:scale-95'}`}
                      >
                        {ing.name}
                      </button>
                    );
                  })}
                </div>

                {errorMsg && (
                  <p className="text-sm text-red-600 text-center font-medium">{errorMsg}</p>
                )}

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-peach-dark">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="rounded-2xl border-2 border-peach-dark bg-white px-5 py-2.5 text-sm font-medium text-cocoa hover:bg-peach transition"
                  >
                    {editingFromRecap ? 'Annuler' : 'Précédent'}
                  </button>

                  <button
                    type="button"
                    onClick={handleNextFromCategory}
                    className="flex-1 rounded-2xl bg-caramel hover:bg-caramel-dark text-white font-display font-bold py-2.5 transition shadow-sm"
                  >
                    {editingFromRecap
                      ? 'Revenir au récap'
                      : step === availableCategories.length
                        ? 'Voir le récap'
                        : 'Suivant'}
                  </button>
                </div>
              </>
            );
          })()}

          {step === recapStep && (
            <>
              <div className="text-center space-y-2">
                <span className="inline-block bg-peach text-cocoa font-display font-bold text-xl px-5 py-1 rounded-xl">
                  Récapitulatif
                </span>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setEditingFromRecap(false);
                      setStep(0);
                    }}
                    className="text-xs text-muted hover:text-cocoa underline underline-offset-4"
                  >
                    Prénom : {formatName(guestName)} (modifier)
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {availableCategories.map((cat, index) => {
                  const chosen = ingredients
                    .filter((i) => i.category === cat.key && selectedIds.includes(i.id))
                    .map((i) => i.name);

                  return (
                    <div
                      key={cat.key}
                      className="rounded-2xl bg-cream border border-peach-dark px-4 py-3 flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <h2 className="font-display font-semibold text-cocoa text-sm">
                          {cat.label}
                        </h2>
                        <p className="text-sm text-ink">
                          {chosen.length > 0 ? chosen.join(', ') : 'Aucune sélection'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => jumpToCategoryFromRecap(index)}
                        className="rounded-xl bg-peach hover:bg-peach-dark text-cocoa px-3 py-1.5 text-xs font-semibold shrink-0 transition"
                      >
                        Modifier
                      </button>
                    </div>
                  );
                })}
              </div>

              <DotDivider />

              <form onSubmit={handleSubmitOrder} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block font-display font-semibold text-cocoa text-sm">
                    Allergies / notes pour le chef
                  </label>
                  <p className="text-xs text-muted">
                    N’hésite pas à signaler tes allergies ou préférences ici.
                  </p>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optionnel (ex: sans gluten, sans coriandre...)"
                    rows={2}
                    className="w-full rounded-2xl border-2 border-peach-dark bg-cream px-4 py-2.5 text-base sm:text-sm text-ink placeholder:text-muted/60 focus:border-caramel focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <p className="text-sm text-red-600 text-center font-medium">{errorMsg}</p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setEditingFromRecap(false);
                      setStep(availableCategories.length);
                    }}
                    className="rounded-2xl border-2 border-peach-dark bg-white px-5 py-2.5 text-sm font-medium text-cocoa hover:bg-peach transition"
                  >
                    Précédent
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 rounded-2xl bg-caramel hover:bg-caramel-dark text-white font-display font-bold py-3 transition shadow-md disabled:opacity-50"
                  >
                    {submitting ? 'Envoi...' : 'Valider mon bowl'}
                  </button>
                </div>
              </form>
            </>
          )}
        </main>
      </div>
    </div>
  );
}