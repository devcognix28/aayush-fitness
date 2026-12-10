import { redirect } from "next/navigation";

export default function AccountPage() {
  redirect("/admin/account/password");
}
