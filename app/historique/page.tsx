import RequestsView from "@/components/RequestsView";

const STATUSES = ["delivered", "closed", "refused", "cancelled"];

export const metadata = { title: "Mon historique · GP VOYAGE" };

export default function Historique() {
  return (
    <RequestsView
      title="Mon historique"
      intro="Vos colis livrés, clôturés, refusés ou annulés."
      statuses={STATUSES}
      empty="Votre historique est vide pour le moment."
    />
  );
}
