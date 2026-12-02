import { notFound } from "next/navigation";
import { Stage } from "@/components/demo/Stage";

// Video studio for the launch video (see /video). Off unless STAGE=1, so it
// never ships on the live site.
export const metadata = { robots: { index: false } };

export default function StagePage() {
  if (process.env.STAGE !== "1") notFound();
  return <Stage />;
}
