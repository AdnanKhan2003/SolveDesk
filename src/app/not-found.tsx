import Link from "next/link";
import {
  FileQuestion,
  LayoutDashboard,
  BookOpen,
} from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";

export default function NotFound() {
  return (
    <div className="flex items-center justify-center min-h-[70vh] h-full p-4 sm:p-8">
      <EmptyState
        icon={<FileQuestion className="w-6 h-6" />}
        title="Page Not Found"
        description="The page or resource you're looking for doesn't exist or may have been moved."
        className="max-w-md w-full"
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link href="/dashboard">
              <Button size="sm" className="gap-1.5 text-xs font-semibold cursor-pointer">
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </Button>
            </Link>
            <Link href="/courses">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Browse Courses</span>
              </Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
