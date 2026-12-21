import { redirect } from "next/navigation";

// L'ancienne page de vérification est remplacée par le dossier GP.
export default function Verification() {
  redirect("/dossier-gp");
}
