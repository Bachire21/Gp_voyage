import RequestsView from "@/components/RequestsView";

const STATUSES = ["accepted", "paid", "handed_over", "picked_up", "in_transit", "arrived", "disputed"];

export const metadata = { title: "Mes réservations · GP VOYAGE" };

export default function Reservations() {
  return (
    <RequestsView
      title="Mes réservations"
      intro="Les colis acceptés par un voyageur, en attente de livraison."
      statuses={STATUSES}
      empty="Aucune réservation en cours. Une demande apparaît ici dès qu'un voyageur l'accepte."
    />
  );
}
