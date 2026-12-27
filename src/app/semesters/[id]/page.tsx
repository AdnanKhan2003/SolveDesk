import { redirectLegacyNode } from "@/lib/server-hierarchy-route";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await redirectLegacyNode("semester", id);
}
