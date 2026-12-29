export type Category = 'base' | 'proteine' | 'topping' | 'sauce' | 'crunch';

export interface Ingredient {
  id: string;
  name: string;
  category: Category;
  portion_size: number;
  unit: string;
  is_active: boolean;
  created_at: string;
}

export interface Order {
  id: string;
  guest_name: string;
  items: string[];
  notes: string;
  created_at: string;
}

export const CATEGORIES: { key: Category; label: string; min: number; max: number }[] = [
  { key: 'base', label: 'Base', min: 1, max: 1 },
  { key: 'proteine', label: 'Protéine', min: 1, max: 1 },
  { key: 'topping', label: 'Garnitures', min: 1, max: 4 },
  { key: 'sauce', label: 'Sauce', min: 0, max: 2 },
  { key: 'crunch', label: 'Graines & croquant', min: 0, max: 2 },
];