import { PageSkeleton } from "./ui/primitives";

/** Segment-level loading state: shown instantly while a page verifies the session and loads data. */
export default function PageLoading() {
  return <PageSkeleton />;
}
