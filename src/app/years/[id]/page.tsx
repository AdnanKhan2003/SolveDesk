import { YearView } from "./year-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <YearView id={id} />;
}
