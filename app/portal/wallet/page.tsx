import { redirect } from "next/navigation";

// Keep a stable wallet deep link while the member portal renders sections
// inside /portal. This prevents 404s from saved links or account-menu links.
export default function WalletRoute() {
  redirect("/portal?tab=wallet");
}
