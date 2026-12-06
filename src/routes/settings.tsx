import { createFileRoute } from "@tanstack/react-router";
import { Building2, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateBusiness } from "@/services/use-create-business";
import { useBusinesses } from "@/services/use-businesses";
import { useAppStore } from "@/store/app-store";

const businessFormSchema = z.object({
  name: z.string().min(1, "Business name is required").max(255),
  business_category: z.string().optional().nullable(),
  business_type: z.string().optional().nullable(),
  website_url: z.string().url("Must be a valid URL").optional().or(z.literal("")).nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
});

type BusinessFormData = z.infer<typeof businessFormSchema>;

const categoryOptions = [
  "Restaurant",
  "Bakery",
  "Café",
  "Retail",
  "Services",
  "Professional",
  "Other",
];

const countryOptions = ["United States", "Canada", "United Kingdom", "Australia", "Other"];

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();
  const { dispatch } = useAppStore();
  const { data: workspaces, isLoading: businessesLoading } = useBusinesses();
  const createMutation = useCreateBusiness();
  const [showForm, setShowForm] = useState(false);

  const form = useForm<BusinessFormData>({
    resolver: zodResolver(businessFormSchema),
    defaultValues: {
      name: "",
      business_category: "",
      business_type: "",
      website_url: "",
      city: "",
      state: "",
      country: "United States",
    },
  });

  const onSubmit = async (values: BusinessFormData) => {
    try {
      const created = await createMutation.mutateAsync({
        name: values.name,
        business_category: values.business_category || null,
        business_type: values.business_type || null,
        website_url: values.website_url || null,
        city: values.city || null,
        state: values.state || null,
        country: values.country || null,
      });

      toast.success("Business created successfully", {
        description: `${created.name} is ready to get started.`,
      });

      // Switch to the new business
      console.debug("[settings] Dispatching workspace/select for:", created.id);
      dispatch({
        type: "workspace/select",
        workspaceId: created.id,
      });

      setShowForm(false);
      form.reset();

      // Navigate to dashboard to avoid state race conditions with provider hierarchy
      // Use setTimeout to ensure dispatch completes before navigation
      setTimeout(() => {
        navigate({ to: "/" });
      }, 0);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create business";
      toast.error("Could not create business", { description: message });
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your account and businesses</p>
      </div>

      {/* Businesses Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-5" />
            Your Businesses
          </CardTitle>
          <CardDescription>
            {businessesLoading ? "Loading..." : `${workspaces?.length ?? 0} business${workspaces?.length === 1 ? "" : "es"}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {businessesLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin text-muted-foreground" />
            </div>
          ) : workspaces && workspaces.length > 0 ? (
            <div className="space-y-2">
              {workspaces.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid size-8 place-items-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                      {w.initials}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{w.name}</p>
                      <p className="text-xs text-muted-foreground">{w.location}</p>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">No businesses yet</p>
            </div>
          )}

          {!showForm ? (
            <Button
              onClick={() => setShowForm(true)}
              variant="outline"
              className="w-full"
              disabled={createMutation.isPending}
            >
              Add a new business
            </Button>
          ) : (
            <div className="space-y-4 rounded-lg border p-4 bg-muted/30">
              <h3 className="font-medium">Add a new business</h3>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business name *</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Saffron Table" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="business_category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <Select value={field.value ?? ""} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {categoryOptions.map((cat) => (
                                <SelectItem key={cat} value={cat}>
                                  {cat}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="business_type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Modern Indian" {...field} value={field.value ?? ""} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="website_url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input placeholder="https://example.com" {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <Input placeholder="Portland" {...field} value={field.value ?? ""} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State</FormLabel>
                          <FormControl>
                            <Input placeholder="OR" {...field} value={field.value ?? ""} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <Select value={field.value ?? ""} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {countryOptions.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                      }}
                      disabled={createMutation.isPending}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? (
                        <>
                          <Loader2 className="animate-spin" /> Creating...
                        </>
                      ) : (
                        "Create business"
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
