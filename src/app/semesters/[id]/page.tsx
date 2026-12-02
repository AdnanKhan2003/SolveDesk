import { SemesterView } from "./semester-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SemesterView id={id} />;
}
