"use client";

import Link from "next/link";
import * as React from "react";
import { Container, Card, CardBody, CardHeader, Button, FieldLabel, SelectField, TextField } from "@/components/ui";
import { useAppStore } from "@/lib/store";
import { APP_STORAGE_KEY, createCustomer } from "@/lib/defaults";
import type { Mode, RouteType } from "@/lib/types";

export default function HomePage() {
  const { state, dispatch } = useAppStore();
  const customer = state.customers.find((c) => c.id === state.activeCustomerId) ?? null;

  const [routeType, setRouteType] = React.useState<RouteType>("front_load");
  const [mode, setMode] = React.useState<Mode>("quick");

  const customerName = customer?.name ?? "";
  const region = customer?.regionState ?? "NJ/PA/NY";

  function ensureCustomer() {
    if (customer) return customer;
    const c = createCustomer({ name: "New Customer", regionState: "NJ/PA/NY", haulerType: "private" });
    dispatch({ type: "UPSERT_CUSTOMER", customer: c });
    return c;
  }

  function createRoute() {
    const c = ensureCustomer();
    dispatch({ type: "ADD_ROUTE", customerId: c.id, routeType, mode });
  }

  return (
    <div className="min-h-screen">
      <Container className="py-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
              Live-call calculator • transparent assumptions • PDF report
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
              Route Savings Analyzer
            </h1>
            <p className="mt-3 text-slate-600">
              Quickly quantify savings from dumpster fill sensors—reduced air pulls, miles, labor hours,
              overflows, and emergency pickups—without needing proprietary route files.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/analyze" className="no-print">
                <Button variant="secondary">Open last analysis</Button>
              </Link>
              <Button
                variant="ghost"
                onClick={() => {
                  window.localStorage.removeItem(APP_STORAGE_KEY);
                  window.location.reload();
                }}
              >
                Reset demo data
              </Button>
            </div>
          </div>

          <div className="w-full max-w-xl">
            <Card>
              <CardHeader
                title="Create analysis"
                subtitle="Start with Quick Mode (recommended). Detailed Mode supports optional stop-level CSV."
              />
              <CardBody>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <FieldLabel label="Customer name" tooltip="Used on the report and top bar; does not affect calculations." />
                    <TextField
                      value={customerName}
                      onChange={(v) => {
                        const c = ensureCustomer();
                        dispatch({ type: "UPSERT_CUSTOMER", customer: { ...c, name: v } });
                      }}
                      placeholder="e.g., Acme Property Mgmt"
                    />
                  </div>
                  <div className="space-y-2">
                    <FieldLabel label="Region" tooltip="Used for context only (e.g., NJ/PA/NY)." />
                    <TextField
                      value={region}
                      onChange={(v) => {
                        const c = ensureCustomer();
                        dispatch({ type: "UPSERT_CUSTOMER", customer: { ...c, regionState: v } });
                      }}
                      placeholder="NJ/PA/NY"
                    />
                  </div>

                  <div className="space-y-2">
                    <FieldLabel label="Container type" tooltip="Sets the context of the route; calculations are the same in v1." />
                    <SelectField<RouteType>
                      value={routeType}
                      onChange={setRouteType}
                      options={[
                        { value: "front_load", label: "Front-load" },
                        { value: "roll_off", label: "Roll-off" },
                        { value: "mixed", label: "Mixed" }
                      ]}
                    />
                  </div>
                  <div className="space-y-2">
                    <FieldLabel label="Mode" tooltip="Quick Mode uses high-level route metrics. Detailed Mode optionally uses stop-level CSV." />
                    <SelectField<Mode>
                      value={mode}
                      onChange={setMode}
                      options={[
                        { value: "quick", label: "Quick Mode (recommended)" },
                        { value: "detailed", label: "Detailed Mode (CSV optional)" }
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    Tip: Use the built-in <span className="font-semibold">Demo Customer</span> preset to
                    show a polished example immediately.
                  </div>
                  <Link href="/analyze" onClick={createRoute} className="no-print">
                    <Button>Create & analyze</Button>
                  </Link>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}

