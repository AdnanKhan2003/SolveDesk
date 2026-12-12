import React from "react";
import { AuthPageSkeleton } from "@/components/common/skeletons";

export default function SignupLoading() {
  return <AuthPageSkeleton fields={4} showFooter />;
}
