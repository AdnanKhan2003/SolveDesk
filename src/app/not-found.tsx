import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";

export default function NotFound() {
  return (
    <div className="flex items-center justify-center h-full p-8">
      <EmptyState
        icon={<FileQuestion className="w-6 h-6" />}
        title="Page Not Found"
        description="The requested resource or exam paper could not be found."
        action={
          <Link href="/courses">
            <Button size="sm">Back to Courses</Button>
          </Link>
        }
      />
    </div>
  );
}
