import { redirect } from "next/navigation";

// Keep previously shared dashboard links working.
export default function PreviousWaitlistDashboard() {
  redirect("/welcome");
}
