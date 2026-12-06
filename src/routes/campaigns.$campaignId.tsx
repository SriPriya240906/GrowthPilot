import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { NoDataState } from "@/components/shared/no-data-state";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/campaigns/$campaignId")({
  component: CampaignDetailPage,
});

function CampaignDetailPage() {
  const { state } = useAppStore();
  const { campaignId } = Route.useParams();
  const campaign = state.campaigns.find((c) => c.id === campaignId);

  if (!campaign) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/campaigns">
              <ArrowLeft className="size-4" />
              Back
            </Link>
          </Button>
        </div>
        <NoDataState
          title="Campaign not found"
          description="This campaign does not exist or has been deleted."
          action={<Button asChild><Link to="/campaigns">View Campaigns</Link></Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/campaigns">
            <ArrowLeft className="size-4" />
            Back
          </Link>
        </Button>
      </div>
      <PageHeader title={campaign.name} description={campaign.objective} />
      <NoDataState
        title="Campaign details not available"
        description="Real campaign details will appear once your Campaign Execution Agent creates campaigns for approval."
      />
    </div>
  );
}
