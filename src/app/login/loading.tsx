import React from "react";
import { AuthPageSkeleton } from "@/components/common/skeletons";

export default function LoginLoading() {
  return <AuthPageSkeleton fields={2} showFooter />;
}
