import Link from "next/link";

export default function Home() {
  return (
    <main className="stack">
      <div>
        <span className="badge">Sénégal ↔ Maroc</span>
        <h1>Envoyez votre colis avec un voyageur vérifié.</h1>
        <p className="muted">
          Dakar ↔ Casablanca : comparez les prix au kilo, payez en toute sécurité et suivez votre colis.
        </p>
      </div>

      <form action="/trajets" method="get" className="card stack">
        <label className="field">
          Sens du trajet
          <select name="sens" defaultValue="Dakar-Casablanca">
            <option value="Dakar-Casablanca">Dakar → Casablanca</option>
            <option value="Casablanca-Dakar">Casablanca → Dakar</option>
          </select>
        </label>
        <label className="field">
          À partir du
          <input type="date" name="date" />
        </label>
        <label className="field">
          Poids du colis (kg)
          <input type="number" name="kg" min="1" step="0.5" placeholder="Ex. 8" />
        </label>
        <button className="btn" type="submit">Rechercher un voyageur</button>
      </form>

      <Link href="/publier" className="btn secondary">Vous voyagez bientôt ? Publiez votre trajet</Link>

      <ul className="stack muted" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        <li>✔ Identité vérifiée avant toute publication</li>
        <li>✔ Le voyageur peut ouvrir et contrôler votre colis</li>
        <li>✔ Code de livraison à 4 chiffres, avis après chaque envoi</li>
      </ul>
    </main>
  );
}
