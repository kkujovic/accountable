import { Link } from "react-router";
import { PageHeader } from "../components/layout/PageHeader";
import { Panel } from "../components/ui/Panel";
import { EmptyState } from "../components/ui/EmptyState";
import { Button } from "../components/ui/Button";

export function NotFoundPage({ what = "page" }: { what?: string }) {
  return (
    <>
      <PageHeader title="Not found" />
      <Panel>
        <EmptyState
          message={`This ${what} doesn't exist. It may have been deleted.`}
          action={
            <Link to="/">
              <Button variant="ghost" tabIndex={-1}>
                Back to the dashboard
              </Button>
            </Link>
          }
        />
      </Panel>
    </>
  );
}
