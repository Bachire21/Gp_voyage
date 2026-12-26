import type { Country } from "@/lib/validation";

// Suggestions seulement : le client peut saisir n'importe quelle ville de son pays (la liste n'est pas une limite).
export const CITIES: Record<Country, string[]> = {
  Maroc: ["Casablanca", "Rabat", "Marrakech", "Tanger", "Fès", "Agadir", "Meknès", "Oujda", "Kénitra", "Salé", "Témara", "Mohammedia", "El Jadida", "Tétouan", "Safi", "Nador", "Béni Mellal", "Khouribga", "Settat", "Essaouira", "Laâyoune", "Dakhla", "Errachidia", "Ouarzazate"],
  Sénégal: ["Dakar", "Pikine", "Guédiawaye", "Rufisque", "Thiès", "Mbour", "Saly", "Saint-Louis", "Touba", "Kaolack", "Diourbel", "Louga", "Ziguinchor", "Tambacounda", "Kolda", "Fatick", "Kaffrine", "Kédougou", "Matam", "Sédhiou", "Richard-Toll", "Tivaouane", "Bargny", "Diamniadio"],
};
