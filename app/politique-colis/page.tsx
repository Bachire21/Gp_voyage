import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Annulation, remise et réclamations · GP VOYAGE" };

// Politique applicable au Maroc et au Sénégal. Elle décrit ce que l'application fait réellement aujourd'hui.
// Structure inspirée des conditions de Glovo (annulation, articles interdits, remise, responsabilité, réclamations), adaptée à GP VOYAGE.
export default function PolitiqueColis() {
  return (
    <main className="stack legal">
      <Link href="/conditions" className="back"><ArrowLeft size={20} aria-hidden="true" /> Conditions d&apos;utilisation</Link>
      <h1>Annulation, remise et réclamations</h1>
      <p className="muted">Dernière mise à jour : 26 décembre 2026. Ces règles sont les mêmes au Maroc et au Sénégal. Les montants sont en dirhams (DH / MAD) ou en francs CFA (FCFA / XOF) selon l&apos;annonce.</p>
      <div className="notice">Version provisoire, à faire relire par un juriste dans chaque pays avant l&apos;ouverture au public. Elle ne retire aucun droit que la loi de votre pays vous reconnaît.</div>

      <h2>1. Le rôle de GP VOYAGE</h2>
      <p>GP VOYAGE met en relation un client et un voyageur indépendant (« GP »). GP VOYAGE ne transporte pas les colis : le transport est assuré par le GP, qui s&apos;engage directement envers le client. GP VOYAGE fournit l&apos;outil (annonces, demandes, discussion, suivi, codes de remise) et peut aider à régler un désaccord, sans garantir le résultat.</p>

      <h2>2. Avant d&apos;envoyer une demande</h2>
      <ul>
        <li>Il faut avoir 18 ans révolus et des informations exactes (le client est responsable de sa demande et des informations qu&apos;il fournit).</li>
        <li>Le prix est affiché avant l&apos;envoi : poids × tarif du GP, plus les frais de service. Une demande ouverte n&apos;a pas de prix tant que vous n&apos;avez pas choisi une proposition.</li>
        <li>Envoyer une demande n&apos;engage rien : le GP doit d&apos;abord l&apos;accepter.</li>
        <li>L&apos;adresse, la ville et le destinataire se renseignent <strong>après</strong> l&apos;acceptation du GP, dans la fiche du colis.</li>
      </ul>

      <h2>3. Annulation</h2>
      <ul>
        <li><strong>Avant la réponse du GP :</strong> le client peut annuler à tout moment, sans frais.</li>
        <li><strong>Sans réponse du GP :</strong> au bout de 48 heures, la demande directe est annulée automatiquement, sans frais. Le client est prévenu et peut choisir un autre GP.</li>
        <li><strong>Si le GP refuse :</strong> aucun frais.</li>
        <li><strong>Après l&apos;acceptation et avant la prise en charge :</strong> le client comme le GP peuvent annuler depuis la fiche du colis. Les kilos sont rendus à l&apos;annonce et l&apos;autre personne est prévenue. Aujourd&apos;hui, GP VOYAGE ne prélève aucun frais d&apos;annulation, car aucun paiement n&apos;est géré par la plateforme. Des annulations répétées peuvent conduire l&apos;administration à examiner un compte.</li>
        <li><strong>Après la prise en charge :</strong> l&apos;annulation n&apos;est plus possible. En cas de problème, utilisez « Signaler un problème » ; le retour éventuel du colis se convient avec le GP dans la discussion.</li>
        <li>GP VOYAGE peut retirer une annonce ou suspendre un compte en cas de fraude, d&apos;abus ou de colis interdit.</li>
      </ul>

      <h2>4. Ce qui est interdit ou soumis à restriction</h2>
      <p>La liste n&apos;est pas exhaustive et dépend de la réglementation de chaque pays. Sont notamment interdits : armes et munitions, stupéfiants, explosifs, produits inflammables ou dangereux, médicaments soumis à ordonnance, argent liquide, devises, métaux précieux, contrefaçons, objets volés, denrées périssables non autorisées, animaux et espèces protégées, contenus illégaux.</p>
      <ul>
        <li>Valeur déclarée : 150 € maximum par colis. Poids : 50 kg maximum par demande.</li>
        <li>Le GP peut ouvrir et contrôler le colis avant de le prendre en charge, et refuser tout colis qu&apos;il ne peut pas vérifier ou qu&apos;il juge non conforme, sans frais.</li>
        <li>Le client reste responsable de l&apos;exactitude du contenu déclaré et des formalités de douane du Maroc et du Sénégal. Les droits ou taxes éventuels se conviennent avant le départ, dans la discussion.</li>
      </ul>

      <h2>5. Les deux remises du colis</h2>
      <p>Le colis change de mains deux fois. Chaque remise est validée par un code à 6 chiffres, aussi présenté en QR code.</p>
      <ul>
        <li><strong>Remise 1, du client au GP :</strong> le client et le GP conviennent du mode, du lieu et du moment dans la fiche du colis (l&apos;un propose, l&apos;autre confirme). Au moment de la remise, le client montre son QR code et le GP le scanne ou saisit le code : c&apos;est ce qui valide la prise en charge.</li>
        <li><strong>Remise 2, du GP au destinataire :</strong> le client transmet le code de livraison à son destinataire. Le destinataire le donne au GP à la réception, qui le scanne ou le saisit : c&apos;est ce qui valide la livraison.</li>
        <li><strong>Ne donnez jamais un code avant d&apos;avoir effectivement remis ou reçu le colis.</strong> GP VOYAGE ne demande jamais vos codes.</li>
        <li>Le code est vérifié par le serveur. Après 5 essais incorrects, la saisie est bloquée 15 minutes.</li>
        <li>Si le destinataire est absent ou injoignable, le GP prévient le client dans la discussion ; ils conviennent d&apos;une nouvelle remise ou du retour du colis.</li>
        <li>Les adresses et coordonnées du destinataire ne sont visibles que par le client et par le GP qui a accepté la demande.</li>
      </ul>

      <h2>6. Délais</h2>
      <p>Les dates de vol sont celles annoncées par le GP : elles sont indicatives. Un retard ou un changement de vol se signale dans la discussion. GP VOYAGE ne garantit pas les horaires.</p>

      <h2>7. Paiement et remboursement</h2>
      <ul>
        <li>Le paiement en ligne n&apos;existe pas encore : GP VOYAGE ne reçoit ni ne conserve aucune somme. Le règlement se convient directement entre le client et le GP. Nous recommandons de ne payer qu&apos;au moment de la remise validée par le code.</li>
        <li>GP VOYAGE ne peut donc pas rembourser lui-même une somme versée au GP ; il peut aider à trouver un accord (voir article 9).</li>
        <li>Cette politique sera complétée (frais d&apos;annulation, remboursements) à l&apos;ouverture du paiement en ligne, avec un préavis dans l&apos;application.</li>
      </ul>

      <h2>8. Colis en retard, perdu ou endommagé</h2>
      <ul>
        <li>À la remise 2, vérifiez le colis sur place. Une fois la livraison validée, tout défaut doit être signalé le plus tôt possible, idéalement dans les 48 heures.</li>
        <li>Pour examiner un dommage, nous avons besoin de preuves : photos du colis à la remise 1 (vous pouvez joindre des photos à la demande), photos du dommage, description du contenu et valeur déclarée.</li>
        <li>La réclamation s&apos;adresse d&apos;abord au GP, avec qui le contrat de transport est conclu. GP VOYAGE n&apos;est pas un assureur et n&apos;indemnise pas les colis.</li>
        <li>Les dommages ou pertes dus à un contenu interdit ou mal déclaré sont à la charge du client.</li>
      </ul>

      <h2>9. Signaler un problème et déposer une réclamation</h2>
      <ol>
        <li>Ouvrez le colis dans « Mes colis » et touchez « Signaler un problème ».</li>
        <li>Choisissez le type de problème (retard, colis endommagé, colis perdu, voyageur injoignable, prix ou paiement, autre) et décrivez ce qui s&apos;est passé.</li>
        <li>L&apos;autre personne est prévenue et l&apos;équipe GP VOYAGE est alertée. Le signalement reste visible dans « Mes signalements » avec son statut.</li>
        <li>L&apos;équipe examine le dossier et répond dans l&apos;application. Elle peut demander des précisions, servir de médiateur, retirer une annonce ou suspendre un compte. Elle ne peut pas contraindre un GP à indemniser.</li>
      </ol>
      <p>Les échanges et preuves de la discussion peuvent être consultés par l&apos;équipe pour traiter une réclamation. Vous pouvez aussi saisir les organismes de protection du consommateur ou les tribunaux de votre pays.</p>

      <h2>10. Vos données</h2>
      <p>Vos données sont traitées selon la <Link href="/confidentialite" className="inline-link">politique de confidentialité</Link>. Les pièces d&apos;identité des GP ne sont jamais publiques.</p>

      <h2>11. Deux pays, mêmes règles</h2>
      <p>Cette politique s&apos;applique de la même façon aux colis qui vont du Maroc vers le Sénégal et du Sénégal vers le Maroc. Les règles impératives de protection du consommateur et de douane de chaque pays restent applicables et priment en cas de contradiction.</p>

      <h2>12. Modifications</h2>
      <p>GP VOYAGE peut modifier cette politique ; les changements importants sont annoncés dans l&apos;application avant d&apos;être appliqués aux nouvelles demandes.</p>
    </main>
  );
}
